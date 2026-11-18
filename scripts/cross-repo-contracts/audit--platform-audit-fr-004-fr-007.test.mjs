// Moved from backend/src/audit/platform-audit-fr-004-fr-007.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/audit");
import { readFileSync } from 'fs';
import { join } from 'path';
const MIGRATION = join(__dirname, '../../../supabase/migrations/20261117190000_platform_audit_log.sql');
it('FR-004 the migration seals with the tenant hash columns and refuses update and delete', () => {
    const sql = readFileSync(MIGRATION, 'utf8');
    expect(sql).toContain('CONTROL_PLANE');
    expect(sql).toContain('CLAUDE.md rule 5');
    const table = sql.slice(sql.indexOf('CREATE TABLE'), sql.indexOf('COMMENT ON TABLE'));
    expect(table).not.toContain('tenant_id');
    expect(sql).toContain('prev_hash');
    expect(sql).toContain('event_hash');
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('REVOKE ALL ON TABLE public.platform_audit_log FROM anon');
    expect(sql).toContain('REVOKE ALL ON TABLE public.platform_audit_log FROM authenticated');
    expect(sql).toContain('BEFORE UPDATE OR DELETE');
    expect(sql).toContain('platform audit facts are append-only');
});
