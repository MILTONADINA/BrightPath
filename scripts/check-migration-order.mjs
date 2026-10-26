#!/usr/bin/env node
/**
 * INV-DATA-002 — migration versions are unique and a PR's new migrations sort
 * after the newest migration at the merge base.
 *
 * Rules (all violations are printed with the file name; any violation exits 1):
 *   1. every file in supabase/migrations/ at HEAD (read with git ls-tree, never the working
 *      tree: an untracked or ignored file is not present) is named YYYYMMDDHHMMSS_snake.sql
 *      (only README.md and sub-directories such as tests/ are exempt; a
 *      X.SQL or x.sql.bak is flagged, not skipped), and is a regular file: a
 *      symlink is flagged on the working-tree side and counted as present on
 *      the base side, never silently ignored on one side only;
 *   2. every 14-digit version prefix is unique;
 *   3. every migration present at the merge base of --base and HEAD keeps its
 *      version (a suffix-only rename is allowed; deleting or re-versioning it
 *      is a violation, because environments already applied that version). A base
 *      file whose name is malformed has no parseable version, so it must keep its
 *      exact name;
 *   4. every migration file added relative to that merge base has a version
 *      greater than the newest version there. Equal is unreachable by rules 2
 *      and 3 (a duplicate or a kept-version rename), so only older is tested.
 *      A rename that keeps an existing version is not an addition. The gate
 *      compares versions only, not file content or the suffix. It never reads
 *      the wall clock, so its verdict is reproducible.
 *
 * File modes: 100644 and 100755 are both accepted as regular files (an
 * executable bit does not change what the migration runner applies); symlinks,
 * gitlinks and any other mode are violations.
 * A criss-cross history has several merge bases (git merge-base --all); the
 * base side is then their union, so a file present at any of them counts as base.
 * Git is queried with --full-tree, so the verdict does not depend on the
 * directory the gate is started from.
 *
 * Usage:
 *   node scripts/check-migration-order.mjs [--base <rev>] [--root <repo>]
 * --root names the repository to check. Every git call then runs as
 * `git -C <repo>` with cwd <repo> and without any GIT_* variable (GIT_DIR,
 * GIT_COMMON_DIR, GIT_OBJECT_DIRECTORY, GIT_INDEX_FILE, ...; only GIT_CONFIG_GLOBAL and
 * GIT_CONFIG_NOSYSTEM are kept), so the gate can never read or touch another repository
 * (fixture tests rely on this). <repo> must be a repository top level: a
 * plain directory inside another repository fails closed (exit 2) instead of
 * resolving to the enclosing one. Without --root the gate checks the
 * repository that contains the current directory.
 * Any other argument is rejected (exit 2), as is a repeated --base or --root,
 * or a --base value starting with "-" (a --root value is resolved to an absolute path first, so a
 * leading dash is harmless there). A missing path, a path that git cannot open and a path that is not a
 * top level each print their own cause. Any unexpected failure also exits 2, never 1. Control characters in file names are
 * escaped in the violation output: C0/C1 controls, DEL, U+2028/2029 and the
 * bidirectional and zero-width format characters (e.g. U+202E).
 * --base defaults to origin/dev, falling back to dev. An unresolvable base or
 * an empty migrations directory fails closed (exit 2), never passes. So does a
 * merge-base listing that has migration files but none with a parseable name.
 */
import { execFileSync } from 'node:child_process';
import { opendirSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIR = 'supabase/migrations';
const NAME = /^(\d{14})_[a-z0-9_]+\.sql$/;

// A listing of tens of thousands of migrations exceeds execFileSync's 1 MB default.
const MAX_BUFFER = 1024 * 1024 * 1024;

// With a root, nothing is inherited from the process: not its cwd, and no GIT_* variable that locates or
// reconfigures a repository (GIT_DIR, GIT_COMMON_DIR, GIT_OBJECT_DIRECTORY, GIT_CONFIG_COUNT, ...). Only the
// two variables that pin which user/system config files are read survive.
const KEEP_GIT_ENV = new Set(['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM']);

function makeGit(root) {
  // Only the one trailing newline git adds is removed: a path may legitimately end in a space.
  const chomp = (out) => out.replace(/\n$/, '');
  return (args) => {
    const opts = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: MAX_BUFFER };
    if (root === undefined) return chomp(execFileSync('git', args, opts));
    const env = {};
    for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('GIT_') || KEEP_GIT_ENV.has(k)) env[k] = v;
    return chomp(execFileSync('git', ['-C', root, ...args], { ...opts, cwd: root, env }));
  };
}

