import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { SupportGrantService } from './support-grant.service';
import { SupportPlanService } from './support-plan.service';
import {
  CreateSupportGrantDto,
  RecordSupportPlanDto,
} from './dto/support-grant.dto';

jest.mock('./transcript-student-scope.helper', () => ({
  assertStudentInActorSchool: jest.fn().mockResolvedValue(undefined),
}));

/**
 * FR-024 / US-90.12 (BP-BLUEPRINT-0590-001). Support-plan data is read only under a
 * separate minimum-purpose grant held by the grantee; the grant is tenant-scoped,
 * expires, can be revoked, and never opens for another purpose or grantee.
 * Exercised through the grant, plan services and the controller DTOs.
 */

const TENANT = 'tenant-A';
const USER = 'teacher-1';
const GRANTEE = '8d2e3f4a-5b6c-4d7e-9f8a-1b2c3d4e5f60';
const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const GRANT = '7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const INTENT = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const FUTURE = new Date(Date.now() + 86_400_000);

const grantDto = (over: Partial<CreateSupportGrantDto> = {}) =>
  ({
    intent_id: INTENT,
    student_id: STUDENT,
    grantee_id: GRANTEE,
    purpose: 'support_plan_delivery',
    expires_at: FUTURE.toISOString(),
    ...over,
  }) as CreateSupportGrantDto;

const grantRow = (over: Record<string, unknown> = {}) => ({
  id: GRANT,
  tenant_id: TENANT,
  student_id: STUDENT,
  grantee_id: GRANTEE,
  purpose: 'support_plan_delivery',
  intent_id: INTENT,
  expires_at: FUTURE,
  revoked_at: null,
  ...over,
});

function setup(
  opts: {
    grant?: Record<string, unknown> | null;
    replay?: Record<string, unknown> | null;
    student?: { id: string } | null;
    plan?: { plan_body: string; recorded_at: Date } | null;
  } = {},
) {
  const tx = {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.student === undefined ? { id: STUDENT } : opts.student,
        ),
    },
    support_grants: {
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: GRANT, ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirstOrThrow: jest
        .fn()
        .mockResolvedValue(grantRow({ revoked_at: new Date() })),
    },
    support_plans: {
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'p1', recorded_at: new Date(), ...data }),
        ),
    },
  };
  const prisma = {
    students: tx.students,
    support_grants: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.intent_id) return Promise.resolve(opts.replay ?? null);
        return Promise.resolve(
          opts.grant === undefined ? grantRow() : opts.grant,
        );
      }),
    },
    support_plans: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.intent_id) return Promise.resolve(null);
        return Promise.resolve(opts.plan ?? null);
      }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    grants: new SupportGrantService(prisma as never, audit as never),
    plans: new SupportPlanService(prisma as never, audit as never),
    prisma,
    tx,
    audit,
  };
}

