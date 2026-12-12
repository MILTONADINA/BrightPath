import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { ConductAllegationDecisionController } from './conduct-allegation-decision.controller';
import { ConductAllegationDecisionService } from './conduct-allegation-decision.service';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import { recordHearingOutcome } from '../disciplinary-hearing-outcome.helper';
import { intakeRequestDigest } from './conduct-intake.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

/**
 * FR-011 / US-60.4 — a hearing decides each allegation separately with reasons
 * under the approved proof standard, a dissent is recorded beside its decision,
 * and finalization waits for every allegation to be decided. Route-level tests
 * drive the real controller and service against a Prisma stub.
 */
const HEARING_ID = '66666666-6666-4666-8666-666666666666';
const INCIDENT_ID = '33333333-3333-4333-8333-333333333333';
const ALLEGATION_ID = '99999999-9999-4999-8999-999999999999';
const OTHER_ALLEGATION_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const INTENT_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ORG_ID = 'org-1';
const DECIDER = 'panel-1';
const HEARING_DATE = new Date('2026-11-12T00:00:00Z');

const dto = (overrides: Record<string, unknown> = {}) => ({
  intent_id: INTENT_ID,
  allegation_id: ALLEGATION_ID,
  decision: 'substantiated',
  reasons: 'Video and two witnesses agree on the shove',
  proof_standard_met: true,
  ...overrides,
});

function requestFor(tenantId: string, sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: tenantId, sub } };
  return req as Request;
}

function prismaWith(opts: {
  hearing?: object | null;
  allegation?: object | null;
  policy?: object | null;
  replay?: object | null;
  allegations?: object[];
  decided?: object[];
  /** Latest decision-maker conflict check; null means no check recorded. */
  conflictCheck?: object | null;
}) {
  const prisma = {
    // CONDUCT-SCOPE: the caller manages/reads discipline at the case school.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'principal', organization_id: ORG_ID }]),
    },
    disciplinary_hearings: {
      findFirst: jest.fn().mockResolvedValue(
        opts.hearing === undefined
          ? {
              id: HEARING_ID,
              incident_id: INCIDENT_ID,
              is_final: false,
              hearing_date: HEARING_DATE,
            }
          : opts.hearing,
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    conduct_allegations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.allegation === undefined
            ? { id: ALLEGATION_ID, organization_id: ORG_ID }
            : opts.allegation,
        ),
      findMany: jest.fn().mockResolvedValue(opts.allegations ?? []),
    },
    conduct_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(
        opts.policy === undefined
          ? {
              id: 'policy-1',
              organization_id: ORG_ID,
              jurisdiction: 'NG-LAG',
              effective_from: new Date('2026-01-01T00:00:00Z'),
              effective_until: null,
              appeal_window_days: 14,
              proof_standard: 'balance_of_probabilities',
            }
          : opts.policy,
      ),
    },
    conduct_hearing_allegation_decisions: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      findMany: jest.fn().mockResolvedValue(opts.decided ?? []),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'dec-1',
        ...data,
      })),
    },
    conduct_conflict_checks: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.conflictCheck === undefined
            ? { conflict_declared: false }
            : opts.conflictCheck,
        ),
    },
    conduct_hearing_receipts: {
      findMany: jest.fn().mockResolvedValue([
        {
          receipt_kind: 'notice_delivered',
          party_role: null,
          accessible: true,
          delivered_on: HEARING_DATE,
        },
        {
          receipt_kind: 'participant_present',
          party_role: 'learner',
          accessible: false,
          delivered_on: null,
        },
        {
          receipt_kind: 'participant_present',
          party_role: 'advocate',
          accessible: false,
          delivered_on: null,
        },
      ]),
    },
    // FR-017: the rights gate resolves the case school through the incident's
    // learner; no safeguarding escalation is recorded on this case.
    behavior_incidents: {
      findFirst: jest.fn().mockResolvedValue({ student_id: 'student-1' }),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: ORG_ID }),
    },
    conduct_protective_measures: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return prisma;
}

