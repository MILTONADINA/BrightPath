// INV-DATA-002 — fixtures for scripts/check-migration-order.mjs in throwaway git repos.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { printable, rootOpenCause } from './check-migration-order.mjs';

const GATE = resolve(dirname(fileURLToPath(import.meta.url)), 'check-migration-order.mjs');
// R-MO1: every fixture repo lives under os.tmpdir(), and every git/spawn call below names its directory
// explicitly (cwd plus `git -C`), so a fixture can never write into the repository this file lives in.
const ROOT = mkdtempSync(join(tmpdir(), 'mig-order-'));
after(() => rmSync(ROOT, { recursive: true, force: true }));
let seq = 0;
const scratch = () => mkdtempSync(join(ROOT, `f${seq++}-`));

/**
 * State of the repository enclosing this test file; the guard requires it unchanged. A git failure throws:
 * a guard that cannot read the state must fail, not compare two error strings and pass.
 */
function enclosingState() {
  const here = dirname(fileURLToPath(import.meta.url));
  const q = (...args) => {
    const r = spawnSync('git', ['-C', here, ...args], { cwd: here, env: cleanEnv(), encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`guard cannot read the enclosing repository: git ${args[0]} exited ${r.status}: ${r.stderr}`);
    return r.stdout;
  };
  // Files under the git directory are read through `rev-parse --git-path`, so a linked worktree resolves correctly.
  const gitFile = (name) => resolve(here, q('rev-parse', '--git-path', name).trim());
  const readOr = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '<absent>');
  const state = {
    head: q('rev-parse', 'HEAD').trim(),
    refs: q('for-each-ref'),
    porcelain: q('status', '--porcelain', '--untracked-files=all'),
    ignored: q('status', '--porcelain', '--ignored=matching', '--untracked-files=all'), // ignored files are invisible to plain status
    objects: /^count: \d+$/m.exec(q('count-objects', '-v'))?.[0], // a stray `hash-object -w` adds a loose object
    config: readOr(gitFile('config')), // remotes, branch settings, any `git config` write
    remotes: q('remote', '-v'),
    exclude: readOr(gitFile('info/exclude')),
    hooks: existsSync(gitFile('hooks')) ? readdirSync(gitFile('hooks')).sort().join('\n') : '<absent>',
    worktrees: q('worktree', 'list', '--porcelain'),
  };
  if (state.objects === undefined) throw new Error('guard cannot read the loose object count of the enclosing repository');
  if (!/^[0-9a-f]{40}$/.test(state.head)) throw new Error(`guard read a HEAD that is not a 40-hex SHA: ${JSON.stringify(state.head)}`);
  return state;
}
const ENCLOSING_BEFORE = enclosingState();

function assertEnclosingUnchanged() {
  const now = enclosingState();
  assert.equal(now.head, ENCLOSING_BEFORE.head, 'HEAD moved: a fixture committed into the enclosing repo');
  assert.equal(now.refs, ENCLOSING_BEFORE.refs, 'refs changed in the enclosing repo');
  assert.equal(now.porcelain, ENCLOSING_BEFORE.porcelain, 'git status --porcelain changed in the enclosing repo');
  assert.equal(now.objects, ENCLOSING_BEFORE.objects, 'loose objects were added to the enclosing repo');
  assert.equal(now.ignored, ENCLOSING_BEFORE.ignored, 'ignored files changed in the enclosing repo');
  assert.equal(now.config, ENCLOSING_BEFORE.config, '.git/config changed in the enclosing repo');
  assert.equal(now.remotes, ENCLOSING_BEFORE.remotes, 'remotes changed in the enclosing repo');
  assert.equal(now.exclude, ENCLOSING_BEFORE.exclude, '.git/info/exclude changed in the enclosing repo');
  assert.equal(now.hooks, ENCLOSING_BEFORE.hooks, 'hooks changed in the enclosing repo');
  assert.equal(now.worktrees, ENCLOSING_BEFORE.worktrees, 'worktrees changed in the enclosing repo');
}
// Structural: runs after every test whatever their order, so the guard cannot be defeated by moving it.
after(assertEnclosingUnchanged);

// Ambient repo variables (e.g. inside a git hook) would redirect fixture git calls to the outer repo.
function cleanEnv() {
  const env = { ...process.env };
  // Every GIT_* variable goes (GIT_COMMON_DIR, GIT_OBJECT_DIRECTORY, GIT_NAMESPACE, GIT_CONFIG_COUNT, ... redirect git too).
  for (const k of Object.keys(env)) if (k.startsWith('GIT_')) delete env[k];
  // Pin git config so a user's global/system settings cannot change fixture behaviour.
  env.GIT_CONFIG_GLOBAL = devNull;
  env.GIT_CONFIG_NOSYSTEM = '1';
  return env;
}

// The one place a fixture runs git: every other helper goes through it, so a missing directory here is the only way to leak.
function gitIn(cwd, args, extra) {
  return execFileSync('git', ['-C', cwd, ...args], { cwd, env: cleanEnv(), ...extra });
}

function git(cwd, ...args) {
  gitIn(cwd, ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { stdio: 'ignore' });
}

function gitOut(cwd, ...args) {
  return gitIn(cwd, args, { encoding: 'utf8' }).trim();
}

/** Runs the gate against the repository `dir` with an explicit --root; cwd is `dir` unless given. */
function gate(dir, args, cwd = dir, entry = GATE, pathEnv = undefined) {
  const env = cleanEnv();
  if (pathEnv !== undefined) env.PATH = pathEnv;
  return spawnSync(process.execPath, [entry, '--root', dir, ...args], { cwd, env, encoding: 'utf8' });
}

/** Repo whose `main` holds the given base migrations; HEAD is a new branch off it. */
function fixture(baseNames, mainBranch = 'main') {
  const dir = scratch();
  git(dir, 'init', '-q', '-b', mainBranch);
  mkdirSync(join(dir, 'supabase/migrations/tests'), { recursive: true });
  writeFileSync(join(dir, 'supabase/migrations/README.md'), 'readme\n');
  writeFileSync(join(dir, 'supabase/migrations/tests/t.sql'), 'select 1;\n');
  for (const n of baseNames) writeFileSync(join(dir, 'supabase/migrations', n), 'select 1;\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  git(dir, 'switch', '-q', '-c', 'feature/x');
  return dir;
}

function add(dir, name) {
  writeFileSync(join(dir, 'supabase/migrations', name), 'select 2;\n');
}

/** Runs the gate on the state as committed: it reads HEAD, so the fixture's edits are committed first. */
function run(dir) {
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'change');
  return runUncommitted(dir);
}

function runUncommitted(dir, ...args) {
  const r = gate(dir, args.length ? args : ['--base', 'main']);
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

const BASE = ['20261001000000_first.sql', '20261018020000_newest.sql'];

test('a correct addition passes', () => {
  const dir = fixture(BASE);
  add(dir, '20261019000000_later.sql');
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /PASS \(3 migrations, 1 added vs merge base, base newest 20261018020000\)/);
});

test('a duplicate version fails and names the files', () => {
  const dir = fixture(BASE);
  add(dir, '20261001000000_copy.sql');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261001000000_copy\.sql/);
  assert.match(r.out, /duplicate version 20261001000000 \(also 20261001000000_first\.sql\)/);
  assert.match(r.out, /20261001000000_first\.sql: duplicate version 20261001000000 \(also 20261001000000_copy\.sql\)/);
  assert.match(r.out, /FAIL \(2 violation\(s\)\)/);
});

test('an added migration older than the base newest fails', () => {
  const dir = fixture(BASE);
  add(dir, '20260906000000_old.sql');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20260906000000_old\.sql/);
  assert.match(r.out, /does not sort after/);
});

test('an added migration equal to the base newest version fails', () => {
  const dir = fixture(BASE);
  add(dir, '20261018020000_other.sql');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261018020000_other\.sql/);
  assert.match(r.out, /duplicate version 20261018020000/);
});

test('a suffix-only rename of an existing file passes', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  renameSync(join(m, '20261001000000_first.sql'), join(m, '20261001000000_first_renamed.sql'));
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /PASS \(2 migrations, 0 added vs merge base/);
});

