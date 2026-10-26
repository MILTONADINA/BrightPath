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
 *      the wall clock, so its verdict is reproducible;
 *   5. every added migration's version is a possible timestamp: year 2000-2099,
 *      month 01-12, a day that exists in that month (leap years included), hour
 *      00-23, minute and second 00-59. The bound is a fixed table, not the clock.
 *      Without it `99999999999999_x.sql` would pass and every later migration
 *      would then fail rule 4. A migration already at the merge base keeps its
 *      version unchecked (a few legacy ones, e.g. 20260504240000, are not valid timestamps).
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
 * escaped in the violation output: C0/C1 controls, DEL, U+2028/2029 and every
 * Unicode format (Cf) or invisible filler character (e.g. U+202E, U+206A, U+0600, U+034F, U+3164, U+FE0F, U+E0001).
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

// Fixed calendar table (no clock): YYYYMMDDHHMMSS must be a timestamp that can exist.
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function validTimestamp(v) {
  const [y, mo, d, h, mi, s] = [v.slice(0, 4), v.slice(4, 6), v.slice(6, 8), v.slice(8, 10), v.slice(10, 12), v.slice(12, 14)].map(Number);
  if (y < 2000 || y > 2099 || mo < 1 || mo > 12) return false;
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return d >= 1 && d <= DAYS[mo - 1] + (mo === 2 && leap ? 1 : 0) && h <= 23 && mi <= 59 && s <= 59;
}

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

// Control, format and invisible-filler characters in a file name are escaped so a name cannot forge or reorder an
// output line: every C0/C1 control (Cc), every format character (Cf: soft hyphen, Arabic number signs U+0600-0605,
// U+061C, zero-width and bidi marks, U+2060-2064 and U+2066-206F, U+FEFF, U+FFF9-FFFB, the astral tag characters),
// the line and paragraph separators, the unassigned U+2065, and the blank fillers U+034F, U+115F/1160, U+17B4/17B5,
// U+180B-180F, U+3164, U+FE00-FE0F, U+FFA0 and the variation selectors supplement.
export const printable = (s) =>
  s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u2065\u3164\ufe00-\ufe0f\uffa0\u{e0100}-\u{e01ef}]/gu, (c) => {
    const cp = c.codePointAt(0);
    const h = cp.toString(16);
    return cp < 0x100 ? `\\x${h.padStart(2, '0')}` : cp < 0x10000 ? `\\u${h.padStart(4, '0')}` : `\\u{${h}}`;
  });

// Why a --root directory could not be opened; exported so each cause is testable on any host (a superuser reads every directory).
export function rootOpenCause(e) {
  if (e.code === 'EACCES' || e.code === 'EPERM') return 'cannot be read (permission denied)';
  if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return 'does not exist or is not a directory';
  return `cannot be opened (${e.code ?? 'unknown error'})`;
}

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
    if (!validTimestamp(m[1])) {
      violations.push(`${name}: added version ${m[1]} is not a valid YYYYMMDDHHMMSS timestamp`);
    }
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
    const form = (f) => (f === '--root' ? '--root <path>' : '--base <revision>');
    const hint = eq === undefined ? '' : ` (the form is ${form(eq.slice(0, eq.indexOf('=')))}, not ${eq.slice(0, eq.indexOf('='))}=<value>)`;
    console.error(`check-migration-order: unknown argument ${printable(unknown.join(' '))}${hint}`);
    return 2;
  }
  const value = {};
  for (const [flag, what] of [['--base', 'a revision'], ['--root', 'a repository path']]) {
    // Every occurrence needs its own value, so `--base --base` is a missing value, not a repeat.
    for (let k = argv.indexOf(flag); k >= 0; k = argv.indexOf(flag, k + 1)) {
      if (!argv[k + 1] || FLAGS.includes(argv[k + 1])) {
        console.error(`check-migration-order: ${flag} needs ${what}`);
        return 2;
      }
    }
    if (argv.filter((a) => a === flag).length > 1) {
      console.error(`check-migration-order: ${flag} given more than once`);
      return 2;
    }
    const i = argv.indexOf(flag);
    value[flag] = i >= 0 ? argv[i + 1] : undefined;
    // A --root is resolved to an absolute path and passed as `git -C <abs>`, so a leading dash is harmless there.
    if (flag === '--base' && value[flag]?.startsWith('-')) {
      console.error(`check-migration-order: ${flag} value must not start with "-"`);
      return 2;
    }
  }
  const requested = value['--base'];
  const root = value['--root'] === undefined ? undefined : resolve(value['--root']);
  const git = makeGit(root);
  // A missing git binary is reported as that, not as a bad --root or an unresolvable base. With a --root this runs
  // after the directory is known to be openable, so a spawn ENOENT can only mean that git itself is missing.
  const probeGit = () => {
    try {
      git(['--version']);
      return null;
    } catch (e) {
      return e.code === 'ENOENT' ? 'git was not found on PATH' : `git cannot run: ${String(e.stderr ?? e.message).trim().split('\n')[0]}`;
    }
  };
  const noGit = () => {
    const why = probeGit();
    if (why === null) return false;
    console.error(`check-migration-order: ${printable(why)}`);
    return true;
  };
  if (root !== undefined) {
    // A directory that is not itself a repository top level would resolve to an enclosing repository.
    const shown = printable(JSON.stringify(root));
    try {
      opendirSync(root).closeSync();
    } catch (e) {
      console.error(`check-migration-order: --root ${shown} ${rootOpenCause(e)}`);
      return 2;
    }
    if (noGit()) return 2;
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
  if (root === undefined && noGit()) return 2;
  // Name the real cause before the base lookup does: outside a repository, or in one without a commit, no base can resolve.
  try {
    git(['rev-parse', '--verify', 'HEAD^{commit}']);
  } catch (e) {
    const why = printable(String(e.stderr ?? e.message).trim().split('\n')[0]);
    try {
      git(['rev-parse', '--git-dir']);
    } catch {
      console.error(`check-migration-order: not inside a git repository: ${why}`);
      return 2;
    }
    console.error(`check-migration-order: HEAD does not resolve to a commit (a repository with no commits?): ${why}`);
    return 2;
  }
  const base = resolveBase(git, requested);
  if (!base) {
    console.error(`check-migration-order: cannot resolve base ${printable(requested ?? 'origin/dev or dev')}`);
    return 2;
  }
  let mergeBases;
  try {
    mergeBases = git(['merge-base', '--all', base, 'HEAD']).split('\n').filter(Boolean);
    if (mergeBases.length === 0) throw new Error('none');
  } catch {
    let shallow = false;
    try {
      shallow = git(['rev-parse', '--is-shallow-repository']) === 'true';
    } catch {
      // an unreadable answer is reported as the unrelated-history case below
    }
    console.error(
      shallow
        ? 'check-migration-order: no merge base between base and HEAD (shallow clone: fetch the full history)'
        : 'check-migration-order: no merge base between base and HEAD (unrelated histories)',
    );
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
