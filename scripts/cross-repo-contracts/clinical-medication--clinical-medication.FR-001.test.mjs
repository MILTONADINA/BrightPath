// Moved from backend/src/clinical-medication/clinical-medication.FR-001.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/clinical-medication");
import { readFileSync } from 'fs';
import { join } from 'path';
const MIGRATION = '20261110124104_clinical_medication_orders_administrations.sql';
const MIGRATION_PATH = join(__dirname, '../../../supabase/migrations', MIGRATION);
it('FR-001 the migration stores references only: no dose quantity column, RLS on both tables', () => {
    const sql = readFileSync(MIGRATION_PATH, 'utf8')
        .split('\n')
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .toLowerCase();
    expect(sql).not.toMatch(/\b(dose_value|dose_mg|dose_amount|quantity)\b/);
    expect(sql).toMatch(/alter table public\.clinical_medication_orders enable row level security/);
    expect(sql).toMatch(/alter table public\.clinical_medication_administrations enable row level security/);
});
