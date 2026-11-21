// Moved from backend/src/identity/identity-FR-012-US-21.8-propagation.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/identity");
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
describe('step 3 backfill SQL', () => {
    const dir = join(__dirname, '../../../supabase/migrations');
    const migrations = readdirSync(dir);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
    // pass every assertion below over an empty Part A.
    if (migrations.length === 0) throw new Error(`scanned only 0 migrations in ${dir}`);
    const file = migrations.find((f) => /^\d{14}_21_identity_round2_backfill_contact_changes\.sql$/.test(f));
    // The round migration holds the backfill (Part A) and the contact change
    // tables (Part B); only Part A is the step 3 backfill.
    const sql = (file ? readFileSync(join(dir, file), 'utf8') : '').split('-- ===== Part B')[0];
    const code = sql
        .split('\n')
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n');
    it('exists', () => {
        expect(file).toBeDefined();
    });
    it('creates no pickup, emergency-contact or primary-contact rows', () => {
        expect(code).not.toMatch(/'pickup'/);
        expect(code).not.toMatch(/'emergency_contact'/);
        expect(code).not.toMatch(/primary/i);
        expect(code).not.toMatch(/can_pickup|is_emergency_contact|is_primary_contact/);
        const purposes = [...code.matchAll(/'(guardian|payer|sponsor|communication)'/g)].map((m) => m[1]);
        expect(new Set(purposes)).toEqual(new Set(['guardian']));
    });
    it('is idempotent, legacy-marked, scoped and static', () => {
        const inserts = code.match(/INSERT INTO/g) ?? [];
        const conflicts = code.match(/ON CONFLICT DO NOTHING/g) ?? [];
        expect(inserts.length).toBe(3);
        expect(conflicts.length).toBe(inserts.length);
        expect(code).toMatch(/s\.organization_id/);
        expect(code).toMatch(/s\.tenant_id = sg\.tenant_id/);
        expect(code).toMatch(/o\.tenant_id = sg\.tenant_id/);
        expect(code).toMatch(/learner_relationship_versions/);
        expect(code).toMatch(/learner_relationship_outbox/);
        expect(code).not.toMatch(/\bDO\s+\$\$|\bEXECUTE\b/);
        expect(code).not.toMatch(/\bUPDATE\s+public\.student_guardians|\bDELETE\b/);
    });
});
