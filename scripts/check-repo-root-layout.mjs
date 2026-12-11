#!/usr/bin/env node
// INV-VERIFY-158: the reviewed layout is the only tracked-root allowlist.
// `--selftest` (INV-VERIFY-001) proves each detector fires on a hostile case,
// against synthetic tables and a throwaway Git index, before the real tree is read.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function reviewedEntries(markdown) {
  const section = markdown
    .replace(/\r\n/g, '\n')
    .split('## Reviewed root entries\n')[1]
    ?.split('\n## ')[0];
  if (!section) throw new Error('missing reviewed root entries table');
  const entries = new Map();
  for (const line of section.split('\n')) {
    if (!/^\|\s*`/.test(line)) continue;
    const match = line.match(
      /^\|\s*`([^`]+)`\s*\|\s*(.*?)\s*\|\s*(KEEP|MOVE|REMOVE)\s*\|\s*(.*?)\s*\|$/
    );
    if (!match) throw new Error('malformed reviewed root entry');
    const [, name, reader, verdict, destination] = match;
    if (name.includes('/') || /\s/.test(name) || name === '.' || name === '..') {
      throw new Error('reviewed root names must be single path components');
    }
    if (entries.has(name)) throw new Error(`duplicate reviewed root entry: ${name}`);
    if (!reader.trim() || !destination.trim()) throw new Error('missing reader or destination');
    entries.set(name, verdict);
  }
  if (entries.size === 0) throw new Error('empty reviewed root entries table');
  if (![...entries.values()].includes('KEEP')) throw new Error('empty KEEP allowlist');
  return entries;
}

export function checkLayout(root) {
  const reviewed = reviewedEntries(
    readFileSync(resolve(root, 'docs/architecture/REPO_LAYOUT.md'), 'utf8')
  );
  const tracked = execFileSync('git', ['ls-files', '--cached', '-z'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
    .split('\0')
    .filter(Boolean);
  if (tracked.length === 0) throw new Error('empty tracked file inventory');
  const entries = [...new Set(tracked.map((file) => file.split('/')[0]))].sort();
  const problems = entries
    .filter((entry) => reviewed.get(entry) !== 'KEEP')
    .map((entry) => `unreviewed tracked root entry: ${JSON.stringify(entry)}`);
  for (const [entry, verdict] of reviewed) {
    if (verdict === 'KEEP' && !entries.includes(entry)) problems.push(`stale KEEP entry: ${entry}`);
  }
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return entries.length;
}

const SELFTEST_HEADER =
  '## Reviewed root entries\n\n| Root entry | Reader | Verdict | Destination |\n| --- | --- | --- | --- |\n';
const selftestRow = (name, verdict = 'KEEP', reader = 'fixture reader') =>
  `| \`${name}\` | ${reader} | ${verdict} | — |\n`;

/** Runs `fn` and returns its error message, or null when it did not throw. */
function thrown(fn) {
  try {
    fn();
    return null;
  } catch (error) {
    return error.message;
  }
}

/** Hostile cases: each must be rejected by the real parser/checker; the clean cases must pass. */
export function selftest() {
  const failures = [];
  const expect = (name, ok) => ok || failures.push(name);
  const rejects = (name, fn, message) => expect(name, message.test(thrown(fn) ?? ''));
  const table = (rows) => SELFTEST_HEADER + rows;

  // reviewedEntries: inventory parser.
  const clean = thrown(() =>
    reviewedEntries(table(selftestRow('docs') + selftestRow('README.md')))
  );
  expect('a well-formed KEEP table parses', clean === null);
  rejects(
    'a missing table is rejected',
    () => reviewedEntries('no table'),
    /missing reviewed root entries table/
  );
  rejects(
    'an empty table is rejected',
    () => reviewedEntries(table('')),
    /empty reviewed root entries table/
  );
  rejects(
    'a duplicate row is rejected',
    () => reviewedEntries(table(selftestRow('docs') + selftestRow('docs'))),
    /duplicate reviewed root entry/
  );
  rejects(
    'an unknown verdict is malformed',
    () => reviewedEntries(table(selftestRow('docs', 'allow'))),
    /malformed reviewed root entry/
  );
  rejects(
    'a multi-component path is rejected',
    () => reviewedEntries(table(selftestRow('../outside'))),
    /single path components/
  );
  rejects(
    'a row without a reader is rejected',
    () => reviewedEntries(table(selftestRow('docs', 'KEEP', ''))),
    /missing reader or destination/
  );
  rejects(
    'a table with no KEEP row is rejected',
    () => reviewedEntries(table(selftestRow('docs', 'REMOVE'))),
    /empty KEEP allowlist/
  );

  // checkLayout: against a throwaway Git index, isolated from any ambient GIT_* repository.
  const saved = {};
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  const root = mkdtempSync(join(tmpdir(), 'brightpath-root-layout-selftest-'));
  try {
    const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'ignore' });
    const write = (path, content = '') => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    };
    const review = (rows) => write('docs/architecture/REPO_LAYOUT.md', table(rows));
    git('init', '-q');
    review(selftestRow('docs') + selftestRow('README.md'));
    write('README.md', 'fixture\n');
    rejects(
      'an empty tracked inventory is rejected',
      () => checkLayout(root),
      /empty tracked file inventory/
    );
    git('add', '--', 'README.md', 'docs');
    expect(
      'a fully reviewed tracked root passes',
      thrown(() => checkLayout(root)) === null && checkLayout(root) === 2
    );
    write('stray-root-file.txt');
    git('add', '--', 'stray-root-file.txt');
    rejects(
      'a staged unreviewed root file is rejected',
      () => checkLayout(root),
      /unreviewed tracked root entry: "stray-root-file.txt"/
    );
    git('rm', '-q', '--cached', '--', 'stray-root-file.txt');
    review(selftestRow('docs') + selftestRow('README.md', 'REMOVE'));
    rejects(
      'a REMOVE row never grants authority',
      () => checkLayout(root),
      /unreviewed tracked root entry: "README.md"/
    );
    review(selftestRow('docs') + selftestRow('README.md') + selftestRow('missing.txt'));
    rejects(
      'a stale KEEP row is rejected',
      () => checkLayout(root),
      /stale KEEP entry: missing.txt/
    );
  } catch (error) {
    failures.push(`fixture error: ${error.message}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
    for (const [key, value] of Object.entries(saved))
      if (value !== undefined) process.env[key] = value;
  }
  return failures;
}

const SELFTEST_CASES = 13;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.slice(2).length === 1 && process.argv[2] === '--selftest') {
    const failures = selftest();
    for (const f of failures) console.error(`repo-root-layout: SELFTEST FAIL ${f}`);
    if (failures.length) process.exit(1);
    console.log(`repo-root-layout: SELFTEST PASS ${SELFTEST_CASES} hostile cases classified`);
    process.exit(0);
  }
  try {
    const args = process.argv.slice(2);
    if (args.length !== 0 && !(args.length === 2 && args[0] === '--root')) {
      throw new Error('usage: node scripts/check-repo-root-layout.mjs [--root <checkout>]');
    }
    const root =
      args.length === 2 ? resolve(args[1]) : resolve(dirname(fileURLToPath(import.meta.url)), '..');
    console.log(
      `PASS: repository root layout (${checkLayout(root)} tracked entries, all reviewed KEEP)`
    );
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
  }
}
