import { Prisma } from '@prisma/client';
import {
  foldBalances,
  publishLeavePolicy,
  readLedgerBalance,
  recordAccrual,
} from './work-leave-leave-policy.helper';
import {
  appealAssessment,
  respondToAssessment,
} from './work-leave-assessment-response.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  OTHER_ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const pubBody = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: uuid(1),
    organization_id: ORG,
    effective_from: '2026-09-01',
    source_ref: 'HR-POL-1',
    leave_types: [{ code: 'ANNUAL', category: 'ANNUAL', accrual_days: 2 }],
    ...over,
  }) as never;

describe('publishLeavePolicy', () => {
  it('publishes version n+1 after the latest effective date', async () => {
    const f = fakeDeps();
    f.prisma.leave_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        version: 2,
        effective_from: new Date('2026-01-01'),
      });
    const row = await publishLeavePolicy(f.deps, actor, pubBody());
    expect(row).toMatchObject({
      version: 3,
      tenant_id: TENANT,
      organization_id: ORG,
      published_by: actor.actorUserId,
    });
    expect(auditedTypes(f.audit)).toEqual(['leave.policy.published']);
  });

  it('refuses duplicate type codes and an effective date not after the latest', async () => {
    const f = fakeDeps();
    await expect(
      publishLeavePolicy(
        f.deps,
        actor,
        pubBody({ leave_types: [{ code: 'A' }, { code: 'A' }] }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    f.prisma.leave_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        version: 1,
        effective_from: new Date('2026-12-01'),
      });
    await expect(
      publishLeavePolicy(f.deps, actor, pubBody()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECTIVE.OVERLAP' });
    expect(f.prisma.leave_policy_versions.create).not.toHaveBeenCalled();
  });

  it('replays the same intent, rejects a changed body, and refuses an out-of-scope school', async () => {
    const f = fakeDeps();
    f.prisma.leave_policy_versions.findFirst.mockResolvedValue({
      id: 'p',
      request_digest: requestDigest(pubBody()),
    });
    await expect(
      publishLeavePolicy(f.deps, actor, pubBody()),
    ).resolves.toMatchObject({ id: 'p' });
    await expect(
      publishLeavePolicy(f.deps, actor, pubBody({ source_ref: 'other' })),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      publishLeavePolicy(
        f.deps,
        actor,
        pubBody({ organization_id: OTHER_ORG }),
      ),
    ).rejects.toBeDefined();
  });
});

describe('recordAccrual', () => {
  const body = (days: string) =>
    ({
      intent_id: uuid(3),
      staff_id: STAFF_ID,
      leave_type_code: 'ANNUAL',
      days,
    }) as never;
  const withPolicy = () => {
    const f = fakeDeps();
    f.prisma.leave_policy_versions.findFirst.mockResolvedValue({
      id: 'pol',
      leave_types: [{ code: 'ANNUAL', accrual_days: 2 }],
    });
    return f;
  };

  it('accrues within the policy amount under the balance lock', async () => {
    const f = withPolicy();
    const row = await recordAccrual(f.deps, actor, body('1.5'));
    expect(f.prisma.$executeRaw).toHaveBeenCalled();
    expect(row).toMatchObject({
      entry_type: 'ACCRUAL',
      policy_version_id: 'pol',
      organization_id: ORG,
    });
    expect(auditedTypes(f.audit)).toEqual(['leave.balance.accrued']);
  });

  it('replays a prior entry and refuses zero, over-policy or unconfigured accruals', async () => {
    const f = withPolicy();
    await expect(recordAccrual(f.deps, actor, body('0'))).rejects.toMatchObject(
      { code: 'WORK_LEAVE.DECISION.INVALID' },
    );
    await expect(recordAccrual(f.deps, actor, body('3'))).rejects.toMatchObject(
      { code: 'WORK_LEAVE.DECISION.INVALID' },
    );
    f.prisma.leave_policy_versions.findFirst.mockResolvedValue(null);
    await expect(recordAccrual(f.deps, actor, body('1'))).rejects.toMatchObject(
      { code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' },
    );
    expect(f.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
    f.prisma.leave_balance_ledger.findFirst.mockResolvedValue({ id: 'prior' });
    await expect(recordAccrual(f.deps, actor, body('1'))).resolves.toEqual({
      id: 'prior',
    });
  });
});

describe('readLedgerBalance', () => {
  it('the staff member reads their own balance without a grant', async () => {
    const f = fakeDeps({ granted: false });
    f.prisma.leave_balance_ledger.groupBy.mockResolvedValue([
      {
        leave_type_code: 'ANNUAL',
        entry_type: 'ACCRUAL',
        _sum: { days: new Prisma.Decimal(3) },
      },
    ]);
    const out = await readLedgerBalance(
      f.deps,
      { ...actor, actorUserId: SUBJECT_USER },
      STAFF_ID,
    );
    expect(out.staff_id).toBe(STAFF_ID);
    expect(
      f.prisma.leave_balance_ledger.groupBy.mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT, organization_id: ORG, staff_id: STAFF_ID });
    expect(f.grants.scopeFor).not.toHaveBeenCalled();
  });

  it('another staff row needs the read grant', async () => {
    const f = fakeDeps({ granted: false });
    f.prisma.staff.findFirst.mockResolvedValueOnce(null);
    await expect(
      readLedgerBalance(f.deps, actor, 'other-staff'),
    ).rejects.toBeDefined();
    expect(f.prisma.leave_balance_ledger.groupBy).not.toHaveBeenCalled();
  });
});

describe('foldBalances', () => {
  it('sums per type and flags legacy openings', () => {
    const out = foldBalances([
      {
        leave_type_code: 'ANNUAL',
        entry_type: 'ACCRUAL',
        _sum: { days: new Prisma.Decimal(5) },
      },
      {
        leave_type_code: 'ANNUAL',
        entry_type: 'DEBIT',
        _sum: { days: new Prisma.Decimal(-2) },
      },
      {
        leave_type_code: 'SICK',
        entry_type: 'LEGACY_OPENING',
        _sum: { days: null },
      },
    ]);
    expect(out).toEqual([
      { leave_type_code: 'ANNUAL', days: '3.00', confirmed_by_policy: true },
      { leave_type_code: 'SICK', days: '0.00', confirmed_by_policy: false },
    ]);
  });
});

describe('assessment responses and appeals', () => {
  const self = { ...actor, actorUserId: SUBJECT_USER };
  const own = () => {
    const f = fakeDeps();
    f.prisma.performance_assessments.findFirst.mockResolvedValue({ id: 'a1' });
    f.prisma.performance_assessment_versions.findFirst.mockResolvedValue({
      id: 'v1',
    });
    return f;
  };

  it('the subject responds to a version of their own assessment', async () => {
    const f = own();
    const row = await respondToAssessment(f.deps, self, 'a1', {
      intent_id: uuid(4),
      version: 1,
      kind: 'COMMENT',
      body: 'b',
    } as never);
    expect(row).toMatchObject({
      assessment_id: 'a1',
      staff_id: STAFF_ID,
      organization_id: ORG,
      kind: 'COMMENT',
    });
    expect(
      f.prisma.performance_assessments.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'a1',
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
    expect(auditedTypes(f.audit)).toEqual(['assessment.responded']);
  });

  it('replays a response and answers 404 for a missing assessment or version', async () => {
    const f = own();
    f.prisma.performance_assessment_responses.findFirst.mockResolvedValue({
      id: 'r0',
    });
    await expect(
      respondToAssessment(f.deps, self, 'a1', {
        intent_id: uuid(4),
        version: 1,
      } as never),
    ).resolves.toEqual({ id: 'r0' });
    f.prisma.performance_assessment_versions.findFirst.mockResolvedValue(null);
    await expect(
      appealAssessment(f.deps, self, 'a1', {
        intent_id: uuid(5),
        version: 9,
      } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    f.prisma.performance_assessments.findFirst.mockResolvedValue(null);
    await expect(
      appealAssessment(f.deps, self, 'a1', {
        intent_id: uuid(5),
        version: 1,
      } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
  });

  it('opens one appeal per version; a duplicate is refused; other errors propagate', async () => {
    const f = own();
    await expect(
      appealAssessment(f.deps, self, 'a1', {
        intent_id: uuid(5),
        version: 1,
        grounds: 'g',
      } as never),
    ).resolves.toMatchObject({ state: 'OPEN' });
    f.prisma.performance_assessment_appeals.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      appealAssessment(f.deps, self, 'a1', {
        intent_id: uuid(6),
        version: 1,
        grounds: 'g',
      } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.EXISTS' });
    f.prisma.performance_assessment_appeals.create.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(
      appealAssessment(f.deps, self, 'a1', {
        intent_id: uuid(7),
        version: 1,
        grounds: 'g',
      } as never),
    ).rejects.toThrow('db down');
    const prior = { id: 'ap0' };
    f.prisma.performance_assessment_appeals.findFirst.mockResolvedValue(prior);
    await expect(
      appealAssessment(f.deps, self, 'a1', {
        intent_id: uuid(5),
        version: 1,
      } as never),
    ).resolves.toBe(prior);
  });
});