test('a rename that moves an existing file to an older new version fails', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  renameSync(join(m, '20261001000000_first.sql'), join(m, '20260906000000_first.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261001000000_first\.sql: base migration version 20261001000000 was deleted or re-versioned/);
  assert.match(r.out, /20260906000000_first\.sql: added version 20260906000000 does not sort after/);
});

test('a rename onto a version another file holds fails', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  renameSync(join(m, '20261001000000_first.sql'), join(m, '20261018020000_first.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /duplicate version 20261018020000/);
});

test('a malformed name fails', () => {
  for (const bad of [
    '2026101900_short.sql',
    '20261019000000_Upper.sql',
    '20261019000000-dash.sql',
    '20261019000000_upper.SQL',
    '20261019000000_backup.sql.bak',
    '20261019000000_notes.txt',
    'zz_not_a_migration.sql',
    '202610190000000_fifteen_digits.sql',
    '2026101900000_thirteen_digits.sql',
    'x20261019000000_prefix.sql',
    '20261019000000_a.sql\u200b',
  ]) {
    const dir = fixture(BASE);
    add(dir, bad);
    const r = run(dir);
    assert.equal(r.code, 1, `${bad}: ${r.out}`);
    assert.match(r.out, /malformed name/);
    const shown = bad.replace('\u200b', '\\u200b'); // format characters are escaped in output
    assert.ok(r.out.includes(shown), `${bad} named in output: ${r.out}`);
  }
});

test('an unresolvable base fails closed', () => {
  const dir = fixture(BASE);
  const r = gate(dir, ['--base', 'no-such-rev']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /cannot resolve base no-such-rev/);
});

test('an unresolvable explicit --base does not fall back to dev', () => {
  const dir = fixture(BASE, 'dev');
  const r = gate(dir, ['--base', 'no-such-rev']);
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /cannot resolve base no-such-rev/);
});

test('the gate has no clock rule: a far but possible timestamp passes', () => {
  for (const v of ['20991231235959', '20270101000000', '20280229120000']) {
    const dir = fixture(BASE);
    add(dir, `${v}_far.sql`);
    const r = run(dir);
    assert.equal(r.code, 0, `${v}: ${r.out}`);
    assert.match(r.out, /PASS \(3 migrations, 1 added vs merge base/);
  }
});

test('an added version that cannot be a timestamp fails, so it cannot block every later migration', () => {
  for (const v of [
    '99999999999999', // year out of range
    '21000101000000', // year 2100
    '19991231235959', // year 1999
    '20261301000000', // month 13
    '20260001000000', // month 00
    '20261100000000', // day 00
    '20261131000000', // 31 November
    '20270229000000', // 29 February, not a leap year
    '21000229000000', // would be a non-leap century, and is out of range anyway
    '20261019240000', // hour 24
    '20261019006000', // minute 60
    '20261019000060', // second 60
  ]) {
    const dir = fixture(BASE);
    add(dir, `${v}_odd.sql`);
    const r = run(dir);
    assert.equal(r.code, 1, `${v}: ${r.out}`);
    assert.ok(r.out.includes(`${v}_odd.sql: added version ${v} is not a valid YYYYMMDDHHMMSS timestamp`), `${v}: ${r.out}`);
  }
});

test('timestamp edges that can exist pass: leap day, century leap year, last second', () => {
  for (const v of ['20280229000000', '20290228235959', '20261231235959']) {
    const dir = fixture(BASE);
    add(dir, `${v}_edge.sql`);
    const r = run(dir);
    assert.equal(r.code, 0, `${v}: ${r.out}`);
  }
});

test('a base migration that is not a valid timestamp is kept as is: only additions are range-checked', () => {
  const dir = fixture([...BASE, '20261019240000_legacy.sql']); // hour 24, already applied
  add(dir, '20261020000000_new.sql');
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /PASS \(4 migrations, 1 added vs merge base, base newest 20261019240000\)/);
});

// Any clock, timer or time-formatting API makes the verdict depend on when it runs.
const CLOCK_API =
  /\b(Date|performance|hrtime|setTimeout|setInterval|setImmediate|uptime|Intl|toISOString|getTime|toLocale\w*|Temporal|mtime\w*|birthtime\w*|ctime\w*|atime\w*|timeout|toUTCString|toDateString|toTimeString|getUTC\w*|getFullYear|getMonth|getDate|getDay|getHours|getMinutes|getSeconds|getTimezoneOffset|statSync|lstatSync|fstatSync|stat)\b/;

test('the clock-API guard recognises every way to read time', () => {
  for (const bad of [
    'Date.now()',
    'new Date()',
    'Date()',
    'Date.UTC(1)',
    'Date.parse(x)',
    'performance.now()',
    'process.hrtime.bigint()',
    'setTimeout(f, 1)',
    'setInterval(f, 1)',
    'process.uptime()',
    'x.getTime()',
    'x.toISOString()',
    'Intl.DateTimeFormat()',
    'statSync(f).mtimeMs',
    'st.mtime',
    'st.birthtimeMs',
    'st.ctimeMs',
    'AbortSignal.timeout(5)',
    'x.toUTCString()',
    'x.getUTCFullYear()',
    'x.getFullYear()',
  ]) {
    assert.match(bad, CLOCK_API, bad);
  }
});

test('the gate source never reads the wall clock', () => {
  const src = readFileSync(GATE, 'utf8');
  assert.doesNotMatch(src, CLOCK_API);
});

test('names with doubled, leading or trailing underscores match the structural rule', () => {
  for (const ok of ['_.sql', 'a__b.sql', 'a_.sql', '_a.sql']) {
    const dir = fixture(BASE);
    add(dir, `20261019000000_${ok}`);
    const r = run(dir);
    assert.equal(r.code, 0, `${ok}: ${r.out}`);
  }
});

test('two base files sharing one version are both reported when it is dropped', () => {
  const dir = fixture([...BASE, '20261002000000_twin_a.sql', '20261002000000_twin_b.sql']);
  const m = join(dir, 'supabase/migrations');
  rmSync(join(m, '20261002000000_twin_a.sql'));
  rmSync(join(m, '20261002000000_twin_b.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(
    r.out,
    /20261002000000_twin_a\.sql, 20261002000000_twin_b\.sql: base migration version 20261002000000 was deleted or re-versioned/,
  );
});

test('a merge-base listing with files that all fail to parse fails closed', () => {
  const dir = fixture(['notes.txt']);
  add(dir, '20261019000000_later.sql');
  const r = run(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /merge-base listing has migration files but none parse/);
});

test('a symlink at a migration name is flagged on the working-tree side', () => {
  const dir = fixture(BASE);
  symlinkSync('20261001000000_first.sql', join(dir, 'supabase/migrations/20261019000000_link.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261019000000_link\.sql: not a regular file/);
});

test('a symlink present at the base counts as present: deleting it is a violation', () => {
  const dir = fixture(BASE);
  git(dir, 'switch', '-q', 'main');
  symlinkSync('20261001000000_first.sql', join(dir, 'supabase/migrations/20261019000000_link.sql'));
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base symlink');
  git(dir, 'switch', '-q', '-c', 'feature/y');
  rmSync(join(dir, 'supabase/migrations/20261019000000_link.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261019000000_link\.sql: base migration version 20261019000000 was deleted or re-versioned/);
});

test('the gate still runs, and fails closed, when its own path contains a space', () => {
  const dir = fixture(BASE);
  const spaced = join(scratch(), 'sp ace');
  mkdirSync(spaced, { recursive: true });
  const copy = join(spaced, 'check-migration-order.mjs');
  copyFileSync(GATE, copy);
  const r = gate(dir, ['--base', 'no-such-rev'], dir, copy);
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /cannot resolve base/);
});

test('no merge base between base and HEAD fails closed', () => {
  const dir = fixture(BASE);
  git(dir, 'switch', '-q', '--orphan', 'unrelated');
  writeFileSync(join(dir, 'x.txt'), 'x\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'unrelated root');
  const r = run(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /no merge base/);
});

test('an empty migrations directory fails closed', () => {
  const dir = fixture([]);
  const r = run(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /scanned 0 migrations/);
});

test('an empty merge-base listing fails closed instead of disabling the ordering rule', () => {
  const dir = fixture([]);
  add(dir, '20200101000000_old.sql');
  add(dir, '20200102000000_older.sql');
  const r = run(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /merge-base listing has 0 migrations/);
});

/** Like fixture(), but main gains a newer migration AFTER the branch point. */
function movedOnFixture() {
  const dir = scratch();
  git(dir, 'init', '-q', '-b', 'main');
  mkdirSync(join(dir, 'supabase/migrations'), { recursive: true });
  for (const n of BASE) writeFileSync(join(dir, 'supabase/migrations', n), 'select 1;\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  writeFileSync(join(dir, 'supabase/migrations/20261025000000_dev_moved_on.sql'), 'select 1;\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'dev moves on');
  git(dir, 'switch', '-q', '-c', 'feature/x', 'main~1');
  return dir;
}

test('compares against the merge base, not the base tip, when dev has moved on', () => {
  const dir = movedOnFixture();
  add(dir, '20261019000000_later.sql'); // after merge-base newest, before base-tip newest
  const pass = run(dir);
  assert.equal(pass.code, 0, pass.out);
  assert.match(pass.out, /base newest 20261018020000/);
  add(dir, '20261001000001_old.sql'); // before merge-base newest: still fails
  const fail = run(dir);
  assert.equal(fail.code, 1, fail.out);
  assert.match(fail.out, /20261001000001_old\.sql/);
});

test('a rename to a newer version fails: the base version is gone', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  renameSync(join(m, '20261001000000_first.sql'), join(m, '20261020000000_first.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261001000000_first\.sql: base migration version 20261001000000 was deleted or re-versioned/);
});

test('deleting a base migration fails', () => {
  const dir = fixture(BASE);
  rmSync(join(dir, 'supabase/migrations/20261001000000_first.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /deleted or re-versioned/);
});

test('a base migration with a malformed name does not license a same-prefix addition', () => {
  const dir = fixture([...BASE, '20261001000001-dash.sql']);
  const m = join(dir, 'supabase/migrations');
  rmSync(join(m, '20261001000001-dash.sql'));
  add(dir, '20261001000001_old.sql');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261001000001_old\.sql: added version 20261001000001 does not sort after/);
});

test('a base with no migrations fails closed, not as accept-everything', () => {
  const dir = fixture([]);
  add(dir, '20200101000000_first.sql');
  const r = run(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /merge-base listing has 0 migrations/);
});

test('a tracked directory named like a migration is ignored, not scanned as a file', () => {
  const dir = fixture(BASE);
  // git tracks no empty directory, so the directory holds a file: HEAD then lists a tree entry at the migration name.
  mkdirSync(join(dir, 'supabase/migrations/20261019000000_dir.sql'));
  writeFileSync(join(dir, 'supabase/migrations/20261019000000_dir.sql/inner.sql'), 'select 3;\n');
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /PASS \(2 migrations, 0 added/);
  assert.equal(gitOut(dir, 'ls-tree', 'HEAD', 'supabase/migrations/20261019000000_dir.sql').split(/\s/)[1], 'tree', 'the fixture must track a tree there');
});

test('a missing migrations directory fails closed', () => {
  const dir = fixture(BASE);
  rmSync(join(dir, 'supabase/migrations'), { recursive: true, force: true });
  const r = run(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /supabase\/migrations missing/);
});

test('an unknown argument fails closed instead of selecting the default base', () => {
  const dir = fixture(BASE);
  for (const args of [['--bsae', 'main'], ['--base', 'main', '--extra'], ['main'], ['--base=main']]) {
    const r = runUncommitted(dir, ...args);
    assert.equal(r.code, 2, `${args.join(' ')}: ${r.out}`);
    assert.match(r.out, /unknown argument/);
  }
});

test('an untracked or ignored file is not counted as present at HEAD', () => {
  const dir = fixture(BASE);
  writeFileSync(join(dir, '.gitignore'), 'supabase/migrations/20261019000000_ignored.sql\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'ignore rule');
  add(dir, '20261019000000_ignored.sql');
  add(dir, '20260906000000_untracked_old.sql');
  const r = runUncommitted(dir);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /PASS \(2 migrations, 0 added vs merge base/);
});

test('--base without a value fails closed', () => {
  const dir = fixture(BASE);
  const r = gate(dir, ['--base']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--base needs a revision/);
});

/** dev tip holds a newer migration than origin/dev; the branch starts at the dev tip. */
function defaultBaseFixture() {
  const dir = fixture(BASE, 'dev');
  const old = gitOut(dir, 'rev-parse', 'HEAD');
  git(dir, 'switch', '-q', 'dev');
  writeFileSync(join(dir, 'supabase/migrations/20261019120000_dev_tip.sql'), 'select 1;\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'dev tip');
  git(dir, 'switch', '-q', 'feature/x');
  git(dir, 'merge', '-q', '--ff-only', 'dev');
  return { dir, old };
}

const runDefault = (dir) => {
  const r = gate(dir, []);
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};

test('the default base falls back to dev when origin/dev does not exist', () => {
  const { dir } = defaultBaseFixture();
  const r = runDefault(dir);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /base newest 20261019120000/);
});

test('the default base prefers origin/dev over dev', () => {
  const { dir, old } = defaultBaseFixture();
  git(dir, 'update-ref', 'refs/remotes/origin/dev', old);
  const r = runDefault(dir);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /base newest 20261018020000/);
});

test('the default base fails closed when neither origin/dev nor dev resolves', () => {
  const dir = fixture(BASE); // only main exists
  const r = runDefault(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /cannot resolve base origin\/dev or dev/);
});

test('--base with an empty value fails closed', () => {
  const dir = fixture(BASE);
  const r = gate(dir, ['--base', '']);
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /--base needs a revision/);
});

test('a base with migrations and a working tree with none fails closed, not as deletions', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  for (const n of BASE) rmSync(join(m, n));
  const r = run(dir);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /scanned 0 migrations/);
});

test('deleting a base file with a non-ASCII name is reported by its raw, unquoted name', () => {
  const odd = '20261019000000_caf\u00e9.sql';
  const dir = fixture([...BASE, odd]);
  const m = join(dir, 'supabase/migrations');
  rmSync(join(m, odd));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  // git would print "caf\303\251" without -z; the raw name proves the quoting is not in play.
  assert.ok(r.out.includes(`${odd}: base migration with a malformed name was deleted`), r.out);
  assert.doesNotMatch(r.out, /\\303/);
  rmSync(join(m, '20261001000000_first.sql'));
  const both = run(dir);
  assert.equal(both.code, 1, both.out);
  assert.match(both.out, /20261001000000_first\.sql: base migration version 20261001000000 was deleted/);
});

test('deleting or renaming a base file with a malformed name fails; keeping it by name is not a deletion', () => {
  const bad = '20261030000000_Big.sql';
  const dir = fixture([...BASE, bad]);
  const m = join(dir, 'supabase/migrations');
  rmSync(join(m, bad));
  const del = run(dir);
  assert.equal(del.code, 1, del.out);
  assert.match(del.out, /20261030000000_Big\.sql: base migration with a malformed name was deleted or renamed/);
  const kept = fixture([...BASE, bad]);
  const keptRun = run(kept);
  assert.equal(keptRun.code, 1, keptRun.out);
  assert.match(keptRun.out, /20261030000000_Big\.sql: malformed name/);
  assert.doesNotMatch(keptRun.out, /was deleted or renamed/);
});

test('ambient GIT_DIR, GIT_INDEX_FILE, GIT_WORK_TREE, GIT_COMMON_DIR, GIT_OBJECT_DIRECTORY and GIT_NAMESPACE do not redirect the fixtures', () => {
  const outer = scratch();
  const saved = {};
  const redirecting = ['GIT_DIR', 'GIT_INDEX_FILE', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_NAMESPACE', 'GIT_CEILING_DIRECTORIES'];
  for (const k of redirecting) saved[k] = process.env[k];
  process.env.GIT_COMMON_DIR = join(outer, 'nope-common.git');
  process.env.GIT_OBJECT_DIRECTORY = join(outer, 'nope-objects');
  process.env.GIT_NAMESPACE = 'nope';
  process.env.GIT_CEILING_DIRECTORIES = outer;
  process.env.GIT_DIR = join(outer, 'nope.git');
  process.env.GIT_INDEX_FILE = join(outer, 'nope-index');
  process.env.GIT_WORK_TREE = outer;
  try {
    const dir = fixture(BASE);
    add(dir, '20261019000000_later.sql');
    const r = run(dir);
    assert.equal(r.code, 0, r.out);
    assert.ok(existsSync(join(dir, '.git')), 'fixture must own its .git');
    assert.ok(!existsSync(join(outer, 'nope.git')), 'ambient GIT_DIR must not receive the fixture repo');
    assert.ok(!existsSync(join(outer, 'nope-common.git')), 'ambient GIT_COMMON_DIR must not receive the fixture repo');
    assert.ok(!existsSync(join(outer, 'nope-objects')), 'ambient GIT_OBJECT_DIRECTORY must not receive fixture objects');
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test('dangling and directory symlinks at migration names are flagged', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  symlinkSync('no-such-target.sql', join(m, '20261019000000_dangling.sql'));
  symlinkSync('tests', join(m, '20261019000001_dirlink.sql'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261019000000_dangling\.sql: not a regular file/);
  assert.match(r.out, /20261019000001_dirlink\.sql: not a regular file/);
});

test('a symlinked README.md is not exempt', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  rmSync(join(m, 'README.md'));
  symlinkSync('20261001000000_first.sql', join(m, 'README.md'));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /README\.md: not a regular file/);
});

test('violations print as VIOLATION supabase/migrations/<name>: <reason>, one per line', () => {
  const dir = fixture(BASE);
  add(dir, '20260906000000_old.sql');
  add(dir, 'bad.txt');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  const lines = r.out.split('\n');
  assert.ok(
    lines.includes(
      'VIOLATION supabase/migrations/20260906000000_old.sql: added version 20260906000000 does not sort after the base\'s newest 20261018020000',
    ),
    r.out,
  );
  assert.ok(
    lines.includes('VIOLATION supabase/migrations/bad.txt: malformed name (expected YYYYMMDDHHMMSS_snake.sql)'),
    r.out,
  );
  assert.ok(lines.includes('check-migration-order: FAIL (2 violation(s))'), r.out);
});

test('the gate runs when started through a symlink to it (realpath branch of isMain)', () => {
  const dir = fixture(BASE);
  add(dir, '20261019000000_later.sql');
  const link = join(scratch(), 'gate-link.mjs');
  symlinkSync(GATE, link);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'change');
  const r = gate(dir, ['--base', 'main'], dir, link);
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  assert.match(r.stdout, /PASS \(3 migrations/);
});

test('importing the gate under a non-file argv[1] does not throw', () => {
  const url = pathToFileURL(GATE).href;
  const r = spawnSync(
    process.execPath,
    ['-e', "import(process.argv[2]).then(() => console.log('imported'))", '/no/such/path', url],
    { cwd: ROOT, env: cleanEnv(), encoding: 'utf8' },
  );
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  assert.match(r.stdout, /imported/);
});

test('a repeated --base fails closed instead of ignoring the later one', () => {
  const dir = fixture(BASE);
  for (const args of [['--base', 'main', '--base', 'nonexist'], ['--base', 'main', '--base', 'main']]) {
    const r = runUncommitted(dir, ...args);
    assert.equal(r.code, 2, `${args.join(' ')}: ${r.out}`);
    assert.match(r.out, /--base given more than once/);
  }
});

test('a flag that is followed by a flag, or ends the line, reports the missing value, not a repeat', () => {
  const dir = fixture(BASE);
  for (const [args, re] of [
    [['--base', '--base'], /--base needs a revision/],
    [['--base', 'main', '--base'], /--base needs a revision/],
    [['--base', '--base', 'main'], /--base needs a revision/],
    [['--root', '--root'], /--root needs a repository path/],
    [['--root', dir, '--root'], /--root needs a repository path/],
  ]) {
    const r = runUncommitted(dir, ...args);
    assert.equal(r.code, 2, `${args.join(' ')}: ${r.out}`);
    assert.match(r.out, re, args.join(' '));
    assert.doesNotMatch(r.out, /more than once/, args.join(' '));
  }
});

test('a --base value that starts with a dash fails closed as an option-like value', () => {
  const dir = fixture(BASE);
  for (const value of ['--extra', '-x']) {
    const r = runUncommitted(dir, '--base', value);
    assert.equal(r.code, 2, `${value}: ${r.out}`);
    assert.match(r.out, /--base value must not start with "-"/);
  }
});

test('an executable (100755) migration is a regular file and passes', () => {
  const dir = fixture(BASE);
  add(dir, '20261019000000_exec.sql');
  chmodSync(join(dir, 'supabase/migrations/20261019000000_exec.sql'), 0o755);
  const r = run(dir);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /PASS \(3 migrations, 1 added vs merge base/);
});

test('README.txt and README without .md are flagged, only README.md is exempt', () => {
  const dir = fixture(BASE);
  add(dir, 'README.txt');
  add(dir, 'README');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /supabase\/migrations\/README\.txt: malformed name/);
  assert.match(r.out, /supabase\/migrations\/README: malformed name/);
});

test('a newline in a name is flagged, not dropped, and cannot forge a VIOLATION line', () => {
  const dir = fixture(BASE);
  add(dir, '20261019000000_a\nVIOLATION forged.sql');
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /FAIL \(1 violation\(s\)\)/);
  assert.ok(r.out.includes('20261019000000_a\\x0aVIOLATION forged.sql: malformed name'), r.out);
  assert.ok(!r.out.split('\n').some((l) => l.startsWith('VIOLATION forged')), r.out);
});

test('a gitlink (160000) entry at a migration name is flagged as not a regular file', () => {
  const dir = fixture(BASE);
  const sha = gitOut(dir, 'rev-parse', 'HEAD');
  git(dir, 'update-index', '--add', '--cacheinfo', `160000,${sha},supabase/migrations/20261019000000_sub.sql`);
  git(dir, 'commit', '-q', '-m', 'gitlink');
  const r = runUncommitted(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /20261019000000_sub\.sql: not a regular file/);
});

/** Adds a file straight to the index (no working-tree file), so case-folding file systems cannot merge names. */
function addTracked(dir, name, mode = '100644') {
  const blob = gitIn(dir, ['hash-object', '-w', '--stdin'], { input: 'select 2;\n', encoding: 'utf8' }).trim();
  git(dir, 'update-index', '--add', '--cacheinfo', `${mode},${blob},supabase/migrations/${name}`);
}

test('fixture git calls ignore a hostile global git config', () => {
  const hostile = join(scratch(), 'hostile-gitconfig');
  const ignore = join(scratch(), 'ignore-all');
  writeFileSync(ignore, '*\n');
  writeFileSync(hostile, `[core]\n\texcludesFile = ${ignore}\n`);
  const saved = { HOME: process.env.HOME, GIT_CONFIG_GLOBAL: process.env.GIT_CONFIG_GLOBAL };
  process.env.GIT_CONFIG_GLOBAL = hostile;
  process.env.HOME = dirname(hostile);
  try {
    const dir = fixture(BASE);
    add(dir, '20261019000000_later.sql');
    const r = run(dir);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /PASS \(3 migrations, 1 added vs merge base/);
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test('trailing whitespace and a trailing newline after .sql are malformed, not trimmed or matched', () => {
  for (const bad of ['20261019000000_b.sql ', '20261019000000_b.sql\t', '20261019000000_b.sql\n', '20261019000000_b.sql\r\n', ' 20261019000000_b.sql']) {
    const dir = fixture(BASE);
    add(dir, bad);
    const r = run(dir);
    assert.equal(r.code, 1, `${JSON.stringify(bad)}: ${r.out}`);
    assert.match(r.out, /malformed name/);
    assert.match(r.out, /FAIL \(1 violation\(s\)\)/);
  }
});

test('a base file with a trailing-whitespace name must keep that exact name', () => {
  const bad = '20261019000000_b.sql ';
  const dir = fixture([...BASE, bad]);
  rmSync(join(dir, 'supabase/migrations', bad));
  const r = run(dir);
  assert.equal(r.code, 1, r.out);
  assert.ok(r.out.includes('20261019000000_b.sql : base migration with a malformed name was deleted or renamed'), r.out);
});

test('control, bidi and format characters are escaped in violation output', () => {
  const cases = [
    ['\r', '\\x0d'],
    ['\t', '\\x09'],
    ['\u007f', '\\x7f'],
    ['\u0085', '\\x85'],
    ['\u009f', '\\x9f'],
    ['\u2028', '\\u2028'],
    ['\u2029', '\\u2029'],
    ['\u202e', '\\u202e'],
    ['\u200b', '\\u200b'],
    ['\u2066', '\\u2066'],
    ['\ufeff', '\\ufeff'],
    ['\u00ad', '\\xad'],
    ['\u061c', '\\u061c'],
    ['\u180e', '\\u180e'],
    ['\ufff9', '\\ufff9'],
    ['\ufffa', '\\ufffa'],
    ['\ufffb', '\\ufffb'],
    ['\u200c', '\\u200c'],
    ['\u200f', '\\u200f'],
    ['\u202a', '\\u202a'],
    ['\u202d', '\\u202d'],
    ['\u2060', '\\u2060'],
    ['\u2067', '\\u2067'],
    ['\u2069', '\\u2069'],
    ['\u206a', '\\u206a'],
    ['\u206f', '\\u206f'],
    ['\u0600', '\\u0600'],
    ['\u034f', '\\u034f'],
    ['\u3164', '\\u3164'],
    ['\ufe0f', '\\ufe0f'],
    ['\u{e0001}', '\\u{e0001}'],
    ['\u{e007f}', '\\u{e007f}'],
  ];
  for (const [ch, esc] of cases) {
    const dir = fixture(BASE);
    add(dir, `20261019000000_a${ch}b.sql`);
    const r = run(dir);
    assert.equal(r.code, 1, `${esc}: ${r.out}`);
    assert.ok(r.out.includes(`20261019000000_a${esc}b.sql: malformed name`), `${esc}: ${r.out}`);
    assert.ok(!r.out.includes(ch), `${esc} must not appear raw: ${JSON.stringify(r.out)}`);
  }
  // A path cannot hold U+0000 and APFS refuses the unassigned U+2065; the fixtures above cover a sample of each range; the escaper itself is swept over all of them.
  assert.equal(printable('a\u0000b'), 'a\\x00b');
  const ranges = [[0, 0x1f], [0x7f, 0x9f], [0xad, 0xad], [0x34f, 0x34f], [0x600, 0x605], [0x61c, 0x61c], [0x180e, 0x180e], [0x200b, 0x200f],
    [0x2028, 0x202e], [0x2060, 0x206f], [0x3164, 0x3164], [0xfe00, 0xfe0f], [0xfeff, 0xfeff], [0xfff9, 0xfffb], [0xe0001, 0xe0001], [0xe0020, 0xe007f]];
  for (const [lo, hi] of ranges) {
    for (let cp = lo; cp <= hi; cp++) {
      const out = printable(`a${String.fromCodePoint(cp)}b`);
      assert.match(out, /^a\\(x[0-9a-f]{2}|u[0-9a-f]{4}|u\{[0-9a-f]+\})b$/, `U+${cp.toString(16)} is not escaped: ${JSON.stringify(out)}`);
    }
  }
  assert.equal(printable('20261019000000_plain.sql'), '20261019000000_plain.sql');
});

test('README.md is exempt only by its exact case: readme.md and Readme.md are flagged', () => {
  const dir = fixture(BASE);
  addTracked(dir, 'readme.md');
  addTracked(dir, 'Readme.md');
  git(dir, 'commit', '-q', '-m', 'case variants');
  const r = runUncommitted(dir);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /supabase\/migrations\/readme\.md: malformed name/);
  assert.match(r.out, /supabase\/migrations\/Readme\.md: malformed name/);
});

test('--base peels to a commit: an annotated tag works, a tree or blob is unresolvable', () => {
  const dir = fixture(BASE);
  add(dir, '20261019000000_later.sql');
  git(dir, 'tag', '-a', '-m', 'release', 'v1', 'main');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'change');
  const tag = runUncommitted(dir, '--base', 'v1');
  assert.equal(tag.code, 0, tag.out);
  for (const rev of ['main^{tree}', 'main:supabase/migrations/README.md']) {
    const r = runUncommitted(dir, '--base', rev);
    assert.equal(r.code, 2, `${rev}: ${r.out}`);
    assert.match(r.out, /cannot resolve base/, rev);
  }
});

test('the verdict does not depend on the directory the gate is started from', () => {
  const dir = fixture(BASE);
  add(dir, '20261019000000_later.sql');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'change');
  for (const sub of ['supabase', 'supabase/migrations', 'supabase/migrations/tests']) {
    const r = spawnSync(process.execPath, [GATE, '--base', 'main'], { cwd: join(dir, sub), env: cleanEnv(), encoding: 'utf8' });
    const viaRoot = gate(dir, ['--base', 'main'], join(dir, sub));
    assert.equal(viaRoot.status, 0, `${sub} with --root: ${viaRoot.stdout}${viaRoot.stderr}`);
    assert.equal(r.status, 0, `${sub}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout, /PASS \(3 migrations, 1 added vs merge base/);
  }
  add(dir, '20260906000000_old.sql');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'old');
  const bad = spawnSync(process.execPath, [GATE, '--base', 'main'], { cwd: join(dir, 'supabase'), env: cleanEnv(), encoding: 'utf8' });
  assert.equal(bad.status, 1, `${bad.stdout}${bad.stderr}`);
  assert.match(bad.stderr, /20260906000000_old\.sql: added version/);
});

/** Criss-cross: base and HEAD have two merge bases, one holding `lowName` and one holding `highName`. */
function crissCross(lowFirst) {
  const dir = scratch();
  git(dir, 'init', '-q', '-b', 'root');
  mkdirSync(join(dir, 'supabase/migrations'), { recursive: true });
  writeFileSync(join(dir, 'supabase/migrations/20261001000000_first.sql'), 'select 1;\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'root');
  const [n1, n2] = lowFirst ? ['20261010000000_low.sql', '20261020000000_high.sql'] : ['20261020000000_high.sql', '20261010000000_low.sql'];
  for (const [branch, n] of [['left', n1], ['right', n2]]) {
    git(dir, 'switch', '-q', '-c', branch, 'root');
    writeFileSync(join(dir, 'supabase/migrations', n), 'select 1;\n');
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', n);
  }
  git(dir, 'switch', '-q', '-c', 'base', 'left');
  git(dir, 'merge', '-q', '--no-ff', '-m', 'base merges right', 'right');
  git(dir, 'switch', '-q', '-c', 'feature/x', 'right');
  git(dir, 'merge', '-q', '--no-ff', '-m', 'head merges left', 'left');
  return dir;
}

test('a criss-cross history uses the union of all merge bases, in either orientation', () => {
  for (const lowFirst of [true, false]) {
    const dir = crissCross(lowFirst);
    assert.equal(gitOut(dir, 'merge-base', '--all', 'base', 'HEAD').split('\n').length, 2, 'fixture must be criss-cross');
    add(dir, '20261021000000_new.sql');
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'change');
    const r = runUncommitted(dir, '--base', 'base');
    // mutant `merge-base` (single base): the base lacking low/high flags the other file as added.
    assert.equal(r.code, 0, `lowFirst=${lowFirst}: ${r.out}`);
    assert.match(r.out, /PASS \(4 migrations, 1 added vs merge base, base newest 20261020000000\)/);
  }
});


test('a criss-cross whose merge bases include one without migrations fails closed: each base proves its own listing', () => {
  const dir = scratch();
  git(dir, 'init', '-q', '-b', 'root');
  mkdirSync(join(dir, 'supabase/migrations'), { recursive: true });
  writeFileSync(join(dir, 'supabase/migrations/README.md'), 'r\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'root');
  for (const [branch, file, body] of [['left', 'supabase/migrations/README.md', 'left\n'], ['right', 'supabase/migrations/20261020000000_high.sql', 'select 1;\n']]) {
    git(dir, 'switch', '-q', '-c', branch, 'root');
    writeFileSync(join(dir, file), body);
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', branch);
  }
  git(dir, 'switch', '-q', '-c', 'base', 'left');
  git(dir, 'merge', '-q', '--no-ff', '-m', 'base merges right', 'right');
  git(dir, 'switch', '-q', '-c', 'feature/x', 'right');
  git(dir, 'merge', '-q', '--no-ff', '-m', 'head merges left', 'left');
  assert.equal(gitOut(dir, 'merge-base', '--all', 'base', 'HEAD').split('\n').length, 2, 'fixture must be criss-cross');
  const r = runUncommitted(dir, '--base', 'base');
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /merge-base listing has 0 migrations at [0-9a-f]{40}; refusing to pass/);
});

test('--root decides the repository: the process cwd and ambient GIT_* are ignored', () => {
  const target = fixture(BASE);
  add(target, '20260906000000_old.sql'); // violates in target only
  git(target, 'add', '-A');
  git(target, 'commit', '-q', '-m', 'old');
  const decoy = fixture(BASE);
  add(decoy, '20261019000000_later.sql'); // would pass if the decoy were read
  git(decoy, 'add', '-A');
  git(decoy, 'commit', '-q', '-m', 'later');
  const r = spawnSync(process.execPath, [GATE, '--root', target, '--base', 'main'], {
    cwd: decoy,
    env: { ...cleanEnv(), GIT_DIR: join(decoy, '.git'), GIT_WORK_TREE: decoy, GIT_INDEX_FILE: join(decoy, '.git', 'index') },
    encoding: 'utf8',
  });
  assert.equal(r.status, 1, `${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /20260906000000_old\.sql: added version/);
});

test('--root must be a repository top level: a plain sub-directory of a repository fails closed', () => {
  const dir = fixture(BASE);
  const sub = join(dir, 'supabase');
  const r = gate(sub, ['--base', 'main'], dir);
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /is not a repository top level/);
  const missing = gate(join(dir, 'no-such-dir'), ['--base', 'main'], dir);
  assert.equal(missing.status, 2, `${missing.stdout}${missing.stderr}`);
});

test('--root without a value, repeated, or dash-leading fails closed', () => {
  const dir = fixture(BASE);
  for (const [args, re] of [
    [['--root'], /--root needs a repository path/],
    [['--root', ''], /--root needs a repository path/],
    [['--root', dir, '--root', dir], /--root given more than once/],
    [['--base', '-x'], /--base value must not start with "-"/],
    [['--base', '--root', dir], /--base needs a revision/],
    [['--root', '--base', 'main'], /--root needs a repository path/],
    [[`--root=${dir}`], /the form is --root <path>, not --root=<value>/],
    [['--base=main'], /the form is --base <revision>, not --base=<value>/],
  ]) {
    const r = spawnSync(process.execPath, [GATE, ...args], { cwd: dir, env: cleanEnv(), encoding: 'utf8' });
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, re);
  }
});

test('user input echoed in an error is escaped: a newline or bidi mark cannot forge an output line', () => {
  const dir = fixture(BASE);
  const lines = (r) => `${r.stdout}${r.stderr}`.split('\n');
  const base = gate(dir, ['--base', 'dev\nVIOLATION forged']);
  assert.equal(base.status, 2, base.stderr);
  assert.ok(base.stderr.includes('cannot resolve base dev\\x0aVIOLATION forged'), base.stderr);
  assert.ok(!lines(base).some((l) => l.startsWith('VIOLATION forged')), base.stderr);
  const bidi = gate(dir, ['--base', 'dev\u202ex']);
  assert.ok(bidi.stderr.includes('cannot resolve base dev\\u202ex'), bidi.stderr);
  const unknown = spawnSync(process.execPath, [GATE, 'a\nVIOLATION forged', 'b\u202e'], { cwd: dir, env: cleanEnv(), encoding: 'utf8' });
  assert.equal(unknown.status, 2, unknown.stderr);
  assert.ok(unknown.stderr.includes('unknown argument a\\x0aVIOLATION forged b\\u202e'), unknown.stderr);
  assert.equal(unknown.stderr.trimEnd().split('\n').length, 1, `one error line: ${unknown.stderr}`);
});

/** Runs the gate without --root in `cwd`; GIT_CEILING_DIRECTORIES stops discovery above the scratch root. */
function gateHere(cwd, args, pathEnv) {
  const env = { ...cleanEnv(), GIT_CEILING_DIRECTORIES: ROOT };
  if (pathEnv !== undefined) env.PATH = pathEnv;
  return spawnSync(process.execPath, [GATE, ...args], { cwd, env, encoding: 'utf8' });
}

test('outside a git repository the error says so, instead of blaming the base', () => {
  const plain = scratch();
  for (const r of [gateHere(plain, []), gate(plain, [])]) {
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
    assert.doesNotMatch(r.stderr, /cannot resolve base/);
  }
  assert.match(gateHere(plain, []).stderr, /not inside a git repository: .*not a git repository/i);
});

test('a repository with no commits says so, instead of blaming the base', () => {
  const dir = scratch();
  git(dir, 'init', '-q', '-b', 'main');
  for (const r of [gate(dir, ['--base', 'main']), gateHere(dir, ['--base', 'main'])]) {
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /HEAD does not resolve to a commit \(a repository with no commits\?\)/);
    assert.doesNotMatch(r.stderr, /cannot resolve base/);
  }
});

test('unrelated histories are not reported as a shallow clone', () => {
  const dir = fixture(BASE);
  git(dir, 'switch', '-q', '--orphan', 'unrelated');
  writeFileSync(join(dir, 'x.txt'), 'x\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'unrelated root');
  const r = gate(dir, ['--base', 'main']);
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /no merge base between base and HEAD \(unrelated histories\)/);
  assert.doesNotMatch(r.stderr, /shallow/);
});

test('a shallow clone with no common ancestor in its history says so', () => {
  const origin = fixture(BASE);
  git(origin, 'switch', '-q', 'main');
  writeFileSync(join(origin, 'supabase/migrations/20261019000000_moved.sql'), 'select 1;\n');
  git(origin, 'add', '-A');
  git(origin, 'commit', '-q', '-m', 'main moves');
  git(origin, 'switch', '-q', 'feature/x');
  for (const k of [1, 2]) {
    writeFileSync(join(origin, 'supabase/migrations', `2026102${k}000000_f${k}.sql`), 'select 1;\n');
    git(origin, 'add', '-A');
    git(origin, 'commit', '-q', '-m', `f${k}`);
  }
  const holder = scratch();
  const clone = join(holder, 'clone');
  git(holder, 'clone', '-q', '--depth', '1', '--no-single-branch', pathToFileURL(origin).href, clone);
  git(clone, 'switch', '-q', 'feature/x');
  assert.equal(gitOut(clone, 'rev-parse', '--is-shallow-repository'), 'true', 'the fixture must be shallow');
  const r = gate(clone, ['--base', 'origin/main']);
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /no merge base between base and HEAD \(shallow clone: fetch the full history\)/);
});

test('a missing git binary is reported as that, with and without --root', () => {
  const dir = fixture(BASE);
  const empty = scratch(); // a PATH directory holding no git
  for (const r of [gate(dir, ['--base', 'main'], dir, GATE, empty), gateHere(dir, ['--base', 'main'], empty)]) {
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /git was not found on PATH/);
    assert.doesNotMatch(r.stderr, /--root|cannot resolve base/);
  }
});

test('a root that cannot be read is reported as permission denied, not as missing', () => {
  // Every cause is checked on any host: a superuser reads a chmod 000 directory, so the real one is only part of the proof.
  assert.match(rootOpenCause({ code: 'EACCES' }), /cannot be read \(permission denied\)/);
  assert.match(rootOpenCause({ code: 'EPERM' }), /cannot be read \(permission denied\)/);
  assert.match(rootOpenCause({ code: 'ENOENT' }), /does not exist or is not a directory/);
  assert.match(rootOpenCause({ code: 'ENOTDIR' }), /does not exist or is not a directory/);
  assert.equal(rootOpenCause({ code: 'EMFILE' }), 'cannot be opened (EMFILE)');
  assert.equal(rootOpenCause({}), 'cannot be opened (unknown error)');
  const dir = fixture(BASE);
  const locked = join(dir, 'locked');
  mkdirSync(locked);
  chmodSync(locked, 0o000);
  try {
    const r = gate(locked, ['--base', 'main'], dir);
    // Same assertions on every host: refused, and never reported as a missing path.
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /cannot be read \(permission denied\)|is not a usable repository work tree|is not a repository top level/);
    assert.doesNotMatch(r.stderr, /does not exist/);
  } finally {
    chmodSync(locked, 0o755);
  }
});

test('guard: the suite left the enclosing repository (HEAD, refs, status, loose objects) unchanged', () => {
  assertEnclosingUnchanged();
});

/** Fake `git` first on PATH: logs cwd, argv and GIT_* env of every call, then runs the real git. */
function gitShim(extra = '') {
  const dir = scratch();
  const real = execFileSync('which', ['git'], { cwd: dir, env: cleanEnv(), encoding: 'utf8' }).trim();
  const log = join(dir, 'calls.log');
  writeFileSync(
    join(dir, 'git'),
    `#!/bin/sh\n{ echo "CWD=$(pwd -P)"; echo "ARGV=$*"; env | grep '^GIT_' | sed 's/^/ENV /'; echo END; } >> '${log}'\n${extra}exec '${real}' "$@"\n`,
  );
  chmodSync(join(dir, 'git'), 0o755);
  const calls = () =>
    readFileSync(log, 'utf8').split('END\n').filter(Boolean).map((c) => ({
      cwd: /^CWD=(.*)$/m.exec(c)[1],
      argv: /^ARGV=(.*)$/m.exec(c)[1],
      env: [...c.matchAll(/^ENV (\w+)=/gm)].map((m) => m[1]),
    }));
  return { dir, calls, env: (base) => ({ ...base, PATH: `${dir}:${process.env.PATH}` }) };
}

test('--root: every git call is `git -C <root>` with cwd <root> and no GIT_* variable but the config pins', () => {
  const target = fixture(BASE);
  add(target, '20261019000000_later.sql');
  git(target, 'add', '-A');
  git(target, 'commit', '-q', '-m', 'later');
  const shim = gitShim();
  const hostile = {};
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_NAMESPACE', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CONFIG_COUNT']) {
    hostile[k] = join(scratch(), 'nowhere');
  }
  const outside = scratch();
  const r = spawnSync(process.execPath, [GATE, '--root', target, '--base', 'main'], { cwd: outside, env: shim.env({ ...cleanEnv(), ...hostile }), encoding: 'utf8' });
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  const calls = shim.calls();
  assert.ok(calls.length >= 5, `expected the gate to run git several times, saw ${calls.length}`);
  const real = realpathSync(target);
  for (const c of calls) {
    assert.equal(c.cwd, real, `git ran with cwd ${c.cwd}`); // kills a mutant that drops `cwd`
    assert.ok(c.argv.startsWith(`-C ${target} `), `git ran without -C <root>: ${c.argv}`); // kills one that drops `-C`
    assert.deepEqual(c.env.filter((k) => !['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM'].includes(k)), [], `GIT_* leaked into git: ${c.env}`);
  }
});

