import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AcademicStandingAppealService } from './academic-standing-appeal.service';
import { AcademicStandingAppealController } from './academic-standing-appeal.controller';
import {
  DecideStandingAppealDto,
  FileStandingAppealDto,
} from './dto/academic-standing-appeal.dto';
import { assertCurrentStaffAtStudentSchool } from './transcript-student-scope.helper';

jest.mock('./transcript-student-scope.helper', () => ({
  assertCurrentStaffAtStudentSchool: jest.fn().mockResolvedValue(undefined),
}));

/**
 * FR-028 (BP-BLUEPRINT-0594-001): an appeal is admitted only for the current permitted
 * identity, with a recorded exception when late and never approved by the decider; a
 * conflicted reviewer is refused; the outcome is reasoned and immutable; the school
 * predicate applies to every write. Exercised through the controller and the service.
 */

const TENANT = 'tenant-A';
const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const DECISION = '9d4f5e6a-2b3c-4d5e-8f70-1a2b3c4d5e6f';
const APPEAL = 'ae5f6a7b-3c4d-4e5f-9a81-2b3c4d5e6f70';
const FILE_INTENT = 'bf6a7b8c-4d5e-4f60-8b92-3c4d5e6f7081';
const OUTCOME_INTENT = 'c07b8c9d-5e6f-4071-8ca3-4d5e6f708192';
const FILER = 'registrar-1';
const DECIDER = 'principal-1';
const REVIEWER = 'dos-1';
const FUTURE = '2999-01-01T00:00:00.000Z';
const PAST = '2020-01-01T00:00:00.000Z';

const req = (userId: string) =>
  ({
    user: { sub: userId, tenant_id: TENANT },
    authorizedRoles: ['registrar'],
  }) as never;

const fileDto = (over: Record<string, unknown> = {}) =>
  ({ intent_id: FILE_INTENT, ...over }) as FileStandingAppealDto;
const outcomeDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: OUTCOME_INTENT,
    outcome: 'overturned',
    reason: 'Evidence was not considered at the decision',
    ...over,
  }) as DecideStandingAppealDto;

type Opts = {
  deadline?: string;
  filing?: Record<string, unknown> | null;
  replay?: Record<string, unknown> | null;
  inScope?: boolean;
  createError?: unknown;
};

function setup(opts: Opts = {}) {
  (assertCurrentStaffAtStudentSchool as jest.Mock).mockImplementation(() =>
    opts.inScope === false
      ? Promise.reject(new NotFoundException('Student not found'))
      : Promise.resolve(undefined),
  );
  const decision = {
    id: DECISION,
    tenant_id: TENANT,
    student_id: STUDENT,
    decided_by: DECIDER,
    appeal_deadline: new Date(opts.deadline ?? FUTURE),
  };
  const filing =
    opts.filing === undefined
      ? {
          id: APPEAL,
          tenant_id: TENANT,
          kind: 'filed',
          student_id: STUDENT,
          decision_id: DECISION,
          actor_id: FILER,
        }
      : opts.filing;
  const tx = {
    academic_standing_appeals: {
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          opts.createError
            ? Promise.reject(opts.createError)
            : Promise.resolve({ id: 'row-new', ...data }),
        ),
    },
  };
  const prisma = {
    academic_standing_decisions: {
      findFirst: jest.fn().mockResolvedValue(decision),
    },
    academic_standing_appeals: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }) =>
          Promise.resolve(
            where.kind === 'filed' && where.id ? filing : (opts.replay ?? null),
          ),
        ),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new AcademicStandingAppealService(
    prisma as never,
    audit as never,
  );
  const controller = new AcademicStandingAppealController(service);
  return { controller, service, prisma, tx, audit };
}

const coded = async (promise: Promise<unknown>) => {
  const error = await promise.catch((e: unknown) => e);
  return error as { getResponse(): unknown };
};

beforeEach(() => jest.clearAllMocks());

