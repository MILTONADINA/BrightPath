// Moved from backend/src/common/graph-department-acceptance-rows-fr003-006.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
// Enforces INV-VERIFY-091 (cited by the original spec) under INV-VERIFY-010 gate [83].
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/common");
import { readFileSync } from 'fs';
import { resolve } from 'path';
const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const readRepo = (rel) => readFileSync(resolve(REPO_ROOT, rel), 'utf8');
/**
 * The 12 BLUEPRINT.md 5.3 categories, keyed by constant value, with the exact
 * wording of FR-003 / INV-VERIFY-091 ("where enabled" is the offline rule).
 */
const BLUEPRINT_5_3_CATEGORIES = [
    ['wrong_tenant', 'wrong tenant'],
    ['sibling_school', 'sibling school'],
    ['wrong_resource_or_relationship', 'wrong resource or relationship'],
    ['role_title_confusion', 'role-title confusion'],
    ['stale_or_revoked_authority', 'stale or revoked authority'],
    ['duplicate_or_concurrent_transition', 'duplicate or concurrent transition'],
    ['offline_restart_or_conflict', 'offline restart or conflict'],
    ['sensitive_field_disclosure', 'sensitive-field disclosure'],
    ['file_provider_or_money_failure', 'file/provider/money failure'],
    ['correction_or_appeal', 'correction or appeal'],
    ['retention_or_deletion', 'retention or deletion'],
    ['manual_recovery', 'rehearsed manual recovery'],
];
const INVARIANTS_PATH = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
function clauseSection(spec, id) {
    const lines = spec.split('\n');
    const start = lines.findIndex((l) => l.startsWith(`### ${id} `));
    expect(start).toBeGreaterThanOrEqual(0);
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((l) => /^#{2,3} /.test(l));
    return [lines[start], ...(end < 0 ? rest : rest.slice(0, end))].join('\n');
}
it('PLATFORM_INVARIANTS_SPEC.md owns the list: an INV-VERIFY-091 heading whose Normative text names all 12 categories', () => {
    const section = clauseSection(readRepo(INVARIANTS_PATH), 'INV-VERIFY-091');
    const normative = section.split('\n').find((l) => l.startsWith('**Normative:**'));
    expect(normative).toBeDefined();
    for (const [, phrase] of BLUEPRINT_5_3_CATEGORIES)
        expect(normative).toContain(phrase);
    // The verdict rule is in the same clause.
    for (const verdict of ['EVIDENCED', 'APPLICABILITY_PENDING', 'REJECTED']) {
        expect(normative).toContain(verdict);
    }
});
