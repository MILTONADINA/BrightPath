#!/usr/bin/env node
/**
 * INV-DATA-005 — migration versions are unique, every migration name is
 * YYYYMMDDHHMMSS_snake.sql, malformed input fails closed, and the migrations a
 * branch adds sort after the newest migration at its merge base.
 *
 * Usage: node scripts/check-migration-order.mjs [--base <rev>]
 *   --base defaults to origin/dev, then dev. The gate reads git objects only (HEAD
 *   and the merge base), never the working tree, so an untracked file cannot count.
 *
 * Exit codes: 0 pass; 1 at least one violation; 2 cannot verify (fails closed).
 */
import { execFileSync } from 'node:child_process';

const DIR = 'supabase/migrations';
const NAME = /^(\d{14})_[a-z0-9_]+\.sql$/;
const MAX_BUFFER = 256 * 1024 * 1024;

// Repository selection comes from the current directory only: GIT_* variables (GIT_DIR, ...) are removed.
function git(args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  return execFileSync('git', args, { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: MAX_BUFFER })
    .replace(/\n$/, '');
}

function resolveBase(requested) {
  const candidates = requested === undefined ? ['origin/dev', 'dev'] : [requested];
  for (const rev of candidates) {
    try {
      return git(['rev-parse', '--verify', '--quiet', `${rev}^{commit}`]);
    } catch {
      // not resolvable; try the next candidate
    }
  }
  return null;
}

// Migration file names directly under DIR at a revision. Sub-directories (tests/) and README.md are not migrations.
// An unparseable ls-tree record throws, which fails the gate closed rather than dropping a file silently.
function migrationNames(rev) {
  const out = git(['ls-tree', '-z', '--full-tree', rev, `${DIR}/`]);
  return out
    .split('\0')
    .filter(Boolean)
    .map((rec) => {
      const m = /^(\d+) (\w+) [0-9a-f]+\t(.*)$/s.exec(rec);
      if (!m) throw new Error(`unparseable git ls-tree record at ${rev}`);
      return { type: m[2], path: m[3] };
    })
    .filter((e) => e.type !== 'tree')
    .map((e) => e.path.slice(DIR.length + 1))
    .filter((n) => n !== 'README.md');
}

function main(argv) {
  let requested;
  if (argv.length === 2 && argv[0] === '--base' && argv[1] && !argv[1].startsWith('-')) {
    requested = argv[1];
  } else if (argv.length !== 0) {
    console.error('usage: node scripts/check-migration-order.mjs [--base <rev>]');
    return 2;
  }
  const base = resolveBase(requested);
  if (base === null) {
    console.error(`check-migration-order: cannot resolve base ${requested ?? 'origin/dev or dev'}; refusing to pass`);
    return 2;
  }
  const headNames = migrationNames('HEAD');
  if (headNames.length === 0) {
    console.error(`check-migration-order: ${DIR} at HEAD has no migrations; refusing to pass`);
    return 2;
  }
  const mergeBase = git(['merge-base', base, 'HEAD']);
  const baseNames = migrationNames(mergeBase);
  const baseVersions = baseNames.map((n) => NAME.exec(n)?.[1]).filter(Boolean);
  if (baseVersions.length === 0) {
    console.error('check-migration-order: merge base has no parseable migration; refusing to pass');
    return 2;
  }
  const newest = [...baseVersions].sort().at(-1);
  const baseFileSet = new Set(baseNames);

  const violations = [];
  const byVersion = new Map();
  for (const name of headNames) {
    const m = NAME.exec(name);
    if (!m) {
      violations.push(`${name}: malformed name (expected YYYYMMDDHHMMSS_snake.sql)`);
      continue;
    }
    byVersion.set(m[1], [...(byVersion.get(m[1]) ?? []), name]);
  }
  for (const [version, names] of byVersion) {
    if (names.length < 2) continue;
    for (const n of names) {
      violations.push(`${n}: duplicate version ${version} (also ${names.filter((x) => x !== n).join(', ')})`);
    }
  }
  let added = 0;
  for (const name of headNames) {
    const m = NAME.exec(name);
    // Added means the file name is absent from the base. A replacement at a base version is added too.
    if (!m || baseFileSet.has(name)) continue; // malformed (reported above) or a file the base already has
    added += 1;
    if (m[1] <= newest) {
      violations.push(`${name}: added version ${m[1]} does not sort after the base's newest ${newest}`);
    }
  }

  for (const v of violations) console.error(`VIOLATION ${DIR}/${v}`);
  if (violations.length > 0) {
    console.error(`check-migration-order: FAIL (${violations.length} violation(s))`);
    return 1;
  }
  console.log(
    `check-migration-order: PASS (${headNames.length} migrations at HEAD, ${added} added vs merge base, base newest ${newest})`,
  );
  return 0;
}

function runMain(argv) {
  try {
    return main(argv);
  } catch (e) {
    console.error(`check-migration-order: internal error, refusing to pass: ${String(e.message ?? e).split('\n')[0]}`);
    return 2;
  }
}

process.exitCode = runMain(process.argv.slice(2));
