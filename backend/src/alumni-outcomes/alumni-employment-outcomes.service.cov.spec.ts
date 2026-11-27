import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { requestDigest } from './alumni-outcomes-intent.helper';
import { AlumniEmploymentOutcomesService } from './alumni-employment-outcomes.service';
import { CTX } from './alumni-outcomes.spec-helper';
import * as cohortHelper from './alumni-outcome-cohort.helper';
import * as reportHelper from './alumni-employment-report.helper';

jest.mock('./alumni-outcome-cohort.helper', () => ({
  assertCohortUnchanged: jest.fn(),
  countEmployed: jest.fn(),
  countIndustries: jest.fn(),
  memberDigest: jest.fn(() => 'digest-1'),
  selectCohortMemberIds: jest.fn(),
}));
jest.mock('./alumni-employment-report.helper', () => ({
  buildEmploymentReport: jest.fn(),
}));
jest.mock('./alumni-report-differencing.helper', () => ({
  trackReportRead: jest.fn(),
}));

const SCOPE = { tenant_id: CTX.tenantId, organization_id: CTX.organizationId };
const COHORT = {
  purpose: 'INTERNAL',
  period_start: '2026-01-01',
  period_end: '2026-06-30',
  graduation_year_from: 2020,
  graduation_year_to: 2022,
  provenance_ref: 'p',
  selection_bias_note: 'n',
};
const DTO = { organization_id: 'o-1', intent_id: 'i-1', ...COHORT } as never;
const dto = (over: object) => ({ ...(DTO as object), ...over }) as never;
const digest = () => requestDigest(COHORT);
const ROW = { id: 'c-1', row_count: 2, member_digest: 'digest-1' };
const unique = () => Object.assign(new Error('dup'), { code: 'P2002' });

