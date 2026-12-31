import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { ConductAppealController } from './conduct-appeal.controller';
import { ConductAppealService } from './conduct-appeal.service';
import { ConductAppealDecisionService } from './conduct-appeal-decision.service';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import { intakeRequestDigest } from './conduct-intake.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

/**
 * FR-013 / FR-015 / US-60.6 / US-60.7 — an appeal is filed in a policy window and
 * decided by an unconflicted current reviewer with reasons; a missing policy
 * refuses; the learner projection shows an overturn with history kept. Route-level
 * tests drive the real controller and services against a Prisma stub.
 */
const HEARING_ID = '66666666-6666-4666-8666-666666666666';
const INCIDENT_ID = '33333333-3333-4333-8333-333333333333';
const APPEAL_ID = '77777777-7777-4777-8777-777777777777';
const INTENT_ID = '88888888-8888-4888-8888-888888888888';
const ORG_ID = 'org-1';
const APPELLANT = 'appellant-1';
const PRESIDER = 'presider-1';
const REPORTER = 'reporter-1';
const REVIEWER = 'reviewer-1';

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);

const hearingRow = (overrides: Record<string, unknown> = {}) => ({
  id: HEARING_ID,
  incident_id: INCIDENT_ID,
  decision: 'substantiated',
  is_final: true,
  finalized_at: daysAgo(2),
  updated_at: new Date(),
  presided_by: PRESIDER,
  ...overrides,
});

const policyRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'policy-1',
  organization_id: ORG_ID,
  jurisdiction: 'NG-LAG',
  effective_from: daysAgo(365),
  effective_until: null,
  appeal_window_days: 14,
  ...overrides,
});

function requestFor(tenantId: string, sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: tenantId, sub } };
  return req as Request;
}

const fileDto = (overrides: Record<string, unknown> = {}) => ({
  intent_id: INTENT_ID,
  channel_available: true,
  ...overrides,
});

function prismaWith(opts: {
  hearing?: object | null;
  policy?: object | null;
  replay?: object | null;
  appeal?: object | null;
  decision?: object | null;
  reviewerActive?: boolean;
  school?: object | null;
  conflictCheck?: object | null;
}) {
  const prisma = {
    conduct_conflict_checks: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.conflictCheck === undefined
            ? { conflict_declared: false }
            : opts.conflictCheck,
        ),
    },
    disciplinary_hearings: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.hearing === undefined ? hearingRow() : opts.hearing,
        ),
    },
    behavior_incidents: {
      findFirst: jest.fn().mockResolvedValue({
        id: INCIDENT_ID,
        student_id: 's1',
        reported_by: REPORTER,
      }),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 's1', organization_id: ORG_ID }),
    },
    organizations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.school === undefined ? { id: ORG_ID } : opts.school,
        ),
    },
    // AUTHFIELD-CONDUCT-001: the caller manages discipline at ORG_ID.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'principal', organization_id: ORG_ID }]),
    },
    conduct_policy_versions: {
      // FR-027: a read by id is the intent's replay lookup; none is stored.
      findFirst: jest.fn(async (args?: { where?: { id?: string } }) => {
        if (args?.where?.id) return null;
        return opts.policy === undefined ? policyRow() : opts.policy;
      }),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'policy-new',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_until: null,
        appeal_window_days: null,
        ...data,
      })),
    },
    conduct_appeals: {
      findFirst: jest
        .fn()
        .mockImplementation(
          async ({ where }: { where: { intent_id?: string } }) => {
            if (where.intent_id !== undefined) return opts.replay ?? null;
            return opts.appeal === undefined
              ? {
                  id: APPEAL_ID,
                  organization_id: ORG_ID,
                  hearing_id: HEARING_ID,
                  behavior_incident_id: INCIDENT_ID,
                  appellant_user_id: APPELLANT,
                }
              : opts.appeal;
          },
        ),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: APPEAL_ID,
        ...data,
      })),
    },
    conduct_appeal_decisions: {
      findFirst: jest.fn().mockResolvedValue(opts.decision ?? null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'dec-1',
        decided_at: new Date(),
        ...data,
      })),
    },
    public_users: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.reviewerActive === false ? null : { id: REVIEWER },
        ),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return prisma;
}