// Control and bidi/format characters in a file name are escaped so a name cannot forge or reorder an output line.
const printable = (s) =>
  s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, (c) => {
    const h = c.charCodeAt(0).toString(16);
    return c.charCodeAt(0) < 0x100 ? `\\x${h.padStart(2, '0')}` : `\\u${h.padStart(4, '0')}`;
  });

function resolveBase(git, requested) {
  const candidates = requested ? [requested] : ['origin/dev', 'dev'];
  for (const rev of candidates) {
    try {
      return git(['rev-parse', '--verify', `${rev}^{commit}`]);
    } catch {
      // try next candidate
    }
  }
  return null;
}

// Only README.md is exempt by name; directories (tests/) are dropped by the callers.
function migrationFiles(names) {
  return names.filter((n) => n !== 'README.md');
}

export function checkMigrationOrder({ current, baseNames, nonRegular = [] }) {
  const violations = [];
  for (const name of nonRegular) violations.push(`${name}: not a regular file (symlink or special entry)`);
  const byVersion = new Map();
  for (const name of current) {
    const m = NAME.exec(name);
    if (!m) {
      violations.push(`${name}: malformed name (expected YYYYMMDDHHMMSS_snake.sql)`);
      continue;
    }
    byVersion.set(m[1], [...(byVersion.get(m[1]) ?? []), name]);
  }
  for (const [version, names] of byVersion) {
    if (names.length > 1) {
      for (const n of names) {
        violations.push(`${n}: duplicate version ${version} (also ${names.filter((x) => x !== n).join(', ')})`);
      }
    }
  }
  const baseByVersion = new Map();
  const currentSet = new Set(current);
  for (const n of baseNames) {
    const v = NAME.exec(n)?.[1];
    if (v) baseByVersion.set(v, [...(baseByVersion.get(v) ?? []), n]);
    else if (!currentSet.has(n)) violations.push(`${n}: base migration with a malformed name was deleted or renamed`);
  }
  const newest = [...baseByVersion.keys()].sort().at(-1) ?? null;
  const currentVersions = new Set(byVersion.keys());
  for (const [version, names] of baseByVersion) {
    if (!currentVersions.has(version)) {
      violations.push(
        `${names.join(', ')}: base migration version ${version} was deleted or re-versioned`,
      );
    }
  }
  let added = 0;
  for (const name of current) {
    const m = NAME.exec(name);
    if (!m) continue;
    if (baseByVersion.has(m[1])) continue; // same version as a base migration: kept or renamed, not added
    added += 1;
    if (newest !== null && m[1] < newest) {
      violations.push(
        `${name}: added version ${m[1]} does not sort after the base's newest ${newest}`,
      );
    }
  }
  return { violations, newest, added };
}

