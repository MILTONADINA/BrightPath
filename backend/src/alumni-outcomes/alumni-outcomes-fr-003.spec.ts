/**
 * FR-003 (BP-BLUEPRINT-0727-001): employment reports bind cohort, period,
 * provenance and selection-bias limits; nonrespondents stay in the approved
 * denominator and are reported distinctly; no denominator is fabricated.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  buildEmploymentReport,
  FrozenCohort,
} from './alumni-employment-report.helper';
import { AlumniEmploymentOutcomesService } from './alumni-employment-outcomes.service';
import { memberDigest } from './alumni-outcome-cohort.helper';
import { CTX } from './alumni-outcomes.spec-helper';

const COHORT: FrozenCohort = {
  id: 'c-1',
  purpose: 'RESEARCH',
  period_start: new Date('2025-01-01'),
  period_end: new Date('2025-12-31'),
  provenance_ref: 'registrar-export-2025',
  selection_bias_note: 'contactable alumni over-represented',
  row_count: 100,
  member_digest: 'd',
};

describe('FR-003 honest employment denominators', () => {
  it('uses the cohort size as denominator and reports nonresponse separately', () => {
    const r = buildEmploymentReport(
      COHORT,
      { employmentGranted: 70, employed: 30, industries: [] },
      {},
    );
    expect(r.denominator).toBe(100);
    expect(r.coverage).toBe('PARTIAL');
    expect(r.categories).toEqual([
      { key: 'EMPLOYED', count: 30, suppressed: false, reason: null },
      { key: 'NONRESPONSE', count: 40, suppressed: false, reason: null },
      { key: 'GRANT_ABSENT', count: 30, suppressed: false, reason: null },
    ]);
    expect(r.categories.map((c) => c.key)).not.toContain('UNEMPLOYED');
    expect(r.nonresponse_is_unemployment).toBe(false);
  });

  it('binds cohort, period, provenance and the selection-bias note', () => {
    const r = buildEmploymentReport(
      COHORT,
      { employmentGranted: 0, employed: 0, industries: [] },
      {},
    );
    expect(r.cohort).toMatchObject({
      id: 'c-1',
      provenance_ref: 'registrar-export-2025',
      selection_bias_note: 'contactable alumni over-represented',
    });
  });

  it('refuses a numerator larger than the approved denominator', () => {
    expect(() =>
      buildEmploymentReport(
        COHORT,
        { employmentGranted: 101, employed: 50, industries: [] },
        {},
      ),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ALUMNI_OUTCOME_DENOMINATOR_REJECTED,
      }),
    );
  });

  it('a cohort changed since freezing is a typed conflict (re-run)', async () => {
    const prisma = {
      alumni_outcome_cohorts: {
        findFirst: jest.fn().mockResolvedValue({
          ...COHORT,
          graduation_year_from: 2020,
          graduation_year_to: 2024,
          member_digest: memberDigest(['a', 'b']),
        }),
      },
      alumni: { findMany: jest.fn().mockResolvedValue([{ id: 'a' }]) },
    };
    const grants = { grantedAlumni: jest.fn() };
    const service = new AlumniEmploymentOutcomesService(
      prisma as never,
      grants,
    );
    await expect(
      service.employmentReport(CTX, {
        organization_id: 'o-1',
        cohort_id: 'c-1',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_COHORT_DIGEST_MISMATCH });
    expect(
      prisma.alumni_outcome_cohorts.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't-1',
      organization_id: 'o-1',
      id: 'c-1',
    });
    expect(prisma.alumni.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't-1',
      students: { is: { organization_id: 'o-1' } },
    });
  });

  it('without Feature 50 grants every member is GRANT_ABSENT, never employed or unemployed', async () => {
    const ids = Array.from({ length: 12 }, (_, i) => `a${i}`);
    const prisma = {
      alumni_outcome_cohorts: {
        findFirst: jest.fn().mockResolvedValue({
          ...COHORT,
          row_count: 12,
          graduation_year_from: 2020,
          graduation_year_to: 2024,
          member_digest: memberDigest(ids),
        }),
      },
      alumni: {
        findMany: jest.fn().mockResolvedValue(ids.map((id) => ({ id }))),
      },
      alumni_employment: { groupBy: jest.fn(), findMany: jest.fn() },
      alumni_report_reads: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(prisma),
    );
    const grants = { grantedAlumni: jest.fn().mockResolvedValue(new Set()) };
    const service = new AlumniEmploymentOutcomesService(
      prisma as never,
      grants,
    );
    const report = await service.employmentReport(CTX, {
      organization_id: 'o-1',
      cohort_id: 'c-1',
    });
    expect(report.denominator).toBe(12);
    // 0 employed and 0 nonresponse are withheld, and so is GRANT_ABSENT, or
    // the two zeros would be derivable by subtraction (complementary rule).
    expect(report.categories.every((c) => c.suppressed)).toBe(true);
    expect(report.categories.map((c) => c.key)).not.toContain('UNEMPLOYED');
    expect(prisma.alumni_employment.groupBy).not.toHaveBeenCalled();
  });
});
