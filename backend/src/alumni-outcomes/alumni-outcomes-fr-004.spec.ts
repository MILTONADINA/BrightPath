/**
 * FR-004 (BP-BLUEPRINT-0727-001): salary is published only under a lawful
 * minimized purpose and threshold; identifying aggregates are suppressed;
 * industries use their own grant; no unsupported complete-population claim.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  buildEmploymentReport,
  FrozenCohort,
} from './alumni-employment-report.helper';
import { suppressPartition } from './alumni-outcome-suppression.helper';

const COHORT: FrozenCohort = {
  id: 'c-1',
  purpose: 'REGULATORY',
  period_start: new Date('2025-01-01'),
  period_end: new Date('2025-12-31'),
  provenance_ref: 'p',
  selection_bias_note: 'n',
  row_count: 60,
  member_digest: 'd',
};

describe('FR-004 salary and identifying aggregates', () => {
  it('salary is NOT_MEASURED: no approved salary collection exists', () => {
    const r = buildEmploymentReport(
      COHORT,
      { employmentGranted: 60, employed: 60, industries: [] },
      {},
    );
    expect(r.salary).toEqual({
      state: 'NOT_MEASURED',
      reason: 'NO_APPROVED_SALARY_COLLECTION',
    });
  });

  it('a cell under 10 is withheld and a complementary cell is withheld too', () => {
    const cells = suppressPartition([
      { key: 'A', count: 30 },
      { key: 'B', count: 4 },
      { key: 'C', count: 26 },
    ]);
    expect(cells).toEqual([
      { key: 'A', count: 30, suppressed: false, reason: null },
      { key: 'B', count: null, suppressed: true, reason: 'BELOW_MIN_COHORT' },
      { key: 'C', count: null, suppressed: true, reason: 'COMPLEMENTARY' },
    ]);
  });

  it('a definition can raise but never lower the threshold', () => {
    expect(suppressPartition([{ key: 'A', count: 9 }], 3)[0].suppressed).toBe(
      true,
    );
    expect(suppressPartition([{ key: 'A', count: 12 }], 15)[0].suppressed).toBe(
      true,
    );
  });

  it('industries come only from the industry grant and are suppressed per cell', () => {
    const r = buildEmploymentReport(
      COHORT,
      {
        employmentGranted: 60,
        employed: 40,
        industries: [
          { key: 'finance', count: 20 },
          { key: 'mining', count: 2 },
          { key: 'health', count: 18 },
        ],
      },
      {},
    );
    expect(r.industries.filter((c) => c.suppressed).map((c) => c.key)).toEqual([
      'mining',
      'health',
    ]);
  });

  it('an unsupported complete-population claim does not publish', () => {
    expect(() =>
      buildEmploymentReport(
        COHORT,
        { employmentGranted: 50, employed: 50, industries: [] },
        { claimCompletePopulation: true },
      ),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      }),
    );
  });

  it('a cohort below the minimum is withheld whole (no denominator, no cells)', () => {
    const r = buildEmploymentReport(
      { ...COHORT, row_count: 9 },
      { employmentGranted: 9, employed: 9, industries: [] },
      {},
    );
    expect(r).toMatchObject({
      coverage: 'SUPPRESSED',
      denominator: null,
      categories: [],
    });
  });
});
