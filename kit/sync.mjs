// Copies the files shared by the websites of maschinenlesbar.org into the repositories next to
// this one. It writes files only: looking at the changes, committing and publishing is up to you.
//
//   node kit/sync.mjs                  copy to all sites
//   node kit/sync.mjs dwd-cli          copy to one site, to try a change
//   node kit/sync.mjs --check          only report: version and edited files of each site
//   node kit/sync.mjs --force NAME     overwrite edited copies as well
//
// kit/common/ goes to all sites, kit/cli/ to the websites of the command-line tools, which also
// get their entry from site/_data/tools.json. The search (../../search, or the folder in
// SEARCH_DIR) gets the stylesheet and the tools whose source it has. After a change here, raise kit/VERSION.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changedFiles, checksum, checksumOf } from './common/scripts/check-kit.mjs';

const kit = dirname(fileURLToPath(import.meta.url));
const website = resolve(kit, '..');
const version = Number(readFileSync(join(kit, 'VERSION'), 'utf8'));

const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const checking = flags.includes('--check');
const force = flags.includes('--force');

/** {path in the site folder: text} for one folder of the kit. */
const filesIn = (folder) =>
  Object.fromEntries(
    readdirSync(join(kit, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((file) => [relative(join(kit, folder), file).split(sep).join('/'), readFileSync(file, 'utf8')]),
  );
const common = filesIn('common');
const forTools = { ...common, ...filesIn('cli') };

const tools = JSON.parse(readFileSync(join(website, 'site/_data/tools.json'), 'utf8')).flatMap((group) => group.tools);

/** For the line below the results of the search: tools for websites that are in it. */
const forSearch = tools
  .filter((tool) => tool.documents)
  .map((tool) => ({ source: tool.documents, title: tool.de.title, repo: tool.repo }));

/** Everything that gets files from here: {name, folder, files, group}. */
const sites = () => [
  { name: 'website', folder: join(website, 'site'), files: common, group: 'website' },
  {
    name: 'search',
    folder: join(process.env.SEARCH_DIR ?? resolve(website, '../../search'), 'portal/static'),
    files: { 'style.css': common['assets/css/style.css'], 'tools.json': JSON.stringify(forSearch, null, 2) + '\n' },
    group: 'search',
  },
  ...tools.map((tool) => ({
    name: tool.repo,
    folder: resolve(website, '../../cli', tool.repo, 'site'),
    files: { ...forTools, '_data/tool.json': JSON.stringify(tool, null, 2) + '\n' },
    group: 'CLI sites',
  })),
];

const kitFileOf = (folder) => join(folder, 'kit.json');
const readKitFile = (folder) =>
  existsSync(kitFileOf(folder)) ? JSON.parse(readFileSync(kitFileOf(folder), 'utf8')) : null;

/** What stands against leaving this site as it is. */
const problemsOf = ({ folder, files }) => {
  if (!existsSync(folder)) return [`not found: ${folder}`];
  const state = readKitFile(folder);
  if (state === null) return ['has no kit.json yet'];
  const problems = changedFiles(folder, state.files).map((name) => `edited or missing: site/${name}`);
  if (state.version > version) problems.push(`has version ${state.version}, newer than the kit here`);
  if (state.version === version && !sameFiles(state.files, files)) {
    problems.push(`the kit changed since it was copied, but kit/VERSION is still ${version}`);
  }
  return problems;
};

const sumsFor = (files) =>
  Object.fromEntries(
    Object.entries(files)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, text]) => [name, checksumOf(text)]),
  );
const sameFiles = (sums, files) => {
  const wanted = sumsFor(files);
  const names = new Set([...Object.keys(sums), ...Object.keys(wanted)]);
  return [...names].every((name) => sums[name] === wanted[name]);
};

/** Copies the kit into one site. Returns what prevented it. */
const copyTo = ({ folder, files }) => {
  if (!existsSync(folder)) return [`not found: ${folder}`];
  const state = readKitFile(folder);
  const wanted = sumsFor(files);
  if (!force) {
    if (state !== null && state.version > version) return [`has version ${state.version}, newer than the kit here`];
    if (state !== null && state.version === version && !sameFiles(state.files, files)) {
      return [`the kit changed, but kit/VERSION is still ${version}: raise it (or use --force for a trial)`];
    }
    // Somebody's edit would be lost: neither what the kit delivered last time nor what it delivers now.
    const edited = [...new Set([...Object.keys(wanted), ...Object.keys(state?.files ?? {})])]
      .filter((name) => existsSync(join(folder, name)))
      .filter((name) => ![state?.files[name], wanted[name]].includes(checksum(join(folder, name))));
    if (edited.length > 0) return edited.map((name) => `edited, not overwritten: site/${name}`);
  }
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), text);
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
  const group = `${site.group} at version ${at}`;
  counts.set(group, (counts.get(group) ?? 0) + 1);
}
console.log([...counts].map(([group, n]) => `${n} ${group}`).join(', ') + `; ${failed} with problems`);
process.exit(failed > 0 ? 1 : 0);
