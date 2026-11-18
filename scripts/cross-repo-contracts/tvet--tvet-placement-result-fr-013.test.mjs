// Moved from backend/src/tvet/tvet-placement-result-fr-013.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/tvet");
import { readFileSync } from 'fs';
import { join } from 'path';
it('FR-013 the migration keeps versions and appeals append-only behind static RLS', () => {
    const sql = readFileSync(join(__dirname, '../../../supabase/migrations/20261110124508_92_tvet_placement_results_cases_sync.sql'), 'utf8');
    for (const t of ['placement_result_versions', 'placement_result_appeals']) {
        expect(sql).toContain(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;`);
        expect(sql).toContain(`CREATE TRIGGER ${t}_append_only`);
        expect(sql).toMatch(new RegExp(`CREATE POLICY ${t}_deny_direct[\\s\\S]*?USING \\(false\\)`));
    }
    expect(sql).not.toMatch(/\bDO\s*\$\$|EXECUTE\s+format/i);
    const code = sql.replace(/--.*$/gm, '');
    expect(code).not.toMatch(/final_score/i);
});