async function build(prisma: object) {
  const moduleRef = await Test.createTestingModule({
    controllers: [ConductAllegationDecisionController],
    providers: [
      ConductAllegationDecisionService,
      ConductPolicyVersionService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(ConductAllegationDecisionController);
}

describe('FR-011 reasoned per-allegation decisions (route level)', () => {
  it('FR-011 each allegation gets its own reasoned decision, recorded with an audit row', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    const result = await controller.recordAllegationDecision(
      HEARING_ID,
      dto() as never,
      requestFor('tenant-1', DECIDER),
    );

    expect(result).toEqual({ id: 'dec-1', replayed: false });
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          hearing_id: HEARING_ID,
          allegation_id: ALLEGATION_ID,
          decision: 'substantiated',
          reasons: 'Video and two witnesses agree on the shove',
          proof_standard_met: true,
          policy_version_id: 'policy-1',
          decided_by: DECIDER,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'conduct.allegation.decided' }),
      }),
    );
  });

  it('FR-011 a dissent is recorded beside its decision, never inferred', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    await controller.recordAllegationDecision(
      HEARING_ID,
      dto({ dissent: 'Panel member 2 found the video unclear' }) as never,
      requestFor('tenant-1', DECIDER),
    );

    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          dissent: 'Panel member 2 found the video unclear',
        }),
      }),
    );
  });

  it('FR-011 no approved proof standard in force refuses with POLICY_MISSING and no write', async () => {
    const prisma = prismaWith({
      policy: {
        id: 'policy-1',
        organization_id: ORG_ID,
        jurisdiction: 'NG-LAG',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_until: null,
        appeal_window_days: 14,
        proof_standard: null,
      },
    });
    const controller = await build(prisma);

    await expect(
      controller.recordAllegationDecision(
        HEARING_ID,
        dto() as never,
        requestFor('tenant-1', DECIDER),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 a substantiated decision without the proof standard met is refused', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    await expect(
      controller.recordAllegationDecision(
        HEARING_ID,
        dto({ proof_standard_met: false }) as never,
        requestFor('tenant-1', DECIDER),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 a decision with blank reasons is refused with no write', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    await expect(
      controller.recordAllegationDecision(
        HEARING_ID,
        dto({ reasons: '   ' }) as never,
        requestFor('tenant-1', DECIDER),
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 an allegation outside this hearing incident or tenant is not found', async () => {
    const prisma = prismaWith({ allegation: null });
    const controller = await build(prisma);

    await expect(
      controller.recordAllegationDecision(
        HEARING_ID,
        dto({ allegation_id: OTHER_ALLEGATION_ID }) as never,
        requestFor('tenant-2', DECIDER),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 a final hearing refuses a new allegation decision with 409', async () => {
    const prisma = prismaWith({
      hearing: { id: HEARING_ID, incident_id: INCIDENT_ID, is_final: true },
    });
    const controller = await build(prisma);

    await expect(
      controller.recordAllegationDecision(
        HEARING_ID,
        dto() as never,
        requestFor('tenant-1', DECIDER),
      ),
    ).rejects.toThrow(ConflictException);
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 the same intent with the same request returns the stored decision', async () => {
    const digest = intakeRequestDigest({
      ...dto(),
      hearing_id: HEARING_ID,
      actor_id: DECIDER,
    });
    const prisma = prismaWith({
      replay: { id: 'dec-9', request_digest: digest },
    });
    const controller = await build(prisma);

    const result = await controller.recordAllegationDecision(
      HEARING_ID,
      dto() as never,
      requestFor('tenant-1', DECIDER),
    );

    expect(result).toEqual({ id: 'dec-9', replayed: true });
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 a second decision for the same allegation is a 409 from the unique key', async () => {
    const prisma = prismaWith({});
    prisma.conduct_hearing_allegation_decisions.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const controller = await build(prisma);

    await expect(
      controller.recordAllegationDecision(
        HEARING_ID,
        dto() as never,
        requestFor('tenant-1', DECIDER),
      ),
    ).rejects.toThrow(ConflictException);
  });
});

describe('US-60.4 finalization waits for every allegation decision', () => {
  it('FR-006 absence of the learner is not a waiver: finalization refused without a participation receipt', async () => {
    const prisma = prismaWith({
      allegations: [{ id: ALLEGATION_ID }],
      decided: [{ allegation_id: ALLEGATION_ID }],
    });
    // Notice only: no learner or advocate participation or recorded absence.
    prisma.conduct_hearing_receipts.findMany.mockResolvedValueOnce([
      {
        receipt_kind: 'notice_delivered',
        party_role: null,
        accessible: true,
        delivered_on: HEARING_DATE,
      },
    ]);

    await expect(
      recordHearingOutcome(
        await outcomeService(prisma),
        HEARING_ID,
        'tenant-1',
        {
          decision: 'substantiated',
          notes: 'Learner did not attend',
        },
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
  });

  // The finalization gate runs inside the hearing outcome helper, which the
  // hearing outcome route calls. The real PrismaService token is resolved from
  // the testing module so the helper receives its declared type.
  async function outcomeService(prisma: object): Promise<PrismaService> {
    const moduleRef = await Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    return moduleRef.get(PrismaService);
  }

  it('US-60.4 a hearing with an undecided allegation cannot be finalized by one decision', async () => {
    const prisma = prismaWith({
      allegations: [{ id: ALLEGATION_ID }, { id: OTHER_ALLEGATION_ID }],
      decided: [{ allegation_id: ALLEGATION_ID }],
    });

    await expect(
      recordHearingOutcome(
        await outcomeService(prisma),
        HEARING_ID,
        'tenant-1',
        {
          decision: 'substantiated',
          notes: 'One decision for all',
        },
      ),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(prisma.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
  });

  it('US-60.4 once every allegation is decided, finalization proceeds', async () => {
    const prisma = prismaWith({
      allegations: [{ id: ALLEGATION_ID }],
      decided: [{ allegation_id: ALLEGATION_ID }],
    });

    await recordHearingOutcome(
      await outcomeService(prisma),
      HEARING_ID,
      'tenant-1',
      {
        decision: 'substantiated',
        notes: 'Each allegation decided',
      },
    );

    expect(prisma.disciplinary_hearings.updateMany).toHaveBeenCalledTimes(1);
  });
});

describe('FR-009 / FR-011 decision-maker conflict register (route level)', () => {
  it('FR-009 / FR-011 a decision maker with no conflict check is refused (CONFLICT_UNDECLARED) with no write', async () => {
    const prisma = prismaWith({ conflictCheck: null });
    const controller = await build(prisma);

    await expect(
      controller.recordAllegationDecision(
        HEARING_ID,
        dto() as never,
        requestFor('tenant-1', DECIDER),
      ),
    ).rejects.toMatchObject({
      response: { code: 'CONFLICT_UNDECLARED' },
    });
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-009 / FR-011 a decision maker who declared a conflict is refused (CONFLICT_DECLARED) with no write', async () => {
    const prisma = prismaWith({
      conflictCheck: { conflict_declared: true },
    });
    const controller = await build(prisma);

    await expect(
      controller.recordAllegationDecision(
        HEARING_ID,
        dto() as never,
        requestFor('tenant-1', DECIDER),
      ),
    ).rejects.toMatchObject({
      response: { code: 'CONFLICT_DECLARED' },
    });
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-009 / FR-011 the decision maker check is read for this case, actor and role', async () => {
    const prisma = prismaWith({});
    const controller = await build(prisma);

    await controller.recordAllegationDecision(
      HEARING_ID,
      dto() as never,
      requestFor('tenant-1', DECIDER),
    );

    expect(prisma.conduct_conflict_checks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          behavior_incident_id: INCIDENT_ID,
          person_user_id: DECIDER,
          role: 'decision_maker',
        }),
      }),
    );
  });
});

describe('CONDUCT-SCOPE-allegation-decision (FR-020): case school must be the caller school', () => {
  const call = (controller: Awaited<ReturnType<typeof build>>) =>
    controller.recordAllegationDecision(
      HEARING_ID,
      dto() as never,
      requestFor('tenant-1', DECIDER),
    );
  it('CONDUCT-SCOPE-allegation-decision-B: a school-B discipline manager is refused 404 with no write', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
    ]);
    await expect(call(await build(prisma))).rejects.toThrow(NotFoundException);
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });
  it('CONDUCT-SCOPE-allegation-decision-ROLE: a non-manage role at the case school does not admit', async () => {
    const prisma = prismaWith({});
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
      { role: 'teacher', organization_id: ORG_ID },
    ]);
    await expect(call(await build(prisma))).rejects.toThrow(NotFoundException);
    expect(
      prisma.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
  });
  it('CONDUCT-SCOPE-allegation-decision-A: a school-A discipline manager is allowed', async () => {
    const prisma = prismaWith({});
    await expect(call(await build(prisma))).resolves.toEqual({
      id: 'dec-1',
      replayed: false,
    });
  });
});
