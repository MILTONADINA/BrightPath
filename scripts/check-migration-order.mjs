#!/usr/bin/env node
/**
 * INV-DATA-005 — migration versions are unique, every migration name is
 * YYYYMMDDHHMMSS_snake.sql, malformed input fails closed, and the migrations a
 * branch adds sort after the newest migration at its merge base.
 *
 * Usage: node scripts/check-migration-order.mjs [--base <rev>] | --selftest
 *   --selftest (INV-VERIFY-001) builds throwaway git repositories (a clean one and
 *   hostile ones) and fails unless each verdict is the one it must be.
 *   --base defaults to origin/dev, then dev. The gate reads git objects only (HEAD
 *   and the merge base), never the working tree, so an untracked file cannot count.
 *
 * Exit codes: 0 pass; 1 at least one violation; 2 cannot verify (fails closed).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

function selftest() {
  const script = fileURLToPath(import.meta.url);
  const clean = (name, files) => ({ name, files });
  const base = ['20260101000000_a.sql', '20260201000000_b.sql'];
  const cases = [
    { ...clean('a newer added migration passes', [...base, '20260301000000_c.sql']), want: 0 },
    { ...clean('an added version older than the base newest fails', [...base, '20260115000000_old.sql']), want: 1 },
    { ...clean('a duplicate version fails', [...base, '20260301000000_c.sql', '20260301000000_d.sql']), want: 1 },
    { ...clean('a malformed name fails', [...base, 'BadName.sql']), want: 1 },
    { ...clean('no migrations at HEAD cannot pass', []), want: 2 },
  ];
  const failures = [];
  const run = (cwd, args) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
  const git = (cwd, args) =>
    execFileSync('git', ['-c', 'user.name=selftest', '-c', 'user.email=selftest@example.invalid', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))),
    }).trim();
  const writeAll = (dir, names) => {
    mkdirSync(path.join(dir, DIR), { recursive: true });
    for (const n of names) writeFileSync(path.join(dir, DIR, n), '-- m\n');
  };
  for (const c of cases) {
    const dir = mkdtempSync(path.join(tmpdir(), 'migration-order-selftest-'));
    try {
      git(dir, ['init', '-q']);
      writeAll(dir, base);
      git(dir, ['add', '-A']);
      git(dir, ['commit', '-q', '-m', 'base']);
      const baseSha = git(dir, ['rev-parse', 'HEAD']);
      if (c.files.length === 0) {
        git(dir, ['rm', '-q', '-r', DIR]);
      } else {
        writeAll(dir, c.files);
      }
      git(dir, ['add', '-A']);
      git(dir, ['commit', '-q', '--allow-empty', '-m', 'head']);
      const r = run(dir, ['--base', baseSha]);
      if (r.status !== c.want) failures.push(`${c.name} (exit ${r.status}, expected ${c.want})`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  const lost = mkdtempSync(path.join(tmpdir(), 'migration-order-selftest-'));
  try {
    git(lost, ['init', '-q']);
    writeAll(lost, base);
    git(lost, ['add', '-A']);
    git(lost, ['commit', '-q', '-m', 'base']);
    const r = run(lost, ['--base', 'no-such-rev']);
    if (r.status !== 2) failures.push(`an unresolvable base cannot pass (exit ${r.status}, expected 2)`);
  } finally {
    rmSync(lost, { recursive: true, force: true });
  }
  if (failures.length > 0) {
    for (const f of failures) console.error(`check-migration-order: SELFTEST FAIL ${f}`);
    return 1;
  }
  console.log(`check-migration-order: SELFTEST PASS ${cases.length + 1} hostile and clean repositories classified`);
  return 0;
}

process.exitCode = process.argv[2] === '--selftest' && process.argv.length === 3 ? selftest() : runMain(process.argv.slice(2));
