import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AwardProjectionService } from './award-projection.service';
import { AwardProjectionController } from './award-projection.controller';
import {
  ActivateAwardRuleDto,
  PublishAwardProjectionDto,
} from './dto/award-projection.dto';
import { assertStudentInActorSchool } from './transcript-student-scope.helper';

jest.mock('./grades-read-authorization.helper', () => ({
  assertStudentGradeAccess: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./transcript-student-scope.helper', () => ({
  ...jest.requireActual('./transcript-student-scope.helper'),
  assertStudentInActorSchool: jest.fn().mockResolvedValue(undefined),
  assertCurrentStaffAtStudentSchool: jest.fn().mockResolvedValue(undefined),
}));

/**
 * FR-021 / US-90.11 (BP-BLUEPRINT-0589-001): an award rule states every element; a
 * projection follows the learner's award decision and never a GPA; recognition is
 * published only when the decision is approved and consent is granted, to the rule's
 * audience; a withdrawal withholds the next projection. Exercised through the service
 * and the controller routes.
 */

const TENANT = 'tenant-A';
const ACTOR = 'registrar-1';
const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const OTHER_STUDENT = '4c0f6e2b-3d5a-4b8c-8e9f-2a3b4c5d6e7f';
const INTENT = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const RULE_INTENT = '7a2d3b8f-0c2e-4d7f-9b3a-4e5f60718293';
const DECISION = '8b3e4c9a-1d3f-4e8a-8c4b-5f6071829304';
const CODE = 'honours';

const caller = { userId: ACTOR, roles: ['registrar'] };
const req = {
  user: { sub: ACTOR, tenant_id: TENANT },
  authorizedRoles: ['registrar'],
} as never;

const RULE = {
  id: 'rule-1',
  tenant_id: TENANT,
  award_code: CODE,
  rule_version_no: 1,
  intent_id: RULE_INTENT,
  eligibility: 'approved_award_decision',
  exclusions: 'withdrawn_or_pending',
  ties: 'not_ranked',
  correction: 'linked_correction',
  consent: 'granted_required',
  audience: 'issuer_transcript',
  publication: 'on_approved_decision',
  approved_by: ACTOR,
};

const ruleDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: RULE_INTENT,
    award_code: CODE,
    eligibility: 'approved_award_decision',
    exclusions: 'withdrawn_or_pending',
    ties: 'not_ranked',
    correction: 'linked_correction',
    consent: 'granted_required',
    audience: 'issuer_transcript',
    publication: 'on_approved_decision',
    ...over,
  }) as ActivateAwardRuleDto;

const publishDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: INTENT,
    student_id: STUDENT,
    award_code: CODE,
    ...over,
  }) as PublishAwardProjectionDto;

type Decision = { id: string; status: string; consent: string };

type Opts = {
  rule?: object | null;
  decision?: Decision | null;
  last?: { projection_no: number } | null;
  replay?: { student_id: string; award_code: string } | null;
  list?: object[];
  createError?: unknown;
};

function setup(opts: Opts = {}) {
  const rule = opts.rule === undefined ? RULE : opts.rule;
  const decision: Decision | null =
    opts.decision === undefined
      ? { id: DECISION, status: 'approved', consent: 'granted' }
      : opts.decision;
  const tx = {
    transcript_award_rules: {
      findFirst: jest.fn().mockResolvedValue(rule),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'rule-new', ...data }),
        ),
    },
    transcript_award_projections: {
      findFirst: jest.fn().mockResolvedValue(opts.last ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          opts.createError
            ? Promise.reject(opts.createError)
            : Promise.resolve({ id: 'proj-new', ...data }),
        ),
    },
  };
  const prisma = {
    transcript_award_rules: {
      findFirst: jest
        .fn()
        .mockImplementation(({ orderBy }) =>
          Promise.resolve(orderBy ? rule : null),
        ),
    },
    transcript_award_projections: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
      findMany: jest.fn().mockResolvedValue(opts.list ?? []),
    },
    transcript_award_decisions: {
      findFirst: jest.fn().mockResolvedValue(decision),
    },
    gpa_projections: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ gpa: new Prisma.Decimal('3.5') }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new AwardProjectionService(prisma as never, audit as never);
  const controller = new AwardProjectionController(service);
  return { service, controller, prisma, tx, audit };
}

const refusal = async (
  promise: Promise<unknown>,
): Promise<UnprocessableEntityException> => {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(UnprocessableEntityException);
  return error as UnprocessableEntityException;
};

beforeEach(() => jest.clearAllMocks());

describe('FR-021 / US-90.11 an award rule must state every element', () => {
  it('FR-021 a rule missing the consent element is refused by validation and nothing is stored', async () => {
    const body: Record<string, unknown> = { ...ruleDto() };
    delete body.consent;
    const errors = await validate(plainToInstance(ActivateAwardRuleDto, body));
    expect(errors.map((e) => e.property)).toContain('consent');
  });

  it('FR-021 a rule naming an audience outside the closed list is refused by validation', async () => {
    const errors = await validate(
      plainToInstance(
        ActivateAwardRuleDto,
        ruleDto({ audience: 'public_web' }),
      ),
    );
    expect(errors.map((e) => e.property)).toContain('audience');
  });

  it('FR-021 an accepted rule is stored at version 1 with its audit row in the same transaction', async () => {
    const { controller, tx, audit } = setup({ rule: null });
    await controller.activateRule(ruleDto(), req);
    expect(tx.transcript_award_rules.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        award_code: CODE,
        rule_version_no: 1,
        audience: 'issuer_transcript',
        approved_by: ACTOR,
      }),
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'TranscriptAwardRule' }),
      { tx: expect.anything() },
    );
  });

  it('FR-021 a later activation of the same award is version 2 and never rewrites version 1', async () => {
    const { service, tx } = setup({ rule: RULE });
    await service.activateRule(TENANT, caller, ruleDto());
    expect(
      tx.transcript_award_rules.create.mock.calls[0][0].data,
    ).toMatchObject({ rule_version_no: 2 });
  });
});

