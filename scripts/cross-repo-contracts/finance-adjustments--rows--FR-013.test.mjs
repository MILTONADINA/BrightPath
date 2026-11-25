// Moved from backend/src/finance-adjustments/rows/FR-013.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/finance-adjustments/rows");
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
describe('FR-013 legacy collection controls default to disabled at the database', () => {
    const migrations = path.resolve(__dirname, '../../../../supabase/migrations');
    const files = readdirSync(migrations);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
    // pass the assertions below against an empty statement list.
    if (files.length === 0) throw new Error(`scanned only 0 migrations in ${migrations}`);
    const file = files.find((n) => /^\d{14}_18_finance_legacy_defaults\.sql$/.test(n));
    const sql = file ? readFileSync(path.join(migrations, file), 'utf8') : '';
    const statements = sql
        .split('\n')
        .filter((l) => !l.trim().startsWith('--'))
        .join('\n')
        .replace(/\s+/g, ' ');
    it('ships the legacy defaults migration', () => {
        expect(file).toBeDefined();
    });
    it('new reminder rules are inactive by default', () => {
        expect(statements).toContain('ALTER TABLE public.fee_reminder_rules ALTER COLUMN is_active SET DEFAULT false;');
    });
    it('no penalty rate is implied by omission on a payment plan', () => {
        expect(statements).toContain('ALTER TABLE public.payment_plans ALTER COLUMN late_fee_percentage DROP DEFAULT;');
    });
    it('uses only static statements (no dynamic SQL loops)', () => {
        expect(statements).not.toMatch(/\bEXECUTE\b|\bDO\s+\$\$/i);
    });
});
