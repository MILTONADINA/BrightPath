import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Moved from release-catalogue-rows-views.spec.ts (INV-VERIFY-097): these assertions read
// docs/product, which the canonical backend-only mount does not carry, so they run on the
// host in gate [84] (jest.repo-contract.config.js), where a missing file throws.

/** requirement_id column (4th) of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv. */
function registerRequirementIds(): Set<string> {
  const raw = readFileSync(
    join(
      __dirname,
      '..',
      '..',
      '..',
      'docs',
      'product',
      'PRODUCT_REQUIREMENT_REGISTER.csv',
    ),
    'utf8',
  );
  return new Set(
    raw
      .split('\n')
      .slice(1)
      .map((line) => line.split(',')[3]),
  );
}

describe('FIRST_SCHOOL_PORTAL_V1 rows 41, 50 and 51 (views) against the product register and spec', () => {
  it("rows 50 and 51: each row's own acceptance is undefined and unclassified in the register and spec", () => {
    const register = registerRequirementIds();
    expect(register.has('BP-STATEMENT-VIEW-001')).toBe(true);
    // Register rows now exist (PR #753, FULL_SCOPE_PROPOSAL_UNAPPROVED, cells
    // PENDING), but PRODUCT_SPEC.md states no acceptance text for either
    // acceptance id, and the two blind classifications are not yet
    // reconciled; no entry may name these rows until both hold.
    expect(register.has('BP-LEARNER-ONBOARD-001')).toBe(true);
    expect(register.has('BP-LEARNER-ONBOARD-BATCH-001')).toBe(true);
    const spec = readFileSync(
      join(__dirname, '..', '..', '..', 'docs', 'product', 'PRODUCT_SPEC.md'),
      'utf8',
    );
    expect(spec.includes('BP-LEARNER-ONBOARD-AC-001')).toBe(false);
    expect(spec.includes('BP-LEARNER-ONBOARD-BATCH-AC-001')).toBe(false);
  });
});
