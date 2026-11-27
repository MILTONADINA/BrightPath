// Moved from backend/src/common/workflow-contract/FR-004.transition-record.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/common/workflow-contract");
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
describe('migration', () => {
    const dir = join(__dirname, '../../../../supabase/migrations');
    const migrations = readdirSync(dir);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
    // make every assertion below run against an empty string.
    if (migrations.length === 0) throw new Error(`scanned only 0 migrations in ${dir}`);
    const file = migrations.find((f) => /^\d{14}_transition_records\.sql$/.test(f));
    const sql = file ? readFileSync(join(dir, file), 'utf8') : '';
    it('exists under the timestamped name', () => {
        expect(file).toBeDefined();
    });
    it('declares both replay/ordering unique keys and the same-scope org FK', () => {
        expect(sql).toMatch(/UNIQUE \(tenant_id, aggregate_type, aggregate_id, result_version\)/);
        expect(sql).toMatch(/UNIQUE \(tenant_id, intent_id, transition_id\)/);
        expect(sql).toMatch(/FOREIGN KEY \(tenant_id, organization_id\)\s+REFERENCES public\.organizations \(tenant_id, id\)/);
        expect(sql).toMatch(/tenant_id\s+uuid NOT NULL/);
        expect(sql).toMatch(/organization_id\s+uuid NOT NULL/);
    });
    it('is append-only, RLS-enabled with static statements and grants no client write', () => {
        expect(sql).toMatch(/BEFORE UPDATE OR DELETE ON public\.transition_records/);
        expect(sql).toMatch(/ALTER TABLE public\.transition_records ENABLE ROW LEVEL SECURITY;/);
        expect(sql).toMatch(/REVOKE ALL ON TABLE public\.transition_records FROM anon, authenticated;/);
        expect(sql).not.toMatch(/GRANT (INSERT|UPDATE|DELETE|ALL)/);
        expect(sql).not.toMatch(/\bEXECUTE format\b|\bDO \$\$/);
        expect(sql).toMatch(/AS RESTRICTIVE FOR SELECT TO authenticated/);
        expect(sql).toMatch(/is_active_org_member\(organization_id\)/);
    });
});