describe('FR-024 support grants are minimum-purpose, tenant-scoped and expiring', () => {
  it('FR-024 issues a grant for one learner, grantee and purpose, audited in the same transaction', async () => {
    const { grants, tx, audit } = setup({ replay: null });
    await grants.grant(TENANT, USER, grantDto());
    expect(tx.support_grants.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        student_id: STUDENT,
        grantee_id: GRANTEE,
        purpose: 'support_plan_delivery',
        granted_by: USER,
      }),
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'SupportGrant' }),
      expect.objectContaining({ tx }),
    );
  });

  it('FR-024 refuses a grant that does not expire in the future', async () => {
    const { grants, tx } = setup({ replay: null });
    await expect(
      grants.grant(
        TENANT,
        USER,
        grantDto({ expires_at: '2020-01-01T00:00:00.000Z' }),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(tx.support_grants.create).not.toHaveBeenCalled();
  });

  it('FR-024 refuses a grant for a learner outside the tenant and writes nothing', async () => {
    const { grants, tx, audit } = setup({ replay: null, student: null });
    await expect(grants.grant(TENANT, USER, grantDto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(tx.support_grants.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-024 replays the same grant intent and refuses reuse for a different grantee', async () => {
    const replay = grantRow();
    const same = setup({ replay });
    await expect(same.grants.grant(TENANT, USER, grantDto())).resolves.toBe(
      replay,
    );
    expect(same.tx.support_grants.create).not.toHaveBeenCalled();

    const other = setup({ replay });
    await expect(
      other.grants.grant(
        TENANT,
        USER,
        grantDto({ grantee_id: 'someone-else' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-024 revokes a grant once, one-way and audited; a repeat revoke changes nothing', async () => {
    const live = setup({ grant: grantRow() });
    await live.grants.revoke(GRANT, TENANT, USER);
    expect(live.tx.support_grants.updateMany).toHaveBeenCalledWith({
      where: { id: GRANT, tenant_id: TENANT, revoked_at: null },
      data: { revoked_at: expect.any(Date) },
    });
    expect(live.audit.logAwait).toHaveBeenCalledTimes(1);

    const already = setup({ grant: grantRow({ revoked_at: new Date() }) });
    await already.grants.revoke(GRANT, TENANT, USER);
    expect(already.tx.support_grants.updateMany).not.toHaveBeenCalled();
  });

  it('FR-024 refuses to revoke a grant outside the tenant', async () => {
    const { grants } = setup({ grant: null });
    await expect(grants.revoke(GRANT, TENANT, USER)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('FR-024 support plan data is read only under a separate grant', () => {
  const plan = { plan_body: 'Weekly reading support', recorded_at: new Date() };

  it('FR-024 returns the latest plan to the grantee of a valid grant and audits the read', async () => {
    const { plans, audit } = setup({ plan });
    await expect(
      plans.readPlanUnderGrant(GRANT, TENANT, GRANTEE),
    ).resolves.toMatchObject({
      grant_id: GRANT,
      plan_body: 'Weekly reading support',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'READ', resourceType: 'SupportPlan' }),
    );
  });

  it('FR-024 refuses the plan to a caller who is not the grantee', async () => {
    const { plans, audit } = setup({ plan });
    await expect(
      plans.readPlanUnderGrant(GRANT, TENANT, 'stranger'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-024 refuses a revoked grant and an expired grant', async () => {
    const revoked = setup({
      grant: grantRow({ revoked_at: new Date() }),
      plan,
    });
    await expect(
      revoked.plans.readPlanUnderGrant(GRANT, TENANT, GRANTEE),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const expired = setup({
      grant: grantRow({ expires_at: new Date(Date.now() - 1000) }),
      plan,
    });
    await expect(
      expired.plans.readPlanUnderGrant(GRANT, TENANT, GRANTEE),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('FR-024 looks up the grant only within the caller tenant', async () => {
    const { plans, prisma } = setup({ grant: null, plan });
    await expect(
      plans.readPlanUnderGrant(GRANT, TENANT, GRANTEE),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.support_grants.findFirst).toHaveBeenCalledWith({
      where: { id: GRANT, tenant_id: TENANT },
    });
  });
});

describe('FR-024 support plan entries are recorded append-only with audit', () => {
  const planDto = (over: Partial<RecordSupportPlanDto> = {}) =>
    ({
      intent_id: INTENT,
      student_id: STUDENT,
      plan_body: 'Weekly reading support',
      ...over,
    }) as RecordSupportPlanDto;

  it('FR-024 appends a plan entry with its audit row in the same transaction', async () => {
    const { plans, tx, audit } = setup({});
    await plans.recordPlan(TENANT, USER, planDto());
    expect(tx.support_plans.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ tenant_id: TENANT, recorded_by: USER }),
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'SupportPlan' }),
      expect.objectContaining({ tx }),
    );
  });

  it('FR-024 refuses a DTO whose purpose is not the support purpose', async () => {
    const errors = await validate(
      plainToInstance(CreateSupportGrantDto, {
        intent_id: INTENT,
        student_id: STUDENT,
        grantee_id: GRANTEE,
        purpose: 'standing_review',
        expires_at: FUTURE.toISOString(),
      }),
    );
    expect(errors.map((error) => error.property)).toEqual(['purpose']);
  });
});