describe('FR-021 / US-90.11 an award projection follows the decision, never a GPA', () => {
  it('FR-021 reaching a GPA example publishes nothing: no decision is refused and no GPA is read', async () => {
    const { service, prisma, tx } = setup({ decision: null });
    const error = await refusal(service.publish(TENANT, caller, publishDto()));
    expect(error.getResponse()).toMatchObject({ code: 'AWARD.DECISION.NONE' });
    expect(tx.transcript_award_projections.create).not.toHaveBeenCalled();
    expect(prisma.gpa_projections.findFirst).not.toHaveBeenCalled();
  });

  it('FR-021 a pending decision is withheld under the rule version and never published', async () => {
    const { service, tx } = setup({
      decision: { id: DECISION, status: 'pending', consent: 'granted' },
    });
    await service.publish(TENANT, caller, publishDto());
    expect(
      tx.transcript_award_projections.create.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'withheld',
      withheld_reason: 'no_approved_award',
      published: false,
      rule_version_no: 1,
      decision_id: DECISION,
    });
  });

  it('FR-021 an approved decision without granted consent is withheld with consent_not_granted', async () => {
    const { service, tx } = setup({
      decision: { id: DECISION, status: 'approved', consent: 'not_recorded' },
    });
    await service.publish(TENANT, caller, publishDto());
    expect(
      tx.transcript_award_projections.create.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'withheld',
      withheld_reason: 'consent_not_granted',
      published: false,
    });
  });

  it('FR-021 an approved decision with granted consent is recognised and published to the rule audience only', async () => {
    const { service, tx, audit } = setup();
    await service.publish(TENANT, caller, publishDto());
    expect(
      tx.transcript_award_projections.create.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'recognised',
      withheld_reason: null,
      published: true,
      audience: 'issuer_transcript',
      projection_no: 1,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'TranscriptAwardProjection' }),
      { tx: expect.anything() },
    );
  });

  it('FR-021 a withdrawal after recognition appends a withheld projection and keeps the earlier one', async () => {
    const { service, tx } = setup({
      decision: { id: DECISION, status: 'withdrawn', consent: 'withdrawn' },
      last: { projection_no: 1 },
    });
    await service.publish(TENANT, caller, publishDto());
    expect(
      tx.transcript_award_projections.create.mock.calls[0][0].data,
    ).toMatchObject({
      projection_no: 2,
      outcome: 'withheld',
      published: false,
    });
  });

  it('FR-021 no approved award rule means nothing is published: 422 AWARD.RULE.NOT_CONFIGURED', async () => {
    const { service, tx } = setup({ rule: null });
    const error = await refusal(service.publish(TENANT, caller, publishDto()));
    expect(error.getResponse()).toMatchObject({
      code: 'AWARD.RULE.NOT_CONFIGURED',
    });
    expect(tx.transcript_award_projections.create).not.toHaveBeenCalled();
  });

  it('FR-021 a learner outside the caller school is not found and nothing is written', async () => {
    const { service, tx } = setup();
    (assertStudentInActorSchool as jest.Mock).mockRejectedValueOnce(
      new NotFoundException('Student not found'),
    );
    await expect(
      service.publish(
        TENANT,
        caller,
        publishDto({ student_id: OTHER_STUDENT }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.transcript_award_projections.create).not.toHaveBeenCalled();
  });

  it('FR-021 the same intent replays the stored projection without a write; another learner under it is a 409', async () => {
    const same = setup({
      replay: { student_id: STUDENT, award_code: CODE },
    });
    await same.service.publish(TENANT, caller, publishDto());
    expect(same.tx.transcript_award_projections.create).not.toHaveBeenCalled();

    const other = setup({
      replay: { student_id: OTHER_STUDENT, award_code: CODE },
    });
    await expect(
      other.service.publish(TENANT, caller, publishDto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-021 a concurrent publication that wins the version is an explicit 409, never a mixed row', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { service } = setup({ createError: p2002 });
    await expect(
      service.publish(TENANT, caller, publishDto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-021 route: POST award-projections publishes through the controller', async () => {
    const { controller, tx } = setup();
    await controller.publish(publishDto(), req);
    expect(tx.transcript_award_projections.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ outcome: 'recognised', published: true }),
    });
  });

  it('FR-021 the learner projection list is newest first, at most 100, and 404 when none exists', async () => {
    const { controller, prisma } = setup({ list: [{ id: 'proj-1' }] });
    await expect(controller.list(STUDENT, req)).resolves.toEqual([
      { id: 'proj-1' },
    ]);
    expect(prisma.transcript_award_projections.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT }),
        orderBy: { created_at: 'desc' },
        take: 100,
      }),
    );
    const empty = setup({ list: [] });
    await expect(empty.controller.list(STUDENT, req)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
