// Moved from backend/src/tenancy-lifecycle/tenancy-acceptance.FR-001.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/tenancy-lifecycle");
import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
/** Role-specific RLS expectations, read from the migration that creates the table. */
function rlsExpectationsHold(sql) {
    const table = 'public.authority_generations';
    const enabled = sql.includes(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
    const restrictiveDeny = new RegExp(`CREATE POLICY \\w+ ON ${table.replace('.', '\\.')}\\s+AS RESTRICTIVE FOR ALL TO anon, authenticated USING \\(false\\) WITH CHECK \\(false\\);`).test(sql);
    const revoked = sql.includes(`REVOKE ALL ON ${table} FROM anon, authenticated;`);
    const policies = sql.match(/CREATE POLICY[\s\S]*?;/g) ?? [];
    const noPermissive = policies.every((p) => /AS RESTRICTIVE/.test(p));
    const noDynamicSql = !/\bEXECUTE\s+format|\bDO\s+\$\$/i.test(sql);
    return enabled && restrictiveDeny && revoked && noPermissive && noDynamicSql;
}
function migrationSql() {
    const dir = resolve(__dirname, '../../../supabase/migrations');
    const migrations = readdirSync(dir);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
    // be reported as the missing authority_generations migration only.
    if (migrations.length === 0) throw new Error(`scanned only 0 migrations in ${dir}`);
    const file = migrations.find((f) => f.endsWith('_36_tenancy_lifecycle_controls.sql'));
    if (!file)
        throw new Error('authority_generations migration is missing');
    return readFileSync(join(dir, file), 'utf8');
}
it('role-specific RLS: anon and authenticated denied statically; no permissive policy', () => {
    expect(rlsExpectationsHold(migrationSql())).toBe(true);
});
it('MUTATION dropping the restrictive policy or adding a permissive one makes the RLS case fail', () => {
    const sql = migrationSql();
    expect(rlsExpectationsHold(sql.replace(/CREATE POLICY authority_generations_deny_direct[\s\S]*?;/, ''))).toBe(false);
    expect(rlsExpectationsHold(`${sql}\nCREATE POLICY open_read ON public.authority_generations FOR SELECT TO authenticated USING (true);`)).toBe(false);
    expect(rlsExpectationsHold(sql.replace('ENABLE ROW LEVEL SECURITY', 'DISABLE ROW LEVEL SECURITY'))).toBe(false);
});
