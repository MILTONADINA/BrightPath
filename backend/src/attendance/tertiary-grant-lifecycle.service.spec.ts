import {
  actor,
  asPrisma,
  SCHOOL,
  TENANT,
  INTENT,
} from './tertiary-attendance-fixture.spec-helper';
import {
  APPROVER,
  DB_NOW,
  FakeApprovers,
  lifecycleMock,
  OTHER,
  type LifecycleMock,
} from './tertiary-lifecycle-fake.spec-helper';
import { TertiaryGrantLifecycleService } from './tertiary-grant-lifecycle.service';
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';
import { tertiaryRequestDigest } from './tertiary-attendance-decisions.helper';

const GRANT = '99999999-9999-4999-8999-999999999999';
const dto = {
  intent_id: INTENT,
  user_id: OTHER,
  capability: 'tertiary.attendance.eligibility.decide' as const,
  expires_at: '2027-04-01T00:00:00.000Z',
  reason: 'Registrar duty',
};
const stored = {
  id: GRANT,
  user_id: OTHER,
  capability: dto.capability,
  granted_by: APPROVER,
  granted_at: DB_NOW,
  expires_at: new Date(dto.expires_at),
  revoked_at: null,
  revoked_by: null,
};

describe('SL-GRANT tertiary attendance capability grants', () => {
  let prisma: LifecycleMock;
  let approvers: FakeApprovers;
  let service: TertiaryGrantLifecycleService;

  beforeEach(() => {
    prisma = lifecycleMock();
    approvers = new FakeApprovers(new Set([APPROVER]));
    service = new TertiaryGrantLifecycleService(asPrisma(prisma), approvers);
    prisma.tertiary_attendance_capability_grants.create.mockResolvedValue(
      stored,
    );
  });

  it('J147 a named approver grants another person a windowed capability, audited', async () => {
    await expect(service.grant(actor(APPROVER), dto)).resolves.toMatchObject({
      id: GRANT,
      revoked_at: null,
    });
    expect(
      prisma.tertiary_attendance_capability_grants.create,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          user_id: OTHER,
          granted_by: APPROVER,
          expires_at: new Date(dto.expires_at),
          reason: dto.reason,
          intent_id: INTENT,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(approvers.asked).toEqual([
      `${SCHOOL}|tertiary_attendance_capability_grant|${APPROVER}`,
      // FR-026: asked again on the writing transaction.
      `${SCHOOL}|tertiary_attendance_capability_grant|${APPROVER}|on the transaction`,
    ]);
  });

  it('J147 nobody grants themselves', async () => {
    await expect(
      service.grant(actor(APPROVER), { ...dto, user_id: APPROVER }),
    ).rejects.toMatchObject({ code: 'TERTIARY.POLICY.MISSING' });
    expect(
      prisma.tertiary_attendance_capability_grants.create,
    ).not.toHaveBeenCalled();
  });

  it('J147 an unnamed person is refused, whatever their role', async () => {
    await expect(service.grant(actor(OTHER), dto)).rejects.toMatchObject({
      code: 'TERTIARY.POLICY.MISSING',
    });
    await expect(
      service.revoke(actor(OTHER), GRANT, { intent_id: INTENT, reason: 'x' }),
    ).rejects.toMatchObject({ code: 'TERTIARY.POLICY.MISSING' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('J147 a window that already ended by the database clock is refused', async () => {
    await expect(
      service.grant(actor(APPROVER), {
        ...dto,
        expires_at: DB_NOW.toISOString(),
      }),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT',
    });
    expect(
      prisma.tertiary_attendance_capability_grants.create,
    ).not.toHaveBeenCalled();
  });

  it('J147 a person with no role in this school cannot be granted', async () => {
    prisma.raw = prisma.raw.filter(([f]) => f !== 'FROM public.user_roles');
    await expect(service.grant(actor(APPROVER), dto)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
  });

  it('J147 a replayed intent writes once; a changed one is refused', async () => {
    prisma.tertiary_attendance_capability_grants.findFirst.mockResolvedValue({
      ...stored,
      request_digest: tertiaryRequestDigest(dto),
    });
    await expect(service.grant(actor(APPROVER), dto)).resolves.toMatchObject({
      id: GRANT,
    });
    await expect(
      service.grant(actor(APPROVER), { ...dto, reason: 'changed' }),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(
      prisma.tertiary_attendance_capability_grants.create,
    ).not.toHaveBeenCalled();
  });

  it('J147 revocation records who and why, once, inside the actor school', async () => {
    const grants = prisma.tertiary_attendance_capability_grants;
    grants.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored)
      .mockResolvedValueOnce({ ...stored, revoked_at: DB_NOW });
    await service.revoke(actor(APPROVER), GRANT, {
      intent_id: INTENT,
      reason: 'Left the post',
    });
    expect(grants.updateMany).toHaveBeenCalledWith({
      where: {
        id: GRANT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        revoked_at: null,
      },
      data: expect.objectContaining({
        revoked_at: DB_NOW,
        revoked_by: APPROVER,
        revocation_reason: 'Left the post',
        revoke_intent_id: INTENT,
      }),
    });
  });

  it('J147 a grant of another school or tenant is not found', async () => {
    await expect(
      service.revoke(actor(APPROVER), GRANT, {
        intent_id: INTENT,
        reason: 'x',
      }),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
    expect(
      prisma.tertiary_attendance_capability_grants.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('J147 the list is scoped, paged at 100 at most and for named people only', async () => {
    await service.list(actor(APPROVER), { limit: 100 });
    expect(
      prisma.tertiary_attendance_capability_grants.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL },
        take: 101,
      }),
    );
    await expect(service.list(actor(OTHER), {})).rejects.toMatchObject({
      code: 'TERTIARY.POLICY.MISSING',
    });
  });

  describe('the recheck inside a dependent transaction', () => {
    const capability = 'tertiary.attendance.eligibility.decide' as const;
    const run = () =>
      recheckTertiaryCapability(asPrisma(prisma), actor(OTHER), capability);

    it('J147 no current grant denies', async () => {
      await expect(run()).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
      });
    });

    it('J147 a grant expired or revoked by the database clock denies', async () => {
      prisma.tertiary_attendance_capability_grants.findFirst.mockResolvedValue({
        id: GRANT,
      });
      prisma.raw.push(['AS current', [{ current: false }]]);
      await expect(run()).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
      });
    });

    it('J147 a current grant is locked, then judged', async () => {
      prisma.tertiary_attendance_capability_grants.findFirst.mockResolvedValue({
        id: GRANT,
      });
      prisma.raw.push(['AS current', [{ current: true }]]);
      await expect(run()).resolves.toBeUndefined();
      const statements = prisma.$queryRaw.mock.calls.map(
        ([q]: [{ sql: string }]) => q.sql,
      );
      expect(statements[0]).toContain('FOR SHARE');
      expect(statements[1]).toContain('clock_timestamp()');
    });
  });
});
