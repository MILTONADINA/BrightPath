/**
 * US-49.2 / BP-BLUEPRINT-0727-AC-001: an employment cohort with
 * nonrespondents reports nonresponse distinctly over the approved
 * denominator, suppresses identifying aggregates and refuses an unsupported
 * complete-population claim.
 */
import { buildEmploymentReport } from './alumni-employment-report.helper';

const COHORT = {
  id: 'c-1',
  purpose: 'RESEARCH' as const,
  period_start: new Date('2025-01-01'),
  period_end: new Date('2025-12-31'),
  provenance_ref: 'prov',
  selection_bias_note: 'bias',
  row_count: 100,
  member_digest: 'd',
};

describe('US-49.2 honest denominators', () => {
  it('60% nonresponse is its own category over the full denominator', () => {
    const r = buildEmploymentReport(
      COHORT,
      {
        employmentGranted: 100,
        employed: 40,
        industries: [
          { key: 'agri', count: 35 },
          { key: 'ngo', count: 5 },
        ],
      },
      {},
    );
    expect(r.denominator).toBe(100);
    expect(r.categories.find((c) => c.key === 'NONRESPONSE')?.count).toBe(60);
    expect(r.industries.every((c) => c.suppressed)).toBe(true);
    expect(r.salary.state).toBe('NOT_MEASURED');
    expect(r.cohort.selection_bias_note).toBe('bias');
  });

  it('claiming complete population with nonrespondents does not publish', () => {
    expect(() =>
      buildEmploymentReport(
        COHORT,
        { employmentGranted: 100, employed: 40, industries: [] },
        { claimCompletePopulation: true },
      ),
    ).toThrow();
  });
});
