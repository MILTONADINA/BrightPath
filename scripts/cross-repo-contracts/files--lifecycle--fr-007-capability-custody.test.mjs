// Moved from backend/src/files/lifecycle/fr-007-capability-custody.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/files/lifecycle");
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
it('the schema has no column that could hold a capability', () => {
    const dir = join(__dirname, '../../../../supabase/migrations');
    // The table ships in the feature-15 durable-process migration; locate it
    // by the exact CREATE statement so a rename cannot make this vacuous.
    const migrations = readdirSync(dir);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here; an
    // empty `creators` array would otherwise read as "the table ships nowhere".
    if (migrations.length === 0) throw new Error(`scanned only 0 migrations in ${dir}`);
    const creators = migrations
        .filter((f) => f.endsWith('.sql'))
        .filter((f) => readFileSync(join(dir, f), 'utf8').includes('CREATE TABLE IF NOT EXISTS public.file_reservations'));
    expect(creators).toEqual(['20261110124525_15_durable_process.sql']);
    const sql = readFileSync(join(dir, creators[0]), 'utf8');
    const table = sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS public.file_reservations'), sql.indexOf('CREATE INDEX IF NOT EXISTS idx_file_reservations_tenant_expiry'));
    expect(table).not.toMatch(/\b(url|token|signed|capability|header)\w*\s+(text|jsonb)/i);
});
