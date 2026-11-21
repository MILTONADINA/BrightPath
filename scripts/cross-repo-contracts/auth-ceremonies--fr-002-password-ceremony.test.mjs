// Moved from backend/src/auth-ceremonies/fr-002-password-ceremony.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/auth-ceremonies");
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
it('a migration quarantines the legacy columns with static statements', () => {
    const dir = join(__dirname, '../../../supabase/migrations');
    const migrations = readdirSync(dir);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
    // resolve to "no quarantine migration" and skip every assertion below.
    if (migrations.length === 0) throw new Error(`scanned only 0 migrations in ${dir}`);
    const file = migrations.find((f) => f.endsWith('_05_credential_column_quarantine.sql'));
    expect(file).toBeDefined();
    const sql = readFileSync(join(dir, file), 'utf8');
    // Statements only: the header comment documents "no DO/EXECUTE loops".
    const statements = sql.replace(/--[^\n]*/g, '');
    expect(statements).toMatch(/REVOKE ALL ON TABLE/);
    expect(statements).not.toMatch(/\bDO\s+\$|\bEXECUTE\b|DROP\s+COLUMN|DROP\s+TABLE/i);
    for (const t of ['users', 'user_2fa', 'user_mfa', 'backup_codes', 'mfa_backup_codes']) {
        expect(sql).toContain(`REVOKE ALL ON TABLE public.${t} FROM anon;`);
        expect(sql).toContain(`REVOKE ALL ON TABLE public.${t} FROM authenticated;`);
    }
    expect(sql).not.toMatch(/GRANT SELECT \([^)]*password_hash/);
    expect(sql).not.toMatch(/GRANT SELECT \([^)]*two_factor_secret/);
});