function main(argv) {
  // Only `--base <rev>` and `--root <repo>` are accepted: a typo such as `--bsae x` must not silently select the default base.
  const FLAGS = ['--base', '--root'];
  const unknown = argv.filter((a, k) => !(FLAGS.includes(a) || (k > 0 && FLAGS.includes(argv[k - 1]))));
  if (unknown.length > 0) {
    const eq = unknown.find((a) => FLAGS.some((f) => a.startsWith(`${f}=`)));
    const hint = eq === undefined ? '' : ` (the form is ${eq.slice(0, eq.indexOf('='))} <value>, not ${eq.slice(0, eq.indexOf('='))}=<value>)`;
    console.error(`check-migration-order: unknown argument ${unknown.join(' ')}${hint}`);
    return 2;
  }
  const value = {};
  for (const [flag, what] of [['--base', 'a revision'], ['--root', 'a repository path']]) {
    if (argv.filter((a) => a === flag).length > 1) {
      console.error(`check-migration-order: ${flag} given more than once`);
      return 2;
    }
    const i = argv.indexOf(flag);
    value[flag] = i >= 0 ? argv[i + 1] : undefined;
    if (i >= 0 && (!value[flag] || FLAGS.includes(value[flag]))) {
      console.error(`check-migration-order: ${flag} needs ${what}`);
      return 2;
    }
    // A --root is resolved to an absolute path and passed as `git -C <abs>`, so a leading dash is harmless there.
    if (flag === '--base' && value[flag]?.startsWith('-')) {
      console.error(`check-migration-order: ${flag} value must not start with "-"`);
      return 2;
    }
  }
  const requested = value['--base'];
  const root = value['--root'] === undefined ? undefined : resolve(value['--root']);
  const git = makeGit(root);
  if (root !== undefined) {
    // A directory that is not itself a repository top level would resolve to an enclosing repository.
    const shown = printable(JSON.stringify(root));
    try {
      opendirSync(root).closeSync();
    } catch {
      console.error(`check-migration-order: --root ${shown} does not exist or is not a directory`);
      return 2;
    }
    let top;
    try {
      top = git(['rev-parse', '--show-toplevel']);
    } catch (e) {
      const why = String(e.stderr ?? e.message).trim().split('\n')[0];
      console.error(`check-migration-order: --root ${shown} is not a usable repository work tree: ${printable(why)}`);
      return 2;
    }
    // .native resolves the on-disk case, so a root spelled in another case still matches on a case-insensitive filesystem.
    if (realpathSync.native(top) !== realpathSync.native(root)) {
      console.error(`check-migration-order: --root ${shown} is not a repository top level (top level is ${printable(JSON.stringify(top))})`);
      return 2;
    }
  }
  const base = resolveBase(git, requested);
  if (!base) {
    console.error(`check-migration-order: cannot resolve base ${requested ?? 'origin/dev or dev'}`);
    return 2;
  }
  let mergeBases;
  try {
    mergeBases = git(['merge-base', '--all', base, 'HEAD']).split('\n').filter(Boolean);
    if (mergeBases.length === 0) throw new Error('none');
  } catch {
    console.error('check-migration-order: no merge base between base and HEAD (shallow clone?)');
    return 2;
  }
  // Both sides come from git objects (HEAD and the merge base), never the working tree, so an
  // untracked or ignored file cannot count as present. -z prints raw, unquoted names, so a file
  // with a non-ASCII or otherwise malformed name is still seen: rule 3 requires a base file to
  // survive by exact name (it cannot be tracked by version).
  const listTree = (rev) =>
    git(['ls-tree', '-z', '--full-tree', rev, `${DIR}/`])
      .split('\0')
      .map((l) => /^(\d+) (\w+) [0-9a-f]+\t(.*)$/s.exec(l))
      .filter((m) => m && m[2] !== 'tree')
      .map((m) => ({ mode: m[1], name: m[3].slice(DIR.length + 1) }));
  try {
    git(['cat-file', '-e', `HEAD:${DIR}`]);
  } catch {
    console.error(`check-migration-order: ${DIR} missing`);
    return 2;
  }
  const entries = listTree('HEAD');
  const current = migrationFiles(entries.map((e) => e.name));
  // README.md is exempt only as a regular file: a symlinked README.md is flagged like any other.
  const nonRegular = entries.filter((e) => e.mode !== '100644' && e.mode !== '100755').map((e) => e.name);
  if (current.length === 0) {
    console.error('check-migration-order: scanned 0 migrations; refusing to pass');
    return 2;
  }
  // Each merge base proves its own non-empty listing before it joins the union (INV-VERIFY-002): one healthy
  // base must not conceal an empty sibling.
  const baseSet = new Set();
  for (const mb of mergeBases) {
    const names = migrationFiles(listTree(mb).map((e) => e.name));
    if (names.length === 0) {
      console.error(`check-migration-order: merge-base listing has 0 migrations at ${mb}; refusing to pass`);
      return 2;
    }
    for (const n of names) baseSet.add(n);
  }
  const baseNames = [...baseSet];
  if (baseNames.length === 0) {
    console.error('check-migration-order: merge-base listing has 0 migrations; refusing to pass');
    return 2;
  }
  if (!baseNames.some((n) => NAME.test(n))) {
    console.error('check-migration-order: merge-base listing has migration files but none parse; refusing to pass');
    return 2;
  }
  const { violations, newest, added } = checkMigrationOrder({ current, baseNames, nonRegular });
  for (const v of violations) console.error(`VIOLATION ${printable(join(DIR, v))}`);
  if (violations.length > 0) {
    console.error(`check-migration-order: FAIL (${violations.length} violation(s))`);
    return 1;
  }
  console.log(
    `check-migration-order: PASS (${current.length} migrations, ${added} added vs merge base, base newest ${newest})`,
  );
  return 0;
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false; // argv[1] is not a real path (e.g. `node -e`): imported, not run
  }
}

// Any unexpected failure (e.g. git output too large) fails closed with 2; exit 1 is reserved for rule violations.
function runMain(argv) {
  try {
    return main(argv);
  } catch (e) {
    console.error(`check-migration-order: internal error, refusing to pass: ${printable(String(e.message ?? e).split('\n')[0])}`);
    return 2;
  }
}

if (isMain()) {
  process.exit(runMain(process.argv.slice(2)));
}