async function build(prisma: object) {
  const moduleRef = await Test.createTestingModule({
    controllers: [ConductAppealController],
    providers: [
      ConductAppealService,
      ConductAppealDecisionService,
      ConductPolicyVersionService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(ConductAppealController);
}

describe('FR-013 appeal of a substantiated finding (route level)', () => {
  it('FR-013 a timely appeal is filed under the window and audited in one transaction', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    const result = await controller.fileAppeal(
      HEARING_ID,
      fileDto() as never,
      requestFor('tenant-1', APPELLANT),
    );

    expect(result).toEqual({ id: APPEAL_ID, replayed: false });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.conduct_appeals.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: ORG_ID,
          hearing_id: HEARING_ID,
          policy_version_id: 'policy-1',
          window_days_applied: 14,
          appellant_user_id: APPELLANT,
          channel_available: true,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'conduct.appeal.filed' }),
      }),
    );
  });

  it('FR-015 no configured policy window refuses with POLICY_MISSING and no write', async () => {
    const prisma = prismaWith({ policy: null });
    const controller = await build(prisma);

    await expect(
      controller.fileAppeal(
        HEARING_ID,
        fileDto() as never,
        requestFor('tenant-1', APPELLANT),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-013 an appeal filed after the policy window is refused with no write', async () => {
    const prisma = prismaWith({
      hearing: hearingRow({ finalized_at: daysAgo(30) }),
      policy: policyRow({ appeal_window_days: 14 }),
    });
    const controller = await build(prisma);

    await expect(
      controller.fileAppeal(
        HEARING_ID,
        fileDto() as never,
        requestFor('tenant-1', APPELLANT),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_appeals.create).not.toHaveBeenCalled();
  });

  it('US-60.6 / FR-013 editing a finalized hearing does not move the appeal window', async () => {
    // The hearing was finalized 30 days ago but edited today: updated_at is
    // recent, finalized_at is old. The window must follow finalized_at.
    const prisma = prismaWith({
      hearing: hearingRow({
        finalized_at: daysAgo(30),
        updated_at: new Date(),
      }),
      policy: policyRow({ appeal_window_days: 14 }),
    });
    const controller = await build(prisma);

    await expect(
      controller.fileAppeal(
        HEARING_ID,
        fileDto() as never,
        requestFor('tenant-1', APPELLANT),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-013 a late appeal with an approved deadline exception is filed', async () => {
    const prisma = prismaWith({
      hearing: hearingRow({ finalized_at: daysAgo(30) }),
    });
    const controller = await build(prisma);

    const result = await controller.fileAppeal(
      HEARING_ID,
      fileDto({ deadline_exception_id: 'exc-late-1' }) as never,
      requestFor('tenant-1', APPELLANT),
    );

    expect(result.replayed).toBe(false);
    expect(prisma.conduct_appeals.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ deadline_exception_id: 'exc-late-1' }),
      }),
    );
  });

  it('FR-013 a finding that is not substantiated, or not final, cannot be appealed', async () => {
    for (const hearing of [
      hearingRow({ decision: 'dismissed' }),
      hearingRow({ is_final: false }),
    ]) {
      const prisma = prismaWith({ hearing });
      const controller = await build(prisma);

      await expect(
        controller.fileAppeal(
          HEARING_ID,
          fileDto() as never,
          requestFor('tenant-1', APPELLANT),
        ),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(prisma.conduct_appeals.create).not.toHaveBeenCalled();
    }
  });

  it('FR-013 an unavailable appeal channel without an approved exception is refused', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    await expect(
      controller.fileAppeal(
        HEARING_ID,
        fileDto({ channel_available: false }) as never,
        requestFor('tenant-1', APPELLANT),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-013 an intent reused for a different appeal is refused with 409', async () => {
    const replay = {
      id: 'appeal-old',
      request_digest: 'f'.repeat(64),
    };
    const controller = await build(prismaWith({ replay }));

    await expect(
      controller.fileAppeal(
        HEARING_ID,
        fileDto() as never,
        requestFor('tenant-1', APPELLANT),
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('FR-013 the same intent with the same request returns the stored appeal', async () => {
    const digest = intakeRequestDigest({
      ...fileDto(),
      hearing_id: HEARING_ID,
      actor_id: APPELLANT,
    });
    const prisma = prismaWith({
      replay: { id: 'appeal-9', request_digest: digest },
    });
    const controller = await build(prisma);

    const result = await controller.fileAppeal(
      HEARING_ID,
      fileDto() as never,
      requestFor('tenant-1', APPELLANT),
    );

    expect(result).toEqual({ id: 'appeal-9', replayed: true });
    expect(prisma.conduct_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-013 a hearing outside the caller tenant is not found, with no policy lookup', async () => {
    const prisma = prismaWith({ hearing: null });
    const controller = await build(prisma);

    await expect(
      controller.fileAppeal(
        HEARING_ID,
        fileDto() as never,
        requestFor('tenant-2', APPELLANT),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_policy_versions.findFirst).not.toHaveBeenCalled();
  });

  it('FR-013 the reviewer who presided the first hearing is refused with no decision', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    await expect(
      controller.decideAppeal(
        APPEAL_ID,
        {
          intent_id: INTENT_ID,
          outcome: 'upheld',
          reasons: 'Reviewed.',
        } as never,
        requestFor('tenant-1', PRESIDER),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_appeal_decisions.create).not.toHaveBeenCalled();
  });

  it('FR-013 the appellant cannot decide their own appeal', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    await expect(
      controller.decideAppeal(
        APPEAL_ID,
        {
          intent_id: INTENT_ID,
          outcome: 'overturned',
          reasons: 'Mine.',
        } as never,
        requestFor('tenant-1', APPELLANT),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_appeal_decisions.create).not.toHaveBeenCalled();
  });

  it('FR-013 a reviewer who is no longer a current user of the tenant is refused', async () => {
    const prisma = prismaWith({ reviewerActive: false });
    const controller = await build(prisma);

    await expect(
      controller.decideAppeal(
        APPEAL_ID,
        {
          intent_id: INTENT_ID,
          outcome: 'upheld',
          reasons: 'Reviewed.',
        } as never,
        requestFor('tenant-1', REVIEWER),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_appeal_decisions.create).not.toHaveBeenCalled();
  });

  it('FR-009 / FR-013 CONFLICT_UNDECLARED: a reviewer with no conflict-register check cannot decide', async () => {
    const prisma = prismaWith({ conflictCheck: null });
    const controller = await build(prisma);

    await expect(
      controller.decideAppeal(
        APPEAL_ID,
        {
          intent_id: INTENT_ID,
          outcome: 'upheld',
          reasons: 'Reviewed.',
        } as never,
        requestFor('tenant-1', REVIEWER),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_conflict_checks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          behavior_incident_id: INCIDENT_ID,
          person_user_id: REVIEWER,
          role: 'appeal_reviewer',
        }),
      }),
    );
    expect(prisma.conduct_appeal_decisions.create).not.toHaveBeenCalled();
  });

  it('FR-009 / FR-013 REVIEWER_CONFLICT: a recorded declared conflict refuses the decision', async () => {
    const prisma = prismaWith({
      conflictCheck: { conflict_declared: true },
    });
    const controller = await build(prisma);

    await expect(
      controller.decideAppeal(
        APPEAL_ID,
        {
          intent_id: INTENT_ID,
          outcome: 'upheld',
          reasons: 'Reviewed.',
        } as never,
        requestFor('tenant-1', REVIEWER),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.conduct_appeal_decisions.create).not.toHaveBeenCalled();
  });

  it('FR-009 / FR-013 a reviewer with a current clear conflict check decides the appeal', async () => {
    const prisma = prismaWith({ conflictCheck: { conflict_declared: false } });
    const controller = await build(prisma);

    await controller.decideAppeal(
      APPEAL_ID,
      {
        intent_id: INTENT_ID,
        outcome: 'upheld',
        reasons: 'Reviewed.',
      } as never,
      requestFor('tenant-1', REVIEWER),
    );

    expect(prisma.conduct_appeal_decisions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ reviewer_user_id: REVIEWER }),
      }),
    );
  });

  it('FR-013 an appeal decided once is refused on a second decision with 409', async () => {
    const prisma = prismaWith({});
    // The unique key (tenant, appeal) rejects a second decision as a real Prisma
    // known-request error, which the service maps to 409.
    prisma.conduct_appeal_decisions.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const controller = await build(prisma);
    await expect(
      controller.decideAppeal(
        APPEAL_ID,
        {
          intent_id: INTENT_ID,
          outcome: 'upheld',
          reasons: 'Reviewed.',
        } as never,
        requestFor('tenant-1', REVIEWER),
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('FR-013 an overturn is a reasoned decision that the learner projection shows, keeping history', async () => {
    const prisma = prismaWith({
      decision: {
        id: 'dec-1',
        outcome: 'overturned',
        reasons: 'New evidence',
        reviewer_user_id: REVIEWER,
        decided_at: new Date(),
      },
    });
    const controller = await build(prisma);

    const result = await controller.appealProjection(
      APPEAL_ID,
      requestFor('tenant-1', REVIEWER),
    );

    expect(result.decided).toBe(true);
    expect(result.findingStatus).toBe('overturned');
    expect(result.correctedByAppealId).toBe(APPEAL_ID);
    expect(result.historyDecisionIds).toEqual([HEARING_ID, APPEAL_ID]);
  });

  it('FR-013 an upheld appeal keeps the substantiated finding and records no correction', async () => {
    const prisma = prismaWith({
      decision: {
        id: 'dec-2',
        outcome: 'upheld',
        reasons: 'Evidence stands',
        reviewer_user_id: REVIEWER,
        decided_at: new Date(),
      },
    });
    const controller = await build(prisma);

    const result = await controller.appealProjection(
      APPEAL_ID,
      requestFor('tenant-1', REVIEWER),
    );

    expect(result.findingStatus).toBe('substantiated');
    expect(result.correctedByAppealId).toBeNull();
  });

  it('FR-013 an appeal outside the caller tenant is not found on projection', async () => {
    const prisma = prismaWith({ appeal: null });
    const controller = await build(prisma);

    await expect(
      controller.appealProjection(APPEAL_ID, requestFor('tenant-2', REVIEWER)),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('CONDUCT-SCOPE appeal operations (FR-020): case school must be the caller school', () => {
  const OTHER_SCHOOL = [{ role: 'principal', organization_id: 'org-2' }];
  const decideBody = {
    intent_id: INTENT_ID,
    outcome: 'upheld',
    reasons: 'Reviewed.',
  } as never;

  it('CONDUCT-SCOPE-appeal-B: a school-B discipline manager cannot file on a school-A hearing (404, no write)', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue(OTHER_SCHOOL);
    const controller = await build(prisma);
    await expect(
      controller.fileAppeal(
        HEARING_ID,
        fileDto() as never,
        requestFor('tenant-1', APPELLANT),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_appeals.create).not.toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-appeal-A: a school-A discipline manager files it', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);
    await expect(
      controller.fileAppeal(
        HEARING_ID,
        fileDto() as never,
        requestFor('tenant-1', APPELLANT),
      ),
    ).resolves.toEqual({ id: APPEAL_ID, replayed: false });
  });

  it('CONDUCT-SCOPE-appeal-decision-B: a school-B discipline manager cannot decide a school-A appeal (404, no write)', async () => {
    const prisma = prismaWith({ conflictCheck: { conflict_declared: false } });
    prisma.user_roles.findMany.mockResolvedValue(OTHER_SCHOOL);
    const controller = await build(prisma);
    await expect(
      controller.decideAppeal(
        APPEAL_ID,
        decideBody,
        requestFor('tenant-1', REVIEWER),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_appeal_decisions.create).not.toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-appeal-decision-ROLE: a teacher at the appeal school cannot decide it', async () => {
    const prisma = prismaWith({ conflictCheck: { conflict_declared: false } });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
      { role: 'teacher', organization_id: ORG_ID },
    ]);
    const controller = await build(prisma);
    await expect(
      controller.decideAppeal(
        APPEAL_ID,
        decideBody,
        requestFor('tenant-1', REVIEWER),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_appeal_decisions.create).not.toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-appeal-decision-A: a school-A discipline manager decides it', async () => {
    const prisma = prismaWith({ conflictCheck: { conflict_declared: false } });
    const controller = await build(prisma);
    await controller.decideAppeal(
      APPEAL_ID,
      decideBody,
      requestFor('tenant-1', REVIEWER),
    );
    expect(prisma.conduct_appeal_decisions.create).toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-appeal-projection-B: a school-B reader cannot read a school-A appeal projection (404)', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-2' },
    ]);
    const controller = await build(prisma);
    await expect(
      controller.appealProjection(APPEAL_ID, requestFor('tenant-1', REVIEWER)),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_appeal_decisions.findFirst).not.toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-appeal-projection-A: a discipline reader at the appeal school reads it', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: ORG_ID },
    ]);
    const controller = await build(prisma);
    const result = await controller.appealProjection(
      APPEAL_ID,
      requestFor('tenant-1', REVIEWER),
    );
    expect(result.appeal_id).toBe(APPEAL_ID);
  });
});

describe('FR-015 versioned conduct policy (route level)', () => {
  it('FR-015 a policy version is recorded for a school in the caller tenant', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    const result = await controller.createPolicy(
      {
        intent_id: '30000000-0000-4000-8000-00000000000c',
        organization_id: ORG_ID,
        jurisdiction: 'NG-LAG',
        effective_from: '2026-01-01T00:00:00Z',
        appeal_window_days: 14,
      } as never,
      requestFor('tenant-1', REVIEWER),
    );

    expect(result.appeal_window_days).toBe(14);
    expect(prisma.conduct_policy_versions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: ORG_ID,
        }),
      }),
    );
  });

  it('FR-015 a school outside the caller tenant is not found, with no policy write', async () => {
    const prisma = prismaWith({ school: null });
    const controller = await build(prisma);

    await expect(
      controller.createPolicy(
        {
          intent_id: '30000000-0000-4000-8000-00000000000c',
          organization_id: 'org-other',
          jurisdiction: 'NG-LAG',
          effective_from: '2026-01-01T00:00:00Z',
        } as never,
        requestFor('tenant-2', REVIEWER),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_policy_versions.create).not.toHaveBeenCalled();
  });

  it('FR-015 a policy with no appeal window is recorded as unset, never defaulted', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    const result = await controller.createPolicy(
      {
        intent_id: '30000000-0000-4000-8000-00000000000c',
        organization_id: ORG_ID,
        jurisdiction: 'NG-LAG',
        effective_from: '2026-01-01T00:00:00Z',
      } as never,
      requestFor('tenant-1', REVIEWER),
    );

    expect(result.appeal_window_days).toBeNull();
  });

  it('FR-007 / FR-015 a policy records its permitted outcome types, and with none named they stay unset (empty), never defaulted', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    const named = await controller.createPolicy(
      {
        intent_id: '30000000-0000-4000-8000-00000000000c',
        organization_id: ORG_ID,
        jurisdiction: 'NG-LAG',
        effective_from: '2026-01-01T00:00:00Z',
        allowed_outcome_types: ['detention', 'suspension'],
      } as never,
      requestFor('tenant-1', REVIEWER),
    );
    expect(named.allowed_outcome_types).toEqual(['detention', 'suspension']);
    expect(prisma.conduct_policy_versions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          allowed_outcome_types: ['detention', 'suspension'],
        }),
      }),
    );

    const unset = await controller.createPolicy(
      {
        intent_id: '30000000-0000-4000-8000-00000000000c',
        organization_id: ORG_ID,
        jurisdiction: 'NG-LAG',
        effective_from: '2026-01-01T00:00:00Z',
      } as never,
      requestFor('tenant-1', REVIEWER),
    );
    expect(unset.allowed_outcome_types).toEqual([]);
  });
});
