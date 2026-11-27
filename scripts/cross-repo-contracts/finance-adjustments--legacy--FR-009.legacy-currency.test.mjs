// Moved from backend/src/finance-adjustments/legacy/FR-009.legacy-currency.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/finance-adjustments/legacy");
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
it('the compiled USD default on payment_plans.currency is dropped', () => {
    const dir = path.resolve(__dirname, '../../../../supabase/migrations');
    const migrations = readdirSync(dir);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
    // read as a missing DROP DEFAULT and report an empty-string mismatch only.
    if (migrations.length === 0) throw new Error(`scanned only 0 migrations in ${dir}`);
    const file = migrations.find((n) => /^\d{14}_18_finance_legacy_defaults\.sql$/.test(n));
    const sql = file ? readFileSync(path.join(dir, file), 'utf8').replace(/\s+/g, ' ') : '';
    expect(sql).toContain('ALTER TABLE public.payment_plans ALTER COLUMN currency DROP DEFAULT;');
});