describe('FR-028 an appeal is filed only by the permitted identity, on time or with a recorded exception', () => {
  it('FR-028 an appeal filed before the deadline is admitted with no exception recorded', async () => {
    const { controller, tx, audit } = setup();
    await controller.file(DECISION, fileDto(), req(FILER));
    expect(
      tx.academic_standing_appeals.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'filed',
      filed_after_deadline: false,
      deadline_exception_reason: null,
      actor_id: FILER,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'AcademicStandingAppeal' }),
      { tx: expect.anything() },
    );
  });

  it('FR-028 a late appeal with no exception is refused 422 and nothing is written', async () => {
    const { controller, tx } = setup({ deadline: PAST });
    const error = await coded(controller.file(DECISION, fileDto(), req(FILER)));
    expect(error.getResponse()).toMatchObject({
      code: 'STANDING.APPEAL.DEADLINE_PASSED',
    });
    expect(tx.academic_standing_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-028 a late exception claimed by the decider is a conflict, not an approval', async () => {
    const { controller, tx } = setup({ deadline: PAST });
    const error = await coded(
      controller.file(
        DECISION,
        fileDto({ deadline_exception_reason: 'sick leave' }),
        req(DECIDER),
      ),
    );
    expect(error.getResponse()).toMatchObject({
      code: 'APPEAL.EXCEPTION.CONFLICT',
    });
    expect(tx.academic_standing_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-028 a late appeal with an exception filed by another actor is admitted and the reason is kept', async () => {
    const { controller, tx } = setup({ deadline: PAST });
    await controller.file(
      DECISION,
      fileDto({
        deadline_exception_reason: 'medical certificate arrived late',
      }),
      req(FILER),
    );
    expect(
      tx.academic_standing_appeals.create.mock.calls[0][0].data,
    ).toMatchObject({
      filed_after_deadline: true,
      deadline_exception_reason: 'medical certificate arrived late',
    });
  });

  it('FR-028 a learner outside the caller school is not found and no appeal is written', async () => {
    const { controller, tx } = setup({ inScope: false });
    await expect(
      controller.file(DECISION, fileDto(), req(FILER)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.academic_standing_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-028 a second appeal on the same decision is refused 409 by the database uniqueness', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { controller } = setup({ createError: p2002 });
    await expect(
      controller.file(DECISION, fileDto(), req(FILER)),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-028 a blank exception reason is refused by validation', async () => {
    const errors = await validate(
      plainToInstance(FileStandingAppealDto, {
        intent_id: FILE_INTENT,
        deadline_exception_reason: '',
      }),
    );
    expect(errors.map((e) => e.property)).toContain(
      'deadline_exception_reason',
    );
  });
});

describe('FR-028 the outcome is reasoned, by an independent reviewer, and immutable', () => {
  it('FR-028 a reviewer who filed the appeal cannot record its outcome', async () => {
    const { controller, tx } = setup();
    const error = await coded(
      controller.decide(APPEAL, outcomeDto(), req(FILER)),
    );
    expect(error.getResponse()).toMatchObject({
      code: 'APPEAL.REVIEWER.CONFLICT',
    });
    expect(tx.academic_standing_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-028 the decider cannot record the outcome of their own decision', async () => {
    const { controller, tx } = setup();
    const error = await coded(
      controller.decide(APPEAL, outcomeDto(), req(DECIDER)),
    );
    expect(error.getResponse()).toMatchObject({
      code: 'APPEAL.REVIEWER.CONFLICT',
    });
    expect(tx.academic_standing_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-028 an independent reviewer records a reasoned outcome with its actor and audit row', async () => {
    const { controller, tx, audit } = setup();
    await controller.decide(APPEAL, outcomeDto(), req(REVIEWER));
    expect(
      tx.academic_standing_appeals.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'outcome',
      appeal_id: APPEAL,
      outcome: 'overturned',
      reason: 'Evidence was not considered at the decision',
      actor_id: REVIEWER,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'AcademicStandingAppealOutcome',
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-028 a second outcome for the same appeal is refused 409 and the first stands', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { controller } = setup({ createError: p2002 });
    await expect(
      controller.decide(APPEAL, outcomeDto(), req(REVIEWER)),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-028 an outcome with no reason is refused by validation', async () => {
    const errors = await validate(
      plainToInstance(DecideStandingAppealDto, {
        intent_id: OUTCOME_INTENT,
        outcome: 'upheld',
        reason: '',
      }),
    );
    expect(errors.map((e) => e.property)).toContain('reason');
  });

  it('FR-028 an unknown outcome value is refused by validation', async () => {
    const errors = await validate(
      plainToInstance(DecideStandingAppealDto, {
        intent_id: OUTCOME_INTENT,
        outcome: 'withdrawn',
        reason: 'text',
      }),
    );
    expect(errors.map((e) => e.property)).toContain('outcome');
  });

  it('FR-028 replaying the same outcome intent returns the stored row without a write', async () => {
    const stored = { id: 'out-1', kind: 'outcome', appeal_id: APPEAL };
    const { controller, tx } = setup({ replay: stored });
    await expect(
      controller.decide(APPEAL, outcomeDto(), req(REVIEWER)),
    ).resolves.toEqual(stored);
    expect(tx.academic_standing_appeals.create).not.toHaveBeenCalled();
  });

  it('FR-028 an appeal that is not found is a 404 and no outcome is written', async () => {
    const { service, tx } = setup({ filing: null });
    await expect(
      service.decide(
        TENANT,
        { userId: REVIEWER, roles: [] },
        APPEAL,
        outcomeDto(),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.academic_standing_appeals.create).not.toHaveBeenCalled();
  });
});
