#!/usr/bin/env node
/**
 * Vendor the APPLIED post-baseline Supabase migrations into backend/.
 *
 * Why this exists: the cascade drift test
 * (backend/src/academic/live-cascade-children.helper.spec.ts) re-derives the
 * live cascade set from raw DDL instead of trusting a hand-written map. Its
 * canonical source is supabase/migrations/, which sits OUTSIDE the backend-only
 * mount used by the canonical Docker verification. Inside that container the
 * directory simply does not exist, so the spec silently fell back to the
 * January-2026 baseline alone and never saw a single post-baseline cascade.
 * A drift test that cannot see 148 of the 149 applied migrations reports green
 * while the thing it guards drifts freely.
 *
 * So the applied DDL is vendored VERBATIM (no filtering — a filter is a
 * judgement call about what the parser needs, and getting it wrong re-opens the
 * same blind spot silently). `scripts/ci-local-gates.sh` regenerates this file
 * and diffs it, so it cannot go stale unnoticed.
 *
 * The Supabase baseline itself is deliberately EXCLUDED: backend/ already
 * vendors the same baseline at prisma/migrations/0_baseline/migration.sql.
 */
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Ledger head: migrations at or before this timestamp are applied to prod. */
export const APPLIED_THROUGH = '20260906020000';
const MIN_APPLIED_MIGRATIONS = 140;

export const OUTPUT = join(REPO, 'backend', 'prisma', 'applied-ddl.sql');

export function buildAppliedDdl() {
  const dir = join(REPO, 'supabase', 'migrations');
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .filter((f) => f.slice(0, 14) <= APPLIED_THROUGH)
    // The baseline is already vendored under backend/prisma/migrations.
    .filter((f) => !f.includes('baseline'))
    .sort();

  if (files.length < MIN_APPLIED_MIGRATIONS) {
    throw new Error(
      `refusing to vendor only ${files.length} applied migrations ` +
        `(floor ${MIN_APPLIED_MIGRATIONS})`,
    );
  }

  const parts = [
    '-- GENERATED FILE — DO NOT EDIT BY HAND.',
    '-- Regenerate with: node scripts/vendor-applied-ddl.mjs',
    '--',
    '-- Verbatim concatenation of the Supabase migrations applied to production',
    `-- through ${APPLIED_THROUGH}, excluding the baseline (already vendored at`,
    '-- backend/prisma/migrations/0_baseline/migration.sql).',
    '--',
    '-- Exists so the cascade drift test can re-derive the live cascade set from',
    '-- inside the backend-only Docker mount, where supabase/migrations is absent.',
    `-- Files: ${files.length}`,
    '',
  ];
  for (const file of files) {
    parts.push(`-- ─── ${file} ───`);
    parts.push(readFileSync(join(dir, file), 'utf8').replace(/\s*$/, ''));
    parts.push('');
  }
  return { text: parts.join('\n'), count: files.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { text, count } = buildAppliedDdl();
  writeFileSync(OUTPUT, text);
  process.stdout.write(
    `vendored ${count} applied migrations -> backend/prisma/applied-ddl.sql ` +
      `(${Math.round(text.length / 1024)} KB)\n`,
  );
}
