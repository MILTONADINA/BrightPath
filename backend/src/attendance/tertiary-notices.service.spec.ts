import { TertiaryNoticesService } from './tertiary-notices.service';
import { revalidatePendingDeliveries } from './tertiary-notice-delivery.helper';
import { computeTertiaryProjection } from './tertiary-projection.helper';
import type { TertiaryNoticePolicy } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  actor,
  approvedRule,
  asPrisma,
  COHORT,
  grant,
  INTENT,
  learnerExists,
  LEARNER,
  prismaMock,
  RULE,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const NOTICE_RULE = {
  audiences: ['LEARNER', 'GUARDIAN'],
  channels: ['IN_APP', 'SMS'],
  authenticated_channels: ['IN_APP'],
  wording_keys: ['attendance.advisory'],
  locales: ['en'],
};

const issueDto = (projectionVersion: string) => ({
  intent_id: INTENT,
  learner_id: LEARNER,
  cohort_id: COHORT,
  projection_version: projectionVersion,
  policy_rule_id: RULE,
  wording_key: 'attendance.advisory',
  locale: 'en',
  audiences: ['GUARDIAN' as const, 'LEARNER' as const],
  channels: ['IN_APP' as const, 'SMS' as const],
  carries_sensitive_percentage: true,
});

describe('FR-002 / FR-003 / US-86.2 advisory notices follow current audience and channel authority', () => {
  let prisma: PrismaMock;
  let service: TertiaryNoticesService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryNoticesService(asPrisma(prisma));
    learnerExists(prisma);
  });

  it('FR-002 without an approved notice policy nothing is issued', async () => {
    grant(prisma, 'tertiary.attendance.notice.issue');
    await expect(service.issue(actor(), issueDto('pv'))).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.POLICY.MISSING',
    });
    expect(prisma.attendance_notices.create).not.toHaveBeenCalled();
  });

  it('FR-003 enrolment never implies a guardian: guardian and unauthenticated sensitive deliveries deny', async () => {
    grant(prisma, 'tertiary.attendance.notice.issue');
    approvedRule(prisma, { NOTICE: NOTICE_RULE });
    const projection = await computeTertiaryProjection(
      asPrisma(prisma),
      actor(),
      LEARNER,
      COHORT,
    );
    prisma.attendance_notices.create.mockResolvedValue({ id: 'notice-1' });
    prisma.attendance_notices.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValue({
        id: 'notice-1',
        learner_id: LEARNER,
        wording_key: 'attendance.advisory',
        locale: 'en',
        state: 'ISSUED',
        corrects_id: null,
      });
    await service.issue(actor(), issueDto(projection.projectionVersion));
    const rows = prisma.attendance_notice_deliveries.createMany.mock.calls[0][0]
      .data as Array<{
      audience: string;
      channel: string;
      state: string;
      denial_code: string | null;
    }>;
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.state === 'DENIED')).toBe(true);
    expect(
      rows.filter((r) => r.audience === 'GUARDIAN').map((r) => r.denial_code),
    ).toEqual(['guardian_relationship_absent', 'guardian_relationship_absent']);
  });

  it('US-86.2 a stale projection version refuses the notice', async () => {
    grant(prisma, 'tertiary.attendance.notice.issue');
    approvedRule(prisma, { NOTICE: NOTICE_RULE });
    await expect(
      service.issue(actor(), issueDto('old-version')),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.BASE.STALE',
    });
  });

  it('FR-003 a queued delivery is denied at dispatch once the relationship is no longer current', async () => {
    prisma.attendance_notice_deliveries.findMany.mockResolvedValue([
      { id: 'd-1', audience: 'GUARDIAN', channel: 'IN_APP' },
    ]);
    const policy: TertiaryNoticePolicy = {
      policyVersionId: RULE,
      audiences: ['GUARDIAN'],
      channels: ['IN_APP'],
      authenticatedChannels: ['IN_APP'],
      wordingKeys: ['attendance.advisory'],
      locales: ['en'],
    };
    const denied = await revalidatePendingDeliveries(
      asPrisma(prisma),
      actor(),
      {
        id: 'notice-1',
        wordingKey: 'attendance.advisory',
        locale: 'en',
        carriesSensitivePercentage: false,
      },
      policy,
      new Date(),
    );
    expect(denied).toBe(1);
    expect(prisma.attendance_notice_deliveries.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'd-1', state: 'PENDING' }),
        data: expect.objectContaining({
          state: 'DENIED',
          denial_code: 'guardian_relationship_absent',
        }),
      }),
    );
  });

  it('US-86.2 withdrawal stops pending deliveries and creates no academic decision', async () => {
    grant(prisma, 'tertiary.attendance.notice.issue');
    prisma.attendance_notices.findFirst
      .mockResolvedValueOnce({ state: 'ISSUED', withdrawal_reason: null })
      .mockResolvedValue({
        id: 'notice-1',
        learner_id: LEARNER,
        wording_key: 'k',
        locale: 'en',
        state: 'WITHDRAWN',
        corrects_id: null,
      });
    const view = await service.withdraw(actor(), 'notice-1', {
      intent_id: INTENT,
      reason: 'excuse approved',
    });
    expect(prisma.attendance_notice_deliveries.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { state: 'WITHDRAWN' } }),
    );
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
    expect(view.is_academic_decision).toBe(false);
  });
});
