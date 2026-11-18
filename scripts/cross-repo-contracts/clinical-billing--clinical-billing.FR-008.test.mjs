// Moved from backend/src/clinical-billing/clinical-billing.FR-008.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/clinical-billing");
import { readFileSync } from 'fs';
import { join } from 'path';
it('FR-008 the database admits only financial obligation states, never a clinical outcome', () => {
    const sql = readFileSync(join(__dirname, '../../../supabase/migrations/20261110124041_clinical_service_obligations.sql'), 'utf8');
    expect(sql).toMatch(/obligation_state IN \('open', 'cancelled'\)/);
    // The state CHECK is the only state column; no outcome or delivery column exists.
    const code = sql.replace(/--.*$/gm, '');
    expect(code).not.toMatch(/\b(outcome|delivery_state|treatment_state)\b/i);
});
