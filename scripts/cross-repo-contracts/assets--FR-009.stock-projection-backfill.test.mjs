// Moved from backend/src/assets/FR-009.stock-projection-backfill.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/assets");
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
describe('opening-balance backfill migration', () => {
    const dir = join(__dirname, '../../../supabase/migrations');
    const migrations = readdirSync(dir);
    // INV-VERIFY-002: a missing or renamed migrations tree must fail here, not
    // read as "no backfill exists" and pass every assertion below vacuously.
    if (migrations.length === 0) throw new Error(`scanned only 0 migrations in ${dir}`);
    const file = migrations.find((f) => f.endsWith('_stock_opening_balance_projection.sql'));
    const sql = file ? readFileSync(join(dir, file), 'utf8') : '';
    const body = sql
        .split('\n')
        .filter((l) => !l.trim().startsWith('--'))
        .join('\n');
    it('FR-009: exactly one backfill migration exists, timestamped after the ledger', () => {
        expect(file).toBeDefined();
        expect(migrations.filter((f) => f.endsWith('_stock_opening_balance_projection.sql'))).toHaveLength(1);
        // Stage-3 renumbered migrations (58b8f8663), so the ledger timestamp is
        // read from its own file rather than pinned.
        const ledger = migrations.filter((f) => f.endsWith('_stock_ledger.sql'));
        expect(ledger).toHaveLength(1);
        expect(file.slice(0, 14) > ledger[0].slice(0, 14)).toBe(true);
    });
    it('FR-009: writes OPENING_BALANCE receipts from current_quantity with a deterministic intent', () => {
        expect(body).toMatch(/INSERT INTO public\.stock_movements/);
        expect(body).toMatch(/'OPENING_BALANCE'/);
        expect(body).toMatch(/'RECEIPT'/);
        expect(body).toMatch(/c\.current_quantity::numeric\(18,6\)/);
        expect(body).toMatch(/md5\('feature59:opening-balance:' \|\| c\.tenant_id::text \|\| ':' \|\| c\.id::text\)::uuid/);
        expect(body).toMatch(/ON CONFLICT \(tenant_id, intent_id\) DO NOTHING/);
        expect(body).not.toMatch(/gen_random_uuid\(\)/);
    });
    it('FR-009: never writes the projection, never converts money, never deletes', () => {
        expect(body).not.toMatch(/UPDATE public\.store_items/);
        expect(body).not.toMatch(/\bDELETE\b/);
        expect(body).not.toMatch(/unit_cost|currency/);
    });
    it('FR-009: skips items it cannot represent and items already on the ledger', () => {
        expect(body).toMatch(/i\.organization_id IS NOT NULL/);
        expect(body).toMatch(/i\.current_quantity > 0/);
        expect(body).toMatch(/NOT EXISTS \(/);
    });
    it('FR-009: each opening movement gets its audit row in the same statement', () => {
        expect(body).toMatch(/INSERT INTO public\.audit_logs/);
        expect(body).toMatch(/asset\.stock\.opening_balance\.backfilled/);
    });
});