test('--root ignores every repository-locating variable, not only GIT_DIR, GIT_WORK_TREE and GIT_INDEX_FILE', () => {
  const target = fixture(BASE);
  add(target, '20260906000000_old.sql'); // violates in target only
  git(target, 'add', '-A');
  git(target, 'commit', '-q', '-m', 'old');
  const decoy = fixture(BASE);
  for (const [k, v] of [['GIT_COMMON_DIR', join(decoy, '.git')], ['GIT_OBJECT_DIRECTORY', join(decoy, '.git', 'objects')], ['GIT_NAMESPACE', 'other']]) {
    const r = spawnSync(process.execPath, [GATE, '--root', target, '--base', 'main'], { cwd: decoy, env: { ...cleanEnv(), [k]: v }, encoding: 'utf8' });
    assert.equal(r.status, 1, `${k}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /20260906000000_old\.sql: added version/, k);
  }
});

test('without --root the gate uses the ambient repository (GIT_DIR and cwd), as a git hook needs', () => {
  const target = fixture(BASE);
  add(target, '20260906000000_old.sql');
  git(target, 'add', '-A');
  git(target, 'commit', '-q', '-m', 'old');
  const r = spawnSync(process.execPath, [GATE, '--base', 'main'], { cwd: target, env: cleanEnv(), encoding: 'utf8' });
  assert.equal(r.status, 1, `cwd: ${r.stdout}${r.stderr}`);
  const viaEnv = spawnSync(process.execPath, [GATE, '--base', 'main'], {
    cwd: scratch(),
    env: { ...cleanEnv(), GIT_DIR: join(target, '.git'), GIT_WORK_TREE: target },
    encoding: 'utf8',
  });
  assert.equal(viaEnv.status, 1, `GIT_DIR: ${viaEnv.stdout}${viaEnv.stderr}`);
  assert.match(viaEnv.stderr, /20260906000000_old\.sql: added version/);
});

/** A passing fixture whose directory is `<scratch>/<name>`. */
function namedFixture(name) {
  const dir = fixture(BASE);
  const named = join(dirname(dir), name);
  renameSync(dir, named);
  add(named, '20261019000000_later.sql');
  git(named, 'add', '-A');
  git(named, 'commit', '-q', '-m', 'later');
  return named;
}

test('--root accepts a relative path, a trailing slash, a symlink, either flag order and a dash-leading directory', () => {
  const dir = namedFixture('-dash');
  const parent = dirname(dir);
  const link = join(parent, 'link');
  symlinkSync(dir, link);
  const spawnIn = (cwd, args) => spawnSync(process.execPath, [GATE, ...args], { cwd, env: cleanEnv(), encoding: 'utf8' });
  for (const [label, cwd, args] of [
    ['relative dash-leading', parent, ['--root', '-dash', '--base', 'main']],
    ['relative dot-slash', parent, ['--root', './-dash', '--base', 'main']],
    ['trailing slash', parent, ['--root', `${dir}/`, '--base', 'main']],
    ['symlink', parent, ['--root', link, '--base', 'main']],
    ['--base before --root', parent, ['--base', 'main', '--root', dir]],
    ['--root before --base', parent, ['--root', dir, '--base', 'main']],
  ]) {
    const r = spawnIn(cwd, args);
    assert.equal(r.status, 0, `${label}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout, /PASS \(3 migrations, 1 added/, label);
  }
});

test('--root whose name ends in a space is a valid top level (the git output is not trimmed)', () => {
  const dir = namedFixture('trail ');
  const r = gate(dir, ['--base', 'main'], dirname(dir));
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  assert.match(r.stdout, /PASS \(3 migrations/);
});

test('--root spelled in a different case matches where the filesystem ignores case, and fails closed where it does not', () => {
  const dir = namedFixture('Case');
  const swapped = join(dirname(dir), 'case');
  const r = gate(swapped, ['--base', 'main'], dirname(dir));
  // One assertion set for both kinds of filesystem: the expectation follows what the host does with the swapped spelling.
  const sameDirectory = existsSync(swapped);
  const expected = sameDirectory ? { status: 0, out: /PASS/, stream: r.stdout } : { status: 2, out: /does not exist/, stream: r.stderr };
  assert.equal(r.status, expected.status, `${r.stdout}${r.stderr}`);
  assert.match(expected.stream, expected.out);
});

test('--root failures name their cause: missing path, file, bare repository, sub-directory', () => {
  const dir = fixture(BASE);
  const bare = scratch();
  git(bare, 'init', '-q', '--bare');
  const file = join(dir, 'supabase/migrations/README.md');
  for (const [root, re] of [
    [join(dir, 'no-such-dir'), /does not exist or is not a directory/],
    [file, /does not exist or is not a directory/],
    [bare, /not a usable repository work tree: .*work tree/i],
    [join(dir, 'supabase'), /not a repository top level \(top level is "/],
  ]) {
    const r = gate(root, ['--base', 'main'], dir);
    assert.equal(r.status, 2, `${root}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, re, root);
    assert.ok(r.stderr.includes(JSON.stringify(root)), `the path is printed quoted: ${r.stderr}`);
  }
});

test('a migrations tree whose listing exceeds the 1 MB default buffer is read in full', () => {
  const dir = fixture(BASE);
  const m = join(dir, 'supabase/migrations');
  const pad = 'x'.repeat(120);
  const two = (n) => String(n).padStart(2, '0');
  for (let k = 0; k < 12000; k += 1) {
    const version = `20270101${two(Math.floor(k / 3600))}${two(Math.floor(k / 60) % 60)}${two(k % 60)}`; // a valid, unique timestamp
    writeFileSync(join(m, `${version}_${pad}.sql`), 's;\n');
  }
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'many');
  const r = runUncommitted(dir);
  assert.ok(r.out.length < 1024 * 1024, 'the output itself must stay small');
  assert.equal(r.code, 0, r.out.slice(0, 2000));
  assert.match(r.out, /PASS \(12002 migrations, 12000 added/);
});

test('an unexpected failure exits 2, never 1 (1 means a rule violation)', () => {
  const dir = fixture(BASE);
  add(dir, '20261019000000_later.sql');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'later');
  const shim = gitShim('case " $* " in *" ls-tree "*) echo boom >&2; exit 3;; esac\n');
  const r = spawnSync(process.execPath, [GATE, '--root', dir, '--base', 'main'], { cwd: dir, env: shim.env(cleanEnv()), encoding: 'utf8' });
  assert.equal(r.status, 2, `${r.stdout}${r.stderr}`);
  assert.match(r.stderr, /internal error, refusing to pass/);
});

// R-MO1 mutation proofs, retained. Each runs in a throwaway "enclosing repository" holding a copy of the gate and of this
// suite, with pending work in it so that a leaking `git add -A && git commit` has something to sweep up. The nested run
// is limited to `a correct addition passes` plus the guard (and an injected leak): the whole suite is not re-run in it.
//   1. the guard and `a correct addition passes` pass in it (the other tests are not re-run there);
//   2. the git helper without its explicit directory (how the junk commits of 2026-10-23 01:34 arose) fails the guard;
//   3. each way the enclosing repository can change -- an untracked file, a new ref, a new commit, a new loose
//      object -- fails the guard with its own message, so the reader `enclosingState()` and the comparison
//      cover HEAD, refs, status and objects separately;
//   4. a reader that cannot read the enclosing repository fails closed instead of comparing two error strings.
if (!process.env.BP_MIG_ORDER_NESTED) {
  const here = dirname(fileURLToPath(import.meta.url));
  const source = readFileSync(join(here, 'check-migration-order.test.mjs'), 'utf8');
  const PATTERN = 'a correct addition passes|guard:|injected leak';
  // NODE_TEST_CONTEXT marks a child of the outer runner; left set, the nested run would not print its own report.
  const nestedEnv = () => {
    const env = { ...cleanEnv(), BP_MIG_ORDER_NESTED: '1', GIT_CEILING_DIRECTORIES: ROOT };
    delete env.NODE_TEST_CONTEXT;
    return env;
  };
  /** A stand-in enclosing repository whose scripts/ holds the gate and the given variants of this suite. */
  const enclosing = (variants) => {
    const outer = scratch();
    git(outer, 'init', '-q', '-b', 'main');
    mkdirSync(join(outer, 'scripts'));
    copyFileSync(GATE, join(outer, 'scripts', 'check-migration-order.mjs'));
    writeFileSync(join(outer, 'scripts', 'check-migration-order.test.mjs'), source);
    for (const [file, text] of Object.entries(variants(outer))) writeFileSync(join(outer, 'scripts', file), text);
    git(outer, 'add', '-A');
    git(outer, 'commit', '-q', '-m', 'enclosing');
    writeFileSync(join(outer, 'pending.txt'), 'uncommitted\n'); // pending work in the enclosing repository
    return outer;
  };
  const runNested = (outer, file) =>
    spawnSync(process.execPath, ['--test', '--test-reporter=tap', `--test-name-pattern=${PATTERN}`, join(outer, 'scripts', file)], {
      cwd: outer,
      env: nestedEnv(),
      encoding: 'utf8',
    });
  const mutate = (text, from, to) => {
    assert.ok(text.includes(from), `the text the mutation targets must exist: ${from.slice(0, 60)}`);
    return text.replace(from, to);
  };

  test('mutation proof: the guard and `a correct addition passes` pass in a throwaway enclosing repository', () => {
    const outer = enclosing(() => ({}));
    const clean = runNested(outer, 'check-migration-order.test.mjs');
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    assert.match(clean.stdout, /^ok \d+ - a correct addition passes/m);
    assert.match(clean.stdout, /^ok \d+ - guard: the suite left the enclosing repository/m);
  });

  test('mutation proof: dropping the explicit directory from the git helper makes the guard fail', () => {
    const helper = "return execFileSync('git', ['-C', cwd, ...args], { cwd, env: cleanEnv(), ...extra });";
    const outer = enclosing(() => ({
      'check-migration-order.leak.test.mjs': mutate(source, helper, "return execFileSync('git', [...args], { env: cleanEnv(), ...extra });"),
    }));
    const leaky = runNested(outer, 'check-migration-order.leak.test.mjs');
    assert.notEqual(leaky.status, 0, 'a leaking helper must fail the suite');
    const out = leaky.stdout + leaky.stderr;
    assert.match(out, /^not ok \d+ - guard: the suite left the enclosing repository/m);
    // The fixtures' `git commit` landed in the enclosing repository: HEAD moved, and the guard names exactly that.
    assert.match(out, /HEAD moved: a fixture committed into the enclosing repo/, out);
  });

  test('mutation proof: each change to the enclosing repository fails the guard with its own message, and the after() hook alone catches a late one', () => {
    const guardTitle = "test('guard: the suite left the enclosing repository";
    const leaks = {
      'an untracked file': ["writeFileSync(join(here, 'leaked.txt'), 'x\\n');", /git status --porcelain changed/],
      'a new ref': ["gitIn(here, ['tag', 'leaked']);", /refs changed/],
      'a new commit': ["git(here, 'commit', '-q', '--allow-empty', '-m', 'leaked');", /HEAD moved/],
      'a changed config': ["gitIn(here, ['config', 'leaked.key', 'x']);", /\.git\/config changed/],
      'a new remote': ["gitIn(here, ['remote', 'add', 'leaked', 'https://example.invalid/x.git']);", /\.git\/config changed|remotes changed/],
      'an ignored file': ["mkdirSync(join(here, '..', '.git', 'info'), { recursive: true }); writeFileSync(join(here, '..', '.git', 'info', 'exclude'), 'ignored.log\\n'); writeFileSync(join(here, 'ignored.log'), 'x\\n');", /ignored files changed|\.git\/info\/exclude changed/],
      'a new loose object': ["gitIn(here, ['hash-object', '-w', '--stdin'], { input: 'leaked\\n' });", /loose objects were added/],
    };
    for (const [label, [code, message]] of Object.entries(leaks)) {
      const inner = enclosing((dir) => {
        const injected = `test('injected leak: ${label}', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  assert.ok(realpathSync(here).startsWith(realpathSync(${JSON.stringify(dir)})), 'the injected leak must run in the nested copy only');
  ${code}
});

`;
        return { 'check-migration-order.leak.test.mjs': mutate(source, guardTitle, injected + guardTitle) };
      });
      const r = runNested(inner, 'check-migration-order.leak.test.mjs');
      const out = r.stdout + r.stderr;
      assert.notEqual(r.status, 0, `${label}: the guard must fail\n${out}`);
      assert.match(out, /^ok \d+ - injected leak/m, `${label}: the injected leak itself must succeed\n${out}`);
      assert.match(out, /^not ok \d+ - guard: the suite left the enclosing repository/m, `${label}: ${out}`);
      assert.match(out, message, `${label}: ${out}`);
    }

    // The in-test guard runs before this leak, so only the after() hook can see it. With the hook the run fails; with the hook
    // deleted the same run is green, which proves line `after(assertEnclosingUnchanged);` is what catches it.
    const hookLine = 'after(assertEnclosingUnchanged);';
    const lateMarker = '/** Fake `git` first on PATH';
    const late = (text) => (dir) => {
      const injected = `test('injected leak: late commit', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  assert.ok(realpathSync(here).startsWith(realpathSync(${JSON.stringify(dir)})), 'the injected leak must run in the nested copy only');
  git(here, 'commit', '-q', '--allow-empty', '-m', 'late leak');
});

`;
      return { 'check-migration-order.late.test.mjs': mutate(text, lateMarker, injected + lateMarker) };
    };
    const withHook = runNested(enclosing(late(source)), 'check-migration-order.late.test.mjs');
    const hookOut = withHook.stdout + withHook.stderr;
    assert.match(hookOut, /^ok \d+ - guard: the suite left the enclosing repository/m, hookOut);
    assert.match(hookOut, /^ok \d+ - injected leak: late commit/m, hookOut);
    assert.notEqual(withHook.status, 0, `the after() hook must fail the run\n${hookOut}`);
    assert.match(hookOut, /HEAD moved: a fixture committed into the enclosing repo/, hookOut);
    const noHook = runNested(enclosing(late(mutate(source, hookLine, ''))), 'check-migration-order.late.test.mjs');
    const noHookOut = noHook.stdout + noHook.stderr;
    assert.match(noHookOut, /^ok \d+ - injected leak: late commit/m, noHookOut);
    assert.equal(noHook.status, 0, `without the hook the late leak goes unseen, so the hook is load-bearing\n${noHookOut}`);
  });

  test('mutation proof: a guard that cannot read the enclosing repository fails closed', () => {
    const readFrom = 'const here = dirname(fileURLToPath(import.meta.url));\n  const q = ';
    const blind = mutate(source, readFrom, `const here = ${JSON.stringify(scratch())};\n  const q = `);
    const outer = enclosing(() => ({ 'check-migration-order.blind.test.mjs': blind }));
    const r = runNested(outer, 'check-migration-order.blind.test.mjs');
    assert.notEqual(r.status, 0, 'a reader that fails must fail the suite');
    assert.match(r.stdout + r.stderr, /guard cannot read the enclosing repository/);
  });
}
