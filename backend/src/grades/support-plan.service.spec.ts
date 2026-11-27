import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SupportPlanService } from './support-plan.service';
import { SUPPORT_PURPOSE } from './support-grant.helper';
import { assertStudentInActorSchool } from './transcript-student-scope.helper';

jest.mock('./transcript-student-scope.helper', () => ({
  assertStudentInActorSchool: jest.fn(),
}));

const T = 'tenant-1';
const dto = {
  student_id: 'stu-1',
  intent_id: 'int-1',
  plan_body: 'plan',
} as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function setup() {
  const tx = {
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
    support_plans: {
      create: jest
        .fn()
        .mockResolvedValue({
          id: 'p1',
          student_id: 'stu-1',
          plan_body: 'plan',
        }),
    },
  };
  const prisma = {
    support_plans: { findFirst: jest.fn().mockResolvedValue(null) },
    support_grants: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    tx,
    prisma,
    audit,
    svc: new SupportPlanService(prisma as never, audit as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (assertStudentInActorSchool as jest.Mock).mockResolvedValue(undefined);
});

describe('SupportPlanService.recordPlan', () => {
  it('records within the author school, tenant-scoped, with an audit on the same transaction', async () => {
    const { prisma, tx, audit, svc } = setup();
    await expect(svc.recordPlan(T, 'u1', dto)).resolves.toMatchObject({
      id: 'p1',
    });
    expect(assertStudentInActorSchool).toHaveBeenCalledWith(
      prisma,
      T,
      'u1',
      'stu-1',
    );
    expect(tx.students.findFirst.mock.calls[0][0].where).toEqual({
      id: 'stu-1',
      tenant_id: T,
    });
    expect(tx.support_plans.create.mock.calls[0][0].data).toEqual({
      tenant_id: T,
      student_id: 'stu-1',
      intent_id: 'int-1',
      plan_body: 'plan',
      recorded_by: 'u1',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: T,
        action: 'CREATE',
        resourceType: 'SupportPlan',
        resourceId: 'p1',
      }),
      { tx },
    );
  });

  it('refuses before reading when the learner is outside the author school', async () => {
    const { prisma, svc } = setup();
    (assertStudentInActorSchool as jest.Mock).mockRejectedValue(
      new NotFoundException(),
    );
    await expect(svc.recordPlan(T, 'u1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.support_plans.findFirst).not.toHaveBeenCalled();
  });

  it('replays an identical intent and conflicts when the plan differs', async () => {
    const { prisma, svc } = setup();
    prisma.support_plans.findFirst.mockResolvedValue({
      student_id: 'stu-1',
      plan_body: 'plan',
    });
    await expect(svc.recordPlan(T, 'u1', dto)).resolves.toMatchObject({
      plan_body: 'plan',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.support_plans.findFirst.mockResolvedValue({
      student_id: 'stu-1',
      plan_body: 'other',
    });
    await expect(svc.recordPlan(T, 'u1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    prisma.support_plans.findFirst.mockResolvedValue({
      student_id: 'stu-2',
      plan_body: 'plan',
    });
    await expect(svc.recordPlan(T, 'u1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('is not found when the student vanished inside the transaction', async () => {
    const { tx, svc } = setup();
    tx.students.findFirst.mockResolvedValue(null);
    await expect(svc.recordPlan(T, 'u1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(tx.support_plans.create).not.toHaveBeenCalled();
  });

  it('on a unique-violation race returns the same plan, or conflicts for a different/unknown one', async () => {
    const { prisma, tx, svc } = setup();
    tx.support_plans.create.mockRejectedValue(unique());
    prisma.support_plans.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ student_id: 'stu-1', plan_body: 'plan' });
    await expect(svc.recordPlan(T, 'u1', dto)).resolves.toMatchObject({
      plan_body: 'plan',
    });
    prisma.support_plans.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ student_id: 'stu-1', plan_body: 'zzz' });
    await expect(svc.recordPlan(T, 'u1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    prisma.support_plans.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(svc.recordPlan(T, 'u1', dto)).rejects.toThrow(
      'A support plan conflict occurred',
    );
  });

  it('rethrows non-unique failures', async () => {
    const { tx, svc } = setup();
    tx.support_plans.create.mockRejectedValue(new Error('boom'));
    await expect(svc.recordPlan(T, 'u1', dto)).rejects.toThrow('boom');
  });
});

describe('SupportPlanService.readPlanUnderGrant', () => {
  const grant = (over: Record<string, unknown> = {}) => ({
    id: 'g1',
    student_id: 'stu-1',
    grantee_id: 'caller',
    purpose: SUPPORT_PURPOSE,
    expires_at: new Date(Date.now() + 3600_000),
    revoked_at: null,
    ...over,
  });

  it('returns the latest plan under a valid grant and audits the read', async () => {
    const { prisma, audit, svc } = setup();
    const recorded = new Date();
    prisma.support_grants.findFirst.mockResolvedValue(grant());
    prisma.support_plans.findFirst.mockResolvedValue({
      plan_body: 'body',
      recorded_at: recorded,
    });
    await expect(svc.readPlanUnderGrant('g1', T, 'caller')).resolves.toEqual({
      grant_id: 'g1',
      plan_body: 'body',
      recorded_at: recorded,
    });
    expect(prisma.support_grants.findFirst.mock.calls[0][0].where).toEqual({
      id: 'g1',
      tenant_id: T,
    });
    expect(prisma.support_plans.findFirst.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: T, student_id: 'stu-1' },
      orderBy: { recorded_at: 'desc' },
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        userId: 'caller',
        changes: { grant_id: 'g1', found: true },
      }),
    );
  });

  it('returns nulls and found=false when the learner has no plan', async () => {
    const { prisma, audit, svc } = setup();
    prisma.support_grants.findFirst.mockResolvedValue(grant());
    prisma.support_plans.findFirst.mockResolvedValue(null);
    await expect(svc.readPlanUnderGrant('g1', T, 'caller')).resolves.toEqual({
      grant_id: 'g1',
      plan_body: null,
      recorded_at: null,
    });
    expect(audit.logAwait.mock.calls[0][0].changes).toEqual({
      grant_id: 'g1',
      found: false,
    });
  });

  it.each([
    ['missing grant', null],
    ['revoked grant', grant({ revoked_at: new Date() })],
    ['expired grant', grant({ expires_at: new Date(Date.now() - 1000) })],
    ['other purpose', grant({ purpose: 'other' })],
    ['other grantee', grant({ grantee_id: 'someone-else' })],
  ])('denies %s without reading the plan or auditing', async (_n, g) => {
    const { prisma, audit, svc } = setup();
    prisma.support_grants.findFirst.mockResolvedValue(g);
    await expect(
      svc.readPlanUnderGrant('g1', T, 'caller'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.support_plans.findFirst).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('denies with the same refusal when the grantee is not staff in the learner school', async () => {
    const { prisma, svc } = setup();
    prisma.support_grants.findFirst.mockResolvedValue(grant());
    (assertStudentInActorSchool as jest.Mock).mockRejectedValue(
      new NotFoundException(),
    );
    await expect(svc.readPlanUnderGrant('g1', T, 'caller')).rejects.toThrow(
      'Support plan access is not granted',
    );
    expect(prisma.support_plans.findFirst).not.toHaveBeenCalled();
  });
});