function make() {
  const tx = {
    alumni_outcome_cohorts: { create: jest.fn().mockResolvedValue(ROW) },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    alumni_outcome_cohorts: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const grants = {
    grantedAlumni: jest.fn().mockResolvedValue(new Set(['a', 'b'])),
  };
  return {
    tx,
    prisma,
    grants,
    svc: new AlumniEmploymentOutcomesService(prisma as never, grants as never),
  };
}

describe('AlumniEmploymentOutcomesService.freezeCohort', () => {
  beforeEach(() => {
    (cohortHelper.selectCohortMemberIds as jest.Mock)
      .mockReset()
      .mockResolvedValue(['a', 'b']);
  });

  it('replays a faithful intent and conflicts on a different body', async () => {
    const { prisma, svc } = make();
    prisma.alumni_outcome_cohorts.findFirst.mockResolvedValue({
      ...ROW,
      request_digest: digest(),
    });
    await expect(svc.freezeCohort(CTX, DTO)).resolves.toEqual(ROW);
    expect(
      prisma.alumni_outcome_cohorts.findFirst.mock.calls[0][0].where,
    ).toEqual({ ...SCOPE, intent_id: 'i-1' });
    prisma.alumni_outcome_cohorts.findFirst.mockResolvedValue({
      ...ROW,
      request_digest: 'zz',
    });
    await expect(svc.freezeCohort(CTX, DTO)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it.each([[{ graduation_year_from: 2023 }], [{ period_start: '2026-07-01' }]])(
    'rejects an inverted range %j before selecting members',
    async (over) => {
      const { svc } = make();
      await expect(svc.freezeCohort(CTX, dto(over))).rejects.toMatchObject({
        code: ErrorCode.VALIDATION_FIELD_INVALID,
      });
      expect(cohortHelper.selectCohortMemberIds).not.toHaveBeenCalled();
    },
  );

  it('freezes a leaf-scoped cohort and audits it', async () => {
    const { tx, svc } = make();
    await expect(svc.freezeCohort(CTX, DTO)).resolves.toEqual(ROW);
    expect(
      tx.alumni_outcome_cohorts.create.mock.calls[0][0].data,
    ).toMatchObject({
      ...SCOPE,
      row_count: 2,
      member_digest: 'digest-1',
      created_by: CTX.actorId,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.cohort.frozen',
    );
  });

  it('handles a unique race: replay, mismatch, missing, other error', async () => {
    const { prisma, tx, svc } = make();
    tx.alumni_outcome_cohorts.create.mockRejectedValue(unique());
    prisma.alumni_outcome_cohorts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...ROW, request_digest: digest() });
    await expect(svc.freezeCohort(CTX, DTO)).resolves.toEqual(ROW);
    prisma.alumni_outcome_cohorts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...ROW, request_digest: 'bad' });
    await expect(svc.freezeCohort(CTX, DTO)).rejects.toBeInstanceOf(
      ConflictException,
    );
    prisma.alumni_outcome_cohorts.findFirst.mockResolvedValue(null);
    await expect(svc.freezeCohort(CTX, DTO)).rejects.toMatchObject({
      code: 'P2002',
    });
    tx.alumni_outcome_cohorts.create.mockRejectedValue(new Error('db'));
    await expect(svc.freezeCohort(CTX, DTO)).rejects.toThrow('db');
  });
});

describe('AlumniEmploymentOutcomesService.employmentReport', () => {
  const stored = {
    id: 'c-1',
    purpose: 'INTERNAL',
    row_count: 2,
    member_digest: 'digest-1',
  };
  beforeEach(() => {
    jest.clearAllMocks();
    (cohortHelper.selectCohortMemberIds as jest.Mock).mockResolvedValue([
      'a',
      'b',
    ]);
    (cohortHelper.countEmployed as jest.Mock).mockResolvedValue(1);
    (cohortHelper.countIndustries as jest.Mock).mockResolvedValue([]);
  });

  it('hides a cohort outside the leaf', async () => {
    const { prisma, svc } = make();
    await expect(
      svc.employmentReport(CTX, { cohort_id: 'c-1' } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(
      prisma.alumni_outcome_cohorts.findFirst.mock.calls[0][0].where,
    ).toEqual({ ...SCOPE, id: 'c-1' });
  });

  it('builds the report from granted alumni only and records a read audit', async () => {
    const { prisma, tx, grants, svc } = make();
    prisma.alumni_outcome_cohorts.findFirst.mockResolvedValue(stored);
    const report = { coverage: 'FULL', categories: [], industries: [] };
    (reportHelper.buildEmploymentReport as jest.Mock).mockReturnValue(report);
    await expect(
      svc.employmentReport(CTX, {
        cohort_id: 'c-1',
        claim_complete_population: true,
      } as never),
    ).resolves.toBe(report);
    expect(grants.grantedAlumni).toHaveBeenCalledWith(
      CTX,
      'EMPLOYMENT',
      'INTERNAL',
      ['a', 'b'],
    );
    expect(grants.grantedAlumni).toHaveBeenCalledWith(
      CTX,
      'INDUSTRY',
      'INTERNAL',
      ['a', 'b'],
    );
    const [, obs, opts] = (reportHelper.buildEmploymentReport as jest.Mock).mock
      .calls[0];
    expect(obs).toMatchObject({ employmentGranted: 2, employed: 1 });
    expect(opts).toEqual({ claimCompletePopulation: true });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.report.read',
    );
  });

  it.each([
    [{ coverage: 'SUPPRESSED', categories: [], industries: [] }],
    [{ coverage: 'FULL', categories: [{ suppressed: true }], industries: [] }],
  ])('flags suppression in the audit metadata for %j', async (report) => {
    const { prisma, svc } = make();
    prisma.alumni_outcome_cohorts.findFirst.mockResolvedValue(stored);
    (reportHelper.buildEmploymentReport as jest.Mock).mockReturnValue(report);
    await svc.employmentReport(CTX, { cohort_id: 'c-1' } as never);
    expect(prisma.$transaction).toHaveBeenCalled();
    const opts = (reportHelper.buildEmploymentReport as jest.Mock).mock
      .calls[0][2];
    expect(opts).toEqual({ claimCompletePopulation: false });
  });
});
