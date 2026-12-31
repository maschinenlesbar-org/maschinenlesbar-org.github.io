// Copies the files shared by the websites of maschinenlesbar.org into the repositories next to
// this one. It writes files only: looking at the changes, committing and publishing is up to you.
//
//   node kit/sync.mjs                  copy to all sites
//   node kit/sync.mjs dwd-cli          copy to one site, to try a change
//   node kit/sync.mjs --check          only report: version and edited files of each site
//   node kit/sync.mjs --force NAME     overwrite edited copies as well
//
// kit/common/ goes to all sites, kit/cli/ to the websites of the command-line tools. After a
// change here, raise kit/VERSION.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changedFiles, checksum } from './common/scripts/check-kit.mjs';

const kit = dirname(fileURLToPath(import.meta.url));
const website = resolve(kit, '..');
const version = Number(readFileSync(join(kit, 'VERSION'), 'utf8'));

const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const checking = flags.includes('--check');
const force = flags.includes('--force');

/** {path in the site folder: path in the kit} for one folder of the kit. */
const filesIn = (folder) =>
  Object.fromEntries(
    readdirSync(join(kit, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((file) => [relative(join(kit, folder), file).split(sep).join('/'), file]),
  );
const common = filesIn('common');
const forTools = { ...common, ...filesIn('cli') };

/** Every site under the domain, from the list robots.txt is made of; the tools are in cli/. */
const sites = () => {
  const names = readFileSync(join(website, 'site/_data/sites.yml'), 'utf8').matchAll(/^- (\S+)$/gm);
  const others = [...names].map(([, name]) => {
    const isTool = name.endsWith('-cli');
    return { name, isTool, folder: resolve(website, isTool ? '../../cli' : '..', name, 'site') };
  });
  return [{ name: 'website', isTool: false, folder: join(website, 'site') }, ...others];
};

/** The variables a stylesheet sets on :root, as {"light --brand": value, "dark --brand": value}. */
const tokens = (css) => {
  const [light, dark = ''] = css.split('@media (prefers-color-scheme: dark)');
  const read = (part, theme) => {
    const root = /:root\s*\{([^}]*)\}/.exec(part);
    const pairs = root === null ? [] : [...root[1].matchAll(/(--[\w-]+):\s*([^;]*);/g)];
    return pairs.map(([, name, value]) => [`${theme} ${name}`, value]);
  };
  return Object.fromEntries([...read(light, 'light'), ...read(dark, 'dark')]);
};
const TOKENS = 'assets/css/tokens.css';
const sharedTokens = tokens(readFileSync(join(kit, 'common', TOKENS), 'utf8'));

/** Shared colours this site has another value for. Sites before version 2 have no tokens.css. */
const otherTokens = (folder, files) => {
  const own = tokens(readFileSync(join(folder, 'assets/css/site.css'), 'utf8'));
  return Object.entries(sharedTokens)
    .filter(([name, value]) => (name in own ? own[name] !== value : !(TOKENS in files)))
    .map(([name, value]) => `${name} should be ${value}, see tokens.css in the kit`);
};

const kitFileOf = (folder) => join(folder, 'kit.json');
const readKitFile = (folder) =>
  existsSync(kitFileOf(folder)) ? JSON.parse(readFileSync(kitFileOf(folder), 'utf8')) : null;

/** What stands against leaving this site as it is. */
const problemsOf = ({ folder, isTool }) => {
  if (!existsSync(folder)) return [`not found: ${folder}`];
  const state = readKitFile(folder);
  if (state === null) return ['has no kit.json yet'];
  const problems = changedFiles(folder, state.files).map((name) => `edited or missing: site/${name}`);
  if (state.version > version) problems.push(`has version ${state.version}, newer than the kit here`);
  if (state.version === version && !sameFiles(state.files, isTool)) {
    problems.push(`the kit changed since it was copied, but kit/VERSION is still ${version}`);
  }
  problems.push(...otherTokens(folder, state.files));
  return problems;
};

const sumsFor = (isTool) =>
  Object.fromEntries(
    Object.entries(isTool ? forTools : common)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, file]) => [name, checksum(file)]),
  );
const sameFiles = (files, isTool) => {
  const wanted = sumsFor(isTool);
  const names = new Set([...Object.keys(files), ...Object.keys(wanted)]);
  return [...names].every((name) => files[name] === wanted[name]);
};

/** Copies the kit into one site. Returns what prevented it. */
const copyTo = ({ folder, isTool }) => {
  if (!existsSync(folder)) return [`not found: ${folder}`];
  const state = readKitFile(folder);
  const wanted = sumsFor(isTool);
  if (!force) {
    if (state !== null && state.version > version) return [`has version ${state.version}, newer than the kit here`];
    if (state !== null && state.version === version && !sameFiles(state.files, isTool)) {
      return [`the kit changed, but kit/VERSION is still ${version}: raise it (or use --force for a trial)`];
    }
    // Somebody's edit would be lost: neither what the kit delivered last time nor what it delivers now.
    const edited = [...new Set([...Object.keys(wanted), ...Object.keys(state?.files ?? {})])]
      .filter((name) => existsSync(join(folder, name)))
      .filter((name) => ![state?.files[name], wanted[name]].includes(checksum(join(folder, name))));
    if (edited.length > 0) return edited.map((name) => `edited, not overwritten: site/${name}`);
  }
  for (const [name, file] of Object.entries(isTool ? forTools : common)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), readFileSync(file));
  }
  for (const name of Object.keys(state?.files ?? {})) {
    if (!(name in wanted)) rmSync(join(folder, name), { force: true });
  }
  const content = {
    about: 'Shared files, copied from kit/ in maschinenlesbar-org/maschinenlesbar-org.github.io. Do not edit them here.',
    version,
    files: wanted,
  };
  writeFileSync(kitFileOf(folder), JSON.stringify(content, null, 2) + '\n');
  return [];
};

const chosen = sites().filter(({ name }) => only.length === 0 || only.includes(name));
const unknown = only.filter((name) => !chosen.some((site) => site.name === name));
if (unknown.length > 0 || flags.some((f) => !['--check', '--force'].includes(f))) {
  console.error(`Unknown: ${[...unknown, ...flags.filter((f) => !['--check', '--force'].includes(f))].join(', ')}`);
  process.exit(2);
}

let failed = 0;
const counts = new Map();
for (const site of chosen) {
  const problems = checking ? problemsOf(site) : copyTo(site);
  const at = existsSync(site.folder) ? (readKitFile(site.folder)?.version ?? 'none') : 'none';
  const older = typeof at === 'number' && at < version ? `  (the kit is at ${version})` : '';
  console.log(`${problems.length > 0 ? 'ERROR' : 'ok   '}  ${site.name.padEnd(34)} version ${at}${older}`);
  for (const problem of problems) console.log(`         ${problem}`);
  if (problems.length > 0) failed += 1;
  const group = `${site.isTool ? 'CLI sites' : 'other sites'} at version ${at}`;
  counts.set(group, (counts.get(group) ?? 0) + 1);
}
console.log([...counts].map(([group, n]) => `${n} ${group}`).join(', ') + `; ${failed} with problems`);
process.exit(failed > 0 ? 1 : 0);
