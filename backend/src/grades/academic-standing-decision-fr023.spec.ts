import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AcademicStandingDecisionService } from './academic-standing-decision.service';
import { CreateStandingDecisionDto } from './dto/academic-standing-decision.dto';
import { assertCurrentStaffAtStudentSchool } from './transcript-student-scope.helper';

/**
 * FR-023 / US-90.12 (BP-BLUEPRINT-0590-001): academic standing is a reasoned, versioned,
 * appealable decision by an authorized actor, never a GPA band. Exercised through the
 * service (tenant + school predicates, in-transaction audit, intent idempotency) and the DTO.
 */

jest.mock('./grades-read-authorization.helper', () => ({
  assertStudentGradeAccess: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./transcript-student-scope.helper', () => ({
  ...jest.requireActual('./transcript-student-scope.helper'),
  assertCurrentStaffAtStudentSchool: jest.fn().mockResolvedValue(undefined),
}));

const TENANT = 'tenant-A';
const ACTOR = 'registrar-1';
const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const INTENT = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const NOTICE = '2026-11-01T09:00:00.000Z';
const APPEAL = '2026-11-15T09:00:00.000Z';
const DECISION_ID = '7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';

const caller = { userId: ACTOR, roles: ['registrar'] };

const decisionDto = (over: Partial<CreateStandingDecisionDto> = {}) =>
  ({
    intent_id: INTENT,
    student_id: STUDENT,
    standing_code: 'probation',
    programme_rule_ref: 'BSc-2026-rule-4',
    evidence_ref: 'senate-minute-2026-10-30',
    reason: 'Two consecutive terms below the programme minimum',
    notice_issued_at: NOTICE,
    appeal_deadline: APPEAL,
    ...over,
  }) as CreateStandingDecisionDto;

function setup(opts: { last?: number | null; replay?: object | null } = {}) {
  const created = jest.fn().mockImplementation(({ data }) =>
    Promise.resolve({
      id: DECISION_ID,
      decided_at: new Date(APPEAL),
      ...data,
    }),
  );
  const tx = {
    academic_standing_decisions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.last === undefined || opts.last === null
            ? null
            : { decision_no: opts.last },
        ),
      create: created,
    },
  };
  const prisma = {
    academic_standing_decisions: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.intent_id) return Promise.resolve(opts.replay ?? null);
        return Promise.resolve(null);
      }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    service: new AcademicStandingDecisionService(
      prisma as never,
      audit as never,
    ),
    prisma,
    tx,
    created,
    audit,
  };
}

describe('FR-023 academic standing decisions are reasoned, versioned and never GPA-derived', () => {
  beforeEach(() => {
    jest.mocked(assertCurrentStaffAtStudentSchool).mockResolvedValue(undefined);
  });

  it('FR-023 records a decision with rule, evidence, reason, notice and appeal deadline in the write transaction', async () => {
    const { service, created, tx, audit } = setup({ last: 2 });
    const row = await service.decide(TENANT, caller, decisionDto());
    expect(created).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        student_id: STUDENT,
        intent_id: INTENT,
        decision_no: 3,
        standing_code: 'probation',
        programme_rule_ref: 'BSc-2026-rule-4',
        evidence_ref: 'senate-minute-2026-10-30',
        reason: 'Two consecutive terms below the programme minimum',
        decided_by: ACTOR,
      }),
    });
    expect(tx.academic_standing_decisions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, student_id: STUDENT },
        orderBy: { decision_no: 'desc' },
      }),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'CREATE',
        resourceType: 'AcademicStandingDecision',
        resourceId: DECISION_ID,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
    expect(row.decision_no).toBe(3);
  });

  it('FR-023 starts the decision sequence at 1 for a learner with no decision', async () => {
    const { service, created } = setup({ last: null });
    await service.decide(TENANT, caller, decisionDto());
    expect(created).toHaveBeenCalledWith({
      data: expect.objectContaining({ decision_no: 1 }),
    });
  });

  it('FR-023 applies the school predicate before any decision is written', async () => {
    const { service, created } = setup();
    jest
      .mocked(assertCurrentStaffAtStudentSchool)
      .mockRejectedValueOnce(new ForbiddenException('out of school scope'));
    await expect(
      service.decide(TENANT, caller, decisionDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(assertCurrentStaffAtStudentSchool).toHaveBeenCalledWith(
      expect.anything(),
      TENANT,
      caller,
      STUDENT,
    );
    expect(created).not.toHaveBeenCalled();
  });

  it('FR-023 refuses an appeal deadline that does not fall after the notice, writing nothing', async () => {
    const { service, created } = setup();
    const error = await service
      .decide(TENANT, caller, decisionDto({ appeal_deadline: NOTICE }))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(created).not.toHaveBeenCalled();
  });

  it('FR-023 replays the same intent idempotently and refuses the same intent with a different decision', async () => {
    const existing = {
      id: DECISION_ID,
      student_id: STUDENT,
      standing_code: 'probation',
      programme_rule_ref: 'BSc-2026-rule-4',
      evidence_ref: 'senate-minute-2026-10-30',
      reason: 'Two consecutive terms below the programme minimum',
      notice_issued_at: new Date(NOTICE),
      appeal_deadline: new Date(APPEAL),
    };
    const replayed = setup({ replay: existing });
    await expect(
      replayed.service.decide(TENANT, caller, decisionDto()),
    ).resolves.toBe(existing);
    expect(replayed.created).not.toHaveBeenCalled();

    const conflicting = setup({ replay: existing });
    await expect(
      conflicting.service.decide(
        TENANT,
        caller,
        decisionDto({ standing_code: 'discontinuation' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-023 a concurrent decision on the same learner conflicts instead of duplicating a version', async () => {
    // Both replay lookups find nothing; the transaction loses the decision_no race (P2002).
    const raced = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: '5.0.0',
    });
    const prisma = {
      academic_standing_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn().mockRejectedValue(raced),
    };
    const service = new AcademicStandingDecisionService(
      prisma as never,
      { logAwait: jest.fn() } as never,
    );
    await expect(
      service.decide(TENANT, caller, decisionDto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-023 projects only the minimum standing fields of the latest decision (no GPA, no support data)', async () => {
    const { service, prisma } = setup();
    prisma.academic_standing_decisions.findFirst = jest.fn().mockResolvedValue({
      id: DECISION_ID,
      student_id: STUDENT,
      standing_code: 'reduced_load',
      decided_at: new Date(APPEAL),
      cumulative_gpa: 1.2,
      reason: 'private reasoning',
    });
    const projection = await service.latestProjection(TENANT, caller, STUDENT);
    expect(prisma.academic_standing_decisions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, student_id: STUDENT },
        orderBy: { decision_no: 'desc' },
      }),
    );
    expect(projection).toEqual({
      student_id: STUDENT,
      academic_standing: 'reduced_load',
      decision_id: DECISION_ID,
      effective_at: APPEAL,
    });
  });

  it('FR-023 reports a learner with no decision as not found, never a GPA-derived standing', async () => {
    const { service } = setup();
    const error = await service
      .latestProjection(TENANT, caller, STUDENT)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotFoundException);
  });

  it('FR-023 DTO refuses a standing code outside the closed decision set and a blank reason', async () => {
    const bad = plainToInstance(CreateStandingDecisionDto, {
      ...decisionDto(),
      standing_code: 'probation_by_gpa',
      reason: '',
    });
    const errors = await validate(bad);
    const fields = errors.map((e) => e.property);
    expect(fields).toEqual(expect.arrayContaining(['standing_code', 'reason']));
  });
});
