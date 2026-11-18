// Moved from backend/src/export/cohort-export-us-52-3-fr-011-fr-018.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/export");
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
it('FR-013: the runbook records that delivered bytes cannot be recalled', () => {
    const runbook = readFileSync(join(__dirname, '../../../docs/runbooks/export-revocation.md'), 'utf8');
    expect(runbook).toMatch(/cannot be recalled/);
    expect(runbook).toMatch(/Revoke access to an export/);
});
