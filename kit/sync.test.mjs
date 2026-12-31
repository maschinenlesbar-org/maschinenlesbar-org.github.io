// node --test kit/sync.test.mjs: copies the kit into an invented website, search and tool in a temporary folder.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
let root, website, tool, search;

const run = (script, ...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  return { status, output: stdout + stderr };
};
const sync = (...args) => run(join(website, 'kit/sync.mjs'), ...args);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'kit-'));
  website = join(root, 'sites/website');
  tool = join(root, 'cli/one-cli/site');
  cpSync(here, join(website, 'kit'), { recursive: true });
  mkdirSync(join(website, 'site/_data'), { recursive: true });
  mkdirSync(tool, { recursive: true });
  search = join(root, 'search/portal/static');
  mkdirSync(search, { recursive: true });
  writeFileSync(join(website, 'site/_data/tools.json'), '[{ "de": "Eins", "tools": [{ "repo": "one-cli", "bin": "one", "documents": "one.de", "de": { "title": "Eins" } }] }]');
  assert.equal(sync().status, 0);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

test('after copying, the check finds nothing', () => {
  const { status, output } = sync('--check');
  assert.equal(status, 0, output);
  assert.match(output, /1 CLI sites at version \d+; 0 with problems/);
  assert.equal(run(join(tool, 'scripts/check-kit.mjs')).status, 0);
});

test('each site gets its part: the website, the search, a tool with its entry in the list', () => {
  assert.ok(existsSync(join(website, 'site/_includes/site-header.html')));
  assert.ok(!existsSync(join(website, 'site/_plugins/project.rb')));
  assert.deepEqual(readdirSync(search).sort(), ['kit.json', 'style.css', 'tools.json']);
  assert.deepEqual(JSON.parse(readFileSync(join(search, 'tools.json'), 'utf8')), [{ source: 'one.de', title: 'Eins', repo: 'one-cli' }]);
  assert.equal(readFileSync(join(search, 'style.css'), 'utf8'), readFileSync(join(tool, 'assets/css/style.css'), 'utf8'));
  assert.equal(JSON.parse(readFileSync(join(tool, '_data/tool.json'), 'utf8')).bin, 'one');
});

test('one changed byte is named, by both checks, and not overwritten', () => {
  appendFileSync(join(tool, '404.html'), ' ');
  for (const { status, output } of [sync('--check'), sync(), run(join(tool, 'scripts/check-kit.mjs'))]) {
    assert.equal(status, 1);
    assert.match(output, /site\/404\.html/);
  }
  assert.equal(sync('--force', 'one-cli').status, 0);
  assert.equal(sync('--check').status, 0);
});

test('a missing file is named', () => {
  rmSync(join(tool, 'sitemap.xml'));
  assert.match(sync('--check').output, /edited or missing: site\/sitemap\.xml/);
});

test('a change of the kit needs a new version; an older copy is only a note', () => {
  appendFileSync(join(website, 'kit/cli/404.html'), '<!-- new -->\n');
  rmSync(join(website, 'kit/cli/sitemap.xml'));
  assert.match(sync().output, /kit\/VERSION is still/);
  assert.equal(sync('--check').status, 1);

  writeFileSync(join(website, 'kit/VERSION'), '99\n');
  const older = sync('--check');
  assert.equal(older.status, 0, older.output);
  assert.match(older.output, /the kit is at 99/);

  assert.equal(sync().status, 0);
  assert.match(readFileSync(join(tool, '404.html'), 'utf8'), /<!-- new -->/);
  assert.ok(!existsSync(join(tool, 'sitemap.xml')));
  assert.match(sync('--check').output, /1 CLI sites at version 99/);
});

test('every tool has its texts in both languages, and an example that calls it', () => {
  const groups = JSON.parse(readFileSync(join(here, '../site/_data/tools.json'), 'utf8'));
  for (const tool of groups.flatMap((group) => group.tools)) {
    for (const lang of ['de', 'en']) {
      for (const key of ['title', 'by', 'text']) assert.ok(tool[lang][key], `${tool.repo}: ${lang}.${key}`);
      assert.ok(tool[lang].text.startsWith(`\`${tool.bin}\` `), tool.repo);
    }
    assert.ok(tool.example.startsWith(`${tool.bin} `), tool.repo);
  }
});

test('the texts of header and footer have the same keys in both languages', () => {
  const text = readFileSync(join(here, 'common/_data/shell.yml'), 'utf8');
  const keys = (lang) => [...text.split(`\n${lang}:\n`)[1].split('\n\n')[0].matchAll(/^  (\w+):/gm)].map(([, k]) => k);
  assert.ok(keys('en').length > 5);
  assert.deepEqual(keys('de'), keys('en'));
});

test('an unknown site or option is refused', () => {
  assert.equal(sync('two-cli').status, 2);
  assert.equal(sync('--chek').status, 2);
});
