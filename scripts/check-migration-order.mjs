#!/usr/bin/env node
/**
 * INV-DATA-002 — migration versions are unique and a PR's new migrations sort
 * after the newest migration at the merge base.
 *
 * Rules (all violations are printed with the file name; any violation exits 1):
 *   1. every supabase/migrations/*.sql name is YYYYMMDDHHMMSS_snake.sql
 *      (README.md and tests/ are ignored);
 *   2. every 14-digit version prefix is unique;
 *   3. every migration file added relative to the merge base of --base and HEAD
 *      has a version strictly greater than the newest version at that merge
 *      base. A rename that keeps an existing version (suffix-only) is not an
 *      addition.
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

function migrationFiles(names) {
  return names.filter((n) => n.endsWith('.sql'));
}

export function checkMigrationOrder({ current, baseNames }) {
  const violations = [];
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
  const baseVersions = baseNames.map((n) => NAME.exec(n)?.[1]).filter(Boolean);
  const newest = baseVersions.sort().at(-1) ?? null;
  const baseSet = new Set(baseNames);
  const currentSet = new Set(current);
  for (const name of current) {
    const m = NAME.exec(name);
    if (!m || baseSet.has(name)) continue;
    const keptVersion = baseNames.some((b) => b.startsWith(`${m[1]}_`) && !currentSet.has(b));
    if (keptVersion) continue; // suffix-only rename of an existing migration
    // A version equal to the base newest is unreachable here: the base file still
    // present trips the duplicate rule, and one removed is the keptVersion rename.
    if (newest !== null && m[1] < newest) {
      violations.push(
        `${name}: added version ${m[1]} does not sort after the base's newest ${newest}`,
      );
    }
  }
  return { violations, newest };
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
  const current = migrationFiles(readdirSync(DIR, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name));
  const baseNames = migrationFiles(
    git(['ls-tree', '--name-only', mergeBase, `${DIR}/`])
      .split('\n')
      .filter(Boolean)
      .map((p) => p.slice(DIR.length + 1)),
  );
  if (current.length === 0) {
    console.error('check-migration-order: scanned 0 migrations; refusing to pass');
    return 2;
  }
  const { violations, newest } = checkMigrationOrder({ current, baseNames });
  for (const v of violations) console.error(`VIOLATION ${join(DIR, v)}`);
  if (violations.length > 0) {
    console.error(`check-migration-order: FAIL (${violations.length} violation(s))`);
    return 1;
  }
  const added = current.filter((n) => !baseNames.includes(n)).length;
  console.log(
    `check-migration-order: PASS (${current.length} migrations, ${added} added vs merge base, base newest ${newest})`,
  );
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  process.exit(main(process.argv.slice(2)));
}
