import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GLOBAL_AC_CELLS,
  evaluateActivationApplicability,
} from './graph-institution-model-policy-helper';
import {
  GOVERNED,
  HYPOTHESIS,
  extractFeatureSpecApplicability,
  extractProductSpecFieldLabels,
  extractProfileMentions,
} from './graph-canonical-controls-governed.helper';

/**
 * Feature 97 FR-011 and FR-014 (features/feature-97-canonical-controls.md).
 *
 * FR-014: the register row keeps exactly one explicit state per global
 * criterion; `PENDING` blocks, `APPLIES` is an evidence obligation, and `N/A`
 * is valid only as `N/A:<decision-receipt-ref>`. A change to the row's cells
 * must be reflected by this feature's applicability table and PRODUCT_SPEC, so
 * the three are compared here.
 *
 * FR-011: the controlled V1 release makes no outcome claim and the profile
 * mentions the hypothesis only to record its absence. The rest of FR-011 is the
 * claim scope of release, marketing and school-facing copy, which has no
 * executable scan in the repository (the feature spec records that as OPEN
 * under OWNER-OUTCOME-001), so the row stays NOT_PROVEN.
 *
 * Both files are governed repository inputs, so this lives in a
 * *.repo-contract.test.ts run on the host by gate [84] (INV-VERIFY-097).
 */

const REPO_ROOT = join(__dirname, '../../..');
const read = (relative: string) =>
  readFileSync(join(REPO_ROOT, relative), 'utf8');

const CELLS = Array.from(
  { length: 13 },
  (_, index) => `BP_GLOBAL_AC_${String(index + 1).padStart(3, '0')}`,
);

/** Expand "007, 010..013" into the thirteen ids of the applicability table. */
function expandIds(list: string): string[] {
  return list.split(',').flatMap((part) => {
    const [from, to] = part.trim().split('..');
    if (to === undefined) return [from];
    const ids: string[] = [];
    for (let n = Number(from); n <= Number(to); n += 1)
      ids.push(String(n).padStart(3, '0'));
    return ids;
  });
}

function registerRow(): Record<string, string> {
  const lines = read(GOVERNED.register).split(/\r?\n/);
  const header = (lines[0] ?? '').split(',');
  const rows = lines
    .slice(1)
    .map((line) => line.split(','))
    .filter((columns) => columns[3] === HYPOTHESIS);
  expect(rows).toHaveLength(1);
  return Object.fromEntries(
    header.map((name, index) => [name, rows[0][index]]),
  );
}

describe('feature 97 canonical controls register row', () => {
  it('BP-PILOT-OUTCOME-001 FR-014: the register row keeps exactly one explicit state per global criterion (PENDING blocks, APPLIES is an evidence obligation, a bare N/A is invalid) and its cells agree with the feature applicability table', () => {
    const row = registerRow();
    expect(row.disposition).toBe('ROADMAP_CANDIDATE');
    expect(row.source_class).toBe(
      'INDEPENDENT_PRODUCT_HYPOTHESIS_PENDING_EVIDENCE',
    );
    expect(row.source_refs).toBe('PRODUCT_SPEC.md§1.1');

    // One explicit state per criterion, from the closed vocabulary only.
    expect(
      CELLS.filter(
        (cell) => !/^(PENDING|APPLIES|N\/A:\S+)$/.test(row[cell] ?? ''),
      ),
    ).toEqual([]);
    // The reviewed feature table is the same set of states for the same cells.
    const applicability = extractFeatureSpecApplicability(
      read(GOVERNED.featureSpec),
    );
    const columns = applicability.split('|').map((part) => part.trim());
    expect(columns[1]).toBe(`\`${HYPOTHESIS}\``);
    const expected = Object.fromEntries(CELLS.map((cell) => [cell, 'PENDING']));
    for (const id of expandIds(columns[3]))
      expected[`BP_GLOBAL_AC_${id}`] = 'APPLIES';
    for (const id of expandIds(columns[4]))
      expected[`BP_GLOBAL_AC_${id}`] = 'PENDING';
    expect(Object.fromEntries(CELLS.map((cell) => [cell, row[cell]]))).toEqual(
      expected,
    );

    // The real gate reads the cells: PENDING blocks every criterion, and an
    // APPLIES cell stays blocked until its evidence reference exists.
    const verdict = evaluateActivationApplicability(row);
    expect(verdict.activatable).toBe(false);
    expect(verdict.blockers).toEqual(
      GLOBAL_AC_CELLS.map((cell) => ({
        cell,
        reason:
          row[cell] === 'PENDING' ? 'PENDING' : 'APPLIES_WITHOUT_EVIDENCE',
      })),
    );

    // APPLIES carries an evidence obligation and a bare N/A is not a decision;
    // only N/A:<receipt> clears a cell.
    const receipted = Object.fromEntries(
      GLOBAL_AC_CELLS.map((cell) => [cell, 'N/A:OWNER-OUTCOME-001']),
    );
    expect(evaluateActivationApplicability(receipted)).toEqual({
      activatable: true,
      blockers: [],
    });
    expect(
      evaluateActivationApplicability({
        ...receipted,
        BP_GLOBAL_AC_001: 'APPLIES',
        BP_GLOBAL_AC_002: 'N/A',
        BP_GLOBAL_AC_003: 'N/A:',
      }).blockers,
    ).toEqual([
      { cell: 'BP_GLOBAL_AC_001', reason: 'APPLIES_WITHOUT_EVIDENCE' },
      { cell: 'BP_GLOBAL_AC_002', reason: 'NA_WITHOUT_DECISION_RECEIPT' },
      { cell: 'BP_GLOBAL_AC_003', reason: 'NA_WITHOUT_DECISION_RECEIPT' },
    ]);

    // PRODUCT_SPEC section 1.1 is the row's named source and still carries the
    // nine measurement fields, so a cell-only edit leaves a findable mismatch.
    const labels = extractProductSpecFieldLabels(read(GOVERNED.productSpec));
    expect(labels).toHaveLength(9);
    expect(labels[0]).toBe('Eligible unit and denominator');
    expect(labels[8]).toBe('Decision rule');
  });

  it('BP-PILOT-OUTCOME-001 FR-011 NOT_PROVEN (no executable claim scan exists: the release/marketing/school-facing copy scope is OPEN under OWNER-OUTCOME-001, so the V1 no-outcome-claim obligation is owner copy review, not backend behaviour): the release profile mentions the hypothesis only to record its absence and makes no claim', () => {
    const mentions = extractProfileMentions(read(GOVERNED.profile));
    // The single permitted prose sentence, and only that one.
    expect(mentions).toHaveLength(1);
    expect(mentions[0]).toContain(
      'is not referenced, because this release claims no outcome',
    );
    expect(mentions.join(' ')).not.toMatch(
      /efficacy|time[- ]saving|adoption|attendance rate|improv(ed|es)|saves/i,
    );
  });
});
