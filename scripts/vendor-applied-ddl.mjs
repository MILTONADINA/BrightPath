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
export const APPLIED_THROUGH = '20260726140338';
const MIN_APPLIED_MIGRATIONS = 140;

export const OUTPUT = join(REPO, 'backend', 'prisma', 'applied-ddl.sql');

/**
 * OWNER-2026-11-08-LOCAL: before ship the "applied schema" is the whole
 * repository migration chain; the production ledger head above is compared
 * only by the ship-time check (`--prod-ledger`), run by the release runbook.
 */
export const LOCAL_CHAIN_HEAD = '99999999999999';

/** Ledger head to apply for this invocation: whole chain unless --prod-ledger. */
export function ledgerHead(argv = process.argv) {
  return argv.includes('--prod-ledger') ? APPLIED_THROUGH : LOCAL_CHAIN_HEAD;
}

export function buildAppliedDdl(through = APPLIED_THROUGH) {
  const dir = join(REPO, 'supabase', 'migrations');
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .filter((f) => f.slice(0, 14) <= through)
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
    `-- through ${through}, excluding the baseline (already vendored at`,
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

// Shared by gate [43] and gate [52] so both read the same applied catalog.
/**
 * Columns that an applied migration adds through DYNAMIC DDL.
 *
 * `20260324000004` runs a DO block whose cursor selects every public table with
 * a `created_at` column and no `updated_at`, then
 * `EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_at ...')`.
 * The column name and the driving column name are both static text inside the
 * block, so the RULE is readable even though the table list is not: after this
 * point, every applied table with `created_at` has `updated_at`.
 *
 * Modelling that one construct is what keeps ~16 real applied columns
 * (`fee_reminder_logs.updated_at`, `subscription_payments.updated_at`, …) from
 * being reported as pending forever. It is deliberately narrow: it fires only
 * on `ADD COLUMN IF NOT EXISTS <col>` inside `EXECUTE format(` whose enclosing
 * DO block filters `information_schema.columns` on `column_name = '<driver>'`.
 * Anything else dynamic stays unreadable, and stays a finding.
 *
 * @returns {{column: string, driver: string, index: number}[]}
 */
export function dynamicColumnBackfillsIn(sql) {
  const out = [];
  const regex =
    /EXECUTE\s+format\s*\(\s*'ALTER TABLE public\.%I ADD COLUMN IF NOT EXISTS ([a-z_][a-z0-9_]*)\b/gi;
  for (const match of sql.matchAll(regex)) {
    const blockStart = sql.lastIndexOf('DO $$', match.index);
    if (blockStart === -1) continue;
    const preamble = sql.slice(blockStart, match.index);
    if (!/information_schema\.columns/i.test(preamble)) continue;
    const driver = preamble.match(/column_name\s*=\s*'([a-z_][a-z0-9_]*)'/i);
    if (!driver) continue;
    out.push({ column: match[1].toLowerCase(), driver: driver[1].toLowerCase(), index: blockStart });
  }
  return out;
}

/**
 * Apply each backfill against the schema state AS OF the block's position, not
 * the final state. A table created AFTER the DO block never went through it, so
 * projecting the rule onto the final catalog would invent columns production
 * does not have — the exact error class this gate exists to catch.
 */
export function backfilledColumnsFor(appliedSql, definedSchemaIn) {
  const added = new Set();
  for (const backfill of dynamicColumnBackfillsIn(appliedSql)) {
    const asOf = definedSchemaIn(appliedSql.slice(0, backfill.index));
    for (const column of asOf.columns) {
      const dot = column.lastIndexOf('.');
      if (dot === -1) continue;
      if (column.slice(dot + 1) !== backfill.driver) continue;
      added.add(`${column.slice(0, dot)}.${backfill.column}`);
    }
  }
  return added;
}
