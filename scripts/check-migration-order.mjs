#!/usr/bin/env node
/**
 * INV-DATA-002 — migration versions are unique and a PR's new migrations sort
 * after the newest migration at the merge base.
 *
 * Rules (all violations are printed with the file name; any violation exits 1):
 *   1. every file in supabase/migrations/ is named YYYYMMDDHHMMSS_snake.sql
 *      (only README.md and sub-directories such as tests/ are exempt; a
 *      X.SQL or x.sql.bak is flagged, not skipped), and is a regular file: a
 *      symlink is flagged on the working-tree side and counted as present on
 *      the base side, never silently ignored on one side only;
 *   2. every 14-digit version prefix is unique;
 *   3. every migration present at the merge base of --base and HEAD keeps its
 *      version (a suffix-only rename is allowed; deleting or re-versioning it
 *      is a violation, because environments already applied that version);
 *   4. every migration file added relative to that merge base has a version
 *      greater than the newest version there. Equal is unreachable by rules 2
 *      and 3 (a duplicate or a kept-version rename), so only older is tested.
 *      A rename that keeps an existing version is not an addition. The gate
 *      compares versions only, not file content or the suffix. An added
 *      version must also be a real UTC timestamp no later than one day from
 *      now: a version such as 99999999999999 would become the newest and block
 *      every later migration.
 *
 * Usage:
 *   node scripts/check-migration-order.mjs [--base <rev>]
 * --base defaults to origin/dev, falling back to dev. An unresolvable base or
 * an empty migrations directory fails closed (exit 2), never passes.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIR = 'supabase/migrations';
const NAME = /^(\d{14})_[a-z0-9]+(?:_[a-z0-9]+)*\.sql$/;

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** True when the 14-digit version is a real UTC timestamp not later than now + 1 day. */
function plausibleVersion(version, now) {
  const [y, mo, d, h, mi, s] = [0, 4, 6, 8, 10, 12].map((o, i) => Number(version.slice(o, o + (i === 0 ? 4 : 2))));
  const t = Date.UTC(y, mo - 1, d, h, mi, s);
  const back = new Date(t);
  const real =
    back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d &&
    back.getUTCHours() === h && back.getUTCMinutes() === mi && back.getUTCSeconds() === s;
  return real && t <= now + DAY_MS;
}

function resolveBase(requested) {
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

export function checkMigrationOrder({ current, baseNames, nonRegular = [], now = Date.now() }) {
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
  for (const n of baseNames) {
    const v = NAME.exec(n)?.[1];
    if (v) baseByVersion.set(v, [...(baseByVersion.get(v) ?? []), n]);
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
    if (!plausibleVersion(m[1], now)) {
      violations.push(`${name}: added version ${m[1]} is not a real timestamp within one day of now`);
      continue;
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
  const i = argv.indexOf('--base');
  const requested = i >= 0 ? argv[i + 1] : undefined;
  if (i >= 0 && !requested) {
    console.error('check-migration-order: --base needs a revision');
    return 2;
  }
  const base = resolveBase(requested);
  if (!base) {
    console.error(`check-migration-order: cannot resolve base ${requested ?? 'origin/dev or dev'}`);
    return 2;
  }
  let mergeBase;
  try {
    mergeBase = git(['merge-base', base, 'HEAD']);
  } catch {
    console.error('check-migration-order: no merge base between base and HEAD (shallow clone?)');
    return 2;
  }
  if (!existsSync(DIR)) {
    console.error(`check-migration-order: ${DIR} missing`);
    return 2;
  }
  const entries = readdirSync(DIR, { withFileTypes: true }).filter((e) => !e.isDirectory());
  const current = migrationFiles(entries.map((e) => e.name));
  const nonRegular = migrationFiles(entries.filter((e) => !e.isFile()).map((e) => e.name));
  // git quotes only names with non-ASCII or control bytes in plain ls-tree output. Such a name
  // fails NAME whether quoted or not, and the Supabase CLI never applies a malformed name, so
  // rule 3 (which tracks applied versions) has nothing to lose by not seeing it.
  const baseNames = migrationFiles(
    git(['ls-tree', mergeBase, `${DIR}/`])
      .split('\n')
      .filter((l) => /^\d+ blob /.test(l))
      .map((l) => l.slice(l.indexOf('\t') + 1).slice(DIR.length + 1)),
  );
  if (current.length === 0) {
    console.error('check-migration-order: scanned 0 migrations; refusing to pass');
    return 2;
  }
  const { violations, newest, added } = checkMigrationOrder({ current, baseNames, nonRegular });
  for (const v of violations) console.error(`VIOLATION ${join(DIR, v)}`);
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

if (isMain()) {
  process.exit(main(process.argv.slice(2)));
}
