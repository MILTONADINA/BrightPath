import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

// Moved from release-catalogue-rows-views.spec.ts (INV-VERIFY-097): these assertions read
// docs/product, which the canonical backend-only mount does not carry, so they run on the
// host in gate [84] (jest.repo-contract.config.js), where a missing file throws.

function docsProduct(...parts: string[]): string {
  return readFileSync(
    join(__dirname, '..', '..', '..', 'docs', 'product', ...parts),
    'utf8',
  );
}

/** Rows of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv keyed by requirement_id (4th column). */
function registerRows(): Map<string, string[]> {
  const rows = new Map<string, string[]>();
  for (const line of docsProduct('PRODUCT_REQUIREMENT_REGISTER.csv')
    .split('\n')
    .slice(1)) {
    const cells = line.split(',');
    rows.set(cells[3], cells);
  }
  return rows;
}

/** Rows 50 and 51 of FIRST_SCHOOL_PORTAL_V1 and their own acceptance ids. */
const ONBOARD_ROWS = [
  {
    row: 50,
    requirement: 'BP-LEARNER-ONBOARD-001',
    acceptance: 'BP-LEARNER-ONBOARD-AC-001',
  },
  {
    row: 51,
    requirement: 'BP-LEARNER-ONBOARD-BATCH-001',
    acceptance: 'BP-LEARNER-ONBOARD-BATCH-AC-001',
  },
] as const;

describe('FIRST_SCHOOL_PORTAL_V1 rows 41, 50 and 51 (views) against the product register and spec', () => {
  it('row 41 and rows 50-51: the register holds each requirement row', () => {
    const register = registerRows();
    expect(register.has('BP-STATEMENT-VIEW-001')).toBe(true);
    expect(register.has('BP-LEARNER-ONBOARD-001')).toBe(true);
    expect(register.has('BP-LEARNER-ONBOARD-BATCH-001')).toBe(true);
  });

  // Before the PROFILE-R2 amendment set this test pinned that PRODUCT_SPEC.md
  // held no acceptance text for either id, because "PRODUCT_SPEC.md states no
  // acceptance text for either acceptance id, and the two blind
  // classifications are not yet reconciled; no entry may name these rows until
  // both hold". The spec half now holds (decision Q3: a register row's own
  // acceptance must exist in the product spec; 4d050c71a1). The other half
  // does not: the register cells are unclassified and PROFILE-R2 is unsigned.
  // So the clause is pinned to exist under its exact id, the unclassified and
  // unsigned facts are pinned (a change fails here and the rows must be
  // re-examined), and the refusal the absence stood in for, that no catalogue
  // entry names these rows, is asserted directly.
  it.each(ONBOARD_ROWS)(
    'row $row: PRODUCT_SPEC.md defines $acceptance once, in the $requirement clause',
    ({ requirement, acceptance }) => {
      const definitions = docsProduct('PRODUCT_SPEC.md')
        .split('\n')
        .filter((l) => l.includes(`\`${acceptance}\`:`));
      expect(definitions).toHaveLength(1);
      expect(definitions[0].startsWith(`| \`${requirement}\` |`)).toBe(true);
      expect(registerRows().get(requirement)?.[4]).toBe(acceptance);
    },
  );

  it.each(ONBOARD_ROWS)(
    'row $row: $requirement stays unclassified in the register (disposition and 13 cells PENDING)',
    ({ requirement }) => {
      const row = registerRows().get(requirement);
      expect(row?.[1]).toBe('FULL_SCOPE_PROPOSAL_UNAPPROVED');
      expect(row?.[8]).toBe('PENDING_INDEPENDENT_SEMANTIC_REVIEW');
      expect(row?.slice(9)).toEqual(Array(13).fill('PENDING'));
    },
  );

  it('PROFILE-R2 is unsigned and the profile is an unapproved draft', () => {
    expect(
      docsProduct('receipts', 'PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md').split(
        '\n',
      )[2],
    ).toBe('Status: DRAFT — NOT SIGNED');
    expect(
      docsProduct('release-profiles', 'FIRST_SCHOOL_PORTAL_V1.md').includes(
        '> **Status: DRAFT, unapproved.**',
      ),
    ).toBe(true);
  });

  it.each(ONBOARD_ROWS)(
    'row $row: while unsigned and unclassified, no catalogue entry names $requirement or $acceptance',
    ({ requirement, acceptance }) => {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (e) =>
            e.requirement_id === requirement ||
            e.acceptance_ids.some((id) => id === acceptance),
        ),
      ).toEqual([]);
    },
  );
});
