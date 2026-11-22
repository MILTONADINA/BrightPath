// Moved from backend/src/staff/work-leave/FR-012.leave-ledger.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/staff/work-leave");
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
const migrationsDir = join(__dirname, '..', '..', '..', '..', 'supabase', 'migrations');
const backfill = () => {
    const migrations = readdirSync(migrationsDir);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
    // resolve to "no backfill migration" through an empty find().
    if (migrations.length === 0) throw new Error(`scanned only 0 migrations in ${migrationsDir}`);
    const name = migrations.find((n) => /^\d{14}_43_work_and_leave_legacy_backfill\.sql$/.test(n));
    expect(name).toBeDefined();
    return readFileSync(join(migrationsDir, name), 'utf8');
};
it('the backfill copies requests with LEGACY provenance and balances as LEGACY_OPENING (policy NULL)', () => {
    const sql = backfill();
    expect(sql).toMatch(/INSERT INTO public\.leave_requests[\s\S]*'LEGACY'[\s\S]*FROM public\.staff_leave_requests/);
    expect(sql).toMatch(/INSERT INTO public\.leave_balance_ledger[\s\S]*'LEGACY_OPENING'[\s\S]*FROM public\.staff_leave_balances/);
    expect(sql).toMatch(/CHECK \(provenance = 'LEGACY' OR policy_version_id IS NOT NULL\)/);
});
it('the backfill is static, idempotent, tenant- and school-carrying, grants nothing and copies no document URL', () => {
    const sql = backfill();
    expect(sql.match(/ON CONFLICT/g)).toHaveLength(2);
    expect(sql).toMatch(/s\.tenant_id = r\.tenant_id/);
    expect(sql).toMatch(/s\.tenant_id = b\.tenant_id/);
    expect(sql).toMatch(/s\.organization_id/);
    const code = sql.replace(/--.*$/gm, '');
    expect(code).not.toMatch(/\bGRANT\b|\bEXECUTE\b|\bDO \$/);
    expect(code).not.toMatch(/supporting_document_url/);
    expect(code).not.toMatch(/\b(DELETE|DROP TABLE|TRUNCATE)\b/);
});
