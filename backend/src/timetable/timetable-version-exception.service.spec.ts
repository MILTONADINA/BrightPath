import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionExceptionService } from './timetable-version-exception.service';
import {
  ACTOR,
  DRAFT,
  INTENT,
  makePrisma,
  ORG,
  POLICY,
  POLICY_ID,
  SCOPE,
  TENANT,
} from './timetable-version.spec-helper';

const COHORT = '00000000-0000-4000-8000-000000000501';
const body = {
  intent_id: INTENT,
  slot_no_a: 1,
  slot_no_b: 2,
  cohort_id: COHORT,
  reason: 'Approved accommodation',
  offering_version_ids: ['00000000-0000-4000-8000-000000000901'],
  accommodation_version: 1,
  expires_at: '2099-01-31T00:00:00Z',
};
const collision = [
  {
    type: 'class_collision',
    slot_no: 1,
    other_slot_no: 2,
    resource_id: COHORT,
  },
];
const stored = {
  id: 'ex-1',
  version_id: DRAFT,
  slot_no_a: 1,
  slot_no_b: 2,
  resource_id: COHORT,
  reviewer_id: ACTOR,
  policy_version_id: POLICY_ID,
  accommodation_version: 1,
  expires_at: new Date('2099-01-31T00:00:00Z'),
  reason: 'Approved accommodation',
  offering_versions: body.offering_version_ids,
};

async function build() {
  const prisma = makePrisma();
  prisma.timetable_clash_exceptions.findFirst.mockResolvedValue(null);
  prisma.timetable_versions.findFirst.mockResolvedValue({
    policy_version_id: POLICY_ID,
  });
  prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
  prisma.timetable_clash_exceptions.create.mockResolvedValue(stored);
  prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
  prisma.audit_logs.create.mockResolvedValue({});
  prisma.$queryRaw.mockResolvedValue([{ report: collision }]);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionExceptionService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, service: module.get(TimetableVersionExceptionService) };
}

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) {
      const b = error.getResponse() as {
        code?: string;
        details?: Record<string, unknown>;
      };
      return { status: error.getStatus(), code: b.code, details: b.details };
    }
    throw error;
  }
  return null;
};

describe('FR-003 / US-89.2 collisions are evaluated by NestJS: a reasoned exception is recorded or the overlap is rejected', () => {
  it('FR-003 records an exception with reviewer, reason, offering versions, policy binding and expiry, with its audit row in one transaction', async () => {
    const { prisma, service } = await build();
    const view = await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    expect(view).toMatchObject({
      id: 'ex-1',
      reviewer_id: ACTOR,
      policy_version_id: POLICY_ID,
      accommodation_version: 1,
      expires_at: '2099-01-31T00:00:00.000Z',
      cohort_id: COHORT,
    });
    const data = prisma.timetable_clash_exceptions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: DRAFT,
      reviewer_id: ACTOR,
      reason: 'Approved accommodation',
      offering_versions: body.offering_version_ids,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'timetable.exception_recorded',
      tenant_id: TENANT,
      school_id: ORG,
    });
    // the exception changes validation, so the draft returns to draft
    expect(
      prisma.timetable_versions.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ state: 'draft' });
  });

  // Feature 15 FR-002/FR-003: the chained fact is appended inside the same
  // transaction callback, ids only; its failure fails the transaction.
  it('FR-003 appends one chained MUTATION fact in the exception transaction, without the reason', async () => {
    const { prisma, service } = await build();
    await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    expect(prisma.audit_facts.create).toHaveBeenCalledTimes(1);
    const fact = prisma.audit_facts.create.mock.calls[0][0].data;
    expect(fact).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      fact_class: 'MUTATION',
      catalogue_operation_id: 'timetable.version.exception_record',
      intent_id: INTENT,
      principal_id: ACTOR,
      target_ref: 'timetable_clash_exceptions:ex-1',
    });
    expect(
      JSON.stringify(fact, (_k, v: unknown) =>
        typeof v === 'bigint' ? v.toString() : v,
      ),
    ).not.toContain(body.reason);
  });

  it('FR-003 fails the exception transaction when the chained fact write fails', async () => {
    const { prisma, service } = await build();
    prisma.audit_facts.create.mockRejectedValue(new Error('injected'));
    await expect(
      service.record(ACTOR, TENANT, SCOPE, DRAFT, body),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_WRITE_FAILED });
  });

  it('FR-003 rejects the overlap when there is no collision to excuse', async () => {
    const { prisma, service } = await build();
    prisma.$queryRaw.mockResolvedValue([{ report: [] }]);
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({
      status: 422,
      code: ErrorCode.TIMETABLE_VALIDATION_FAILED,
      details: { errors: [{ type: 'no_collision' }] },
    });
    expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
  });

  it('FR-003 a policy that does not allow exceptions grants none, whoever asks', async () => {
    const { prisma, service } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      collision_rule: 'reject',
    });
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({
      status: 422,
      details: { errors: [{ type: 'exceptions_not_allowed' }] },
    });
    expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
  });

  it('FR-003 an expiry in the past or unordered slots are refused', async () => {
    const { service } = await build();
    expect(
      await refusal(
        service.record(ACTOR, TENANT, SCOPE, DRAFT, {
          ...body,
          expires_at: '2020-01-01T00:00:00Z',
        }),
      ),
    ).toMatchObject({
      status: 422,
      details: { errors: [{ type: 'exception_invalid' }] },
    });
    expect(
      await refusal(
        service.record(ACTOR, TENANT, SCOPE, DRAFT, {
          ...body,
          slot_no_a: 2,
          slot_no_b: 1,
        }),
      ),
    ).toMatchObject({ status: 422 });
  });

  it('FR-003 a draft outside the caller school is not found', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({ status: 404 });
    expect(
      prisma.timetable_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
    });
  });
});

describe('FR-004 / US-89.2 an exception drafted before a policy change is refused as stale', () => {
  it('FR-004 refuses when the offering or accommodation policy changed after the draft, naming the current versions', async () => {
    const { prisma, service } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      id: 'policy-2',
      version_no: 2,
      accommodation_version: 2,
    });
    const result = await refusal(
      service.record(ACTOR, TENANT, SCOPE, DRAFT, body),
    );
    expect(result).toEqual({
      status: 409,
      code: ErrorCode.TIMETABLE_POLICY_STALE,
      details: {
        current_policy_version_id: 'policy-2',
        current_accommodation_version: 2,
      },
    });
    expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
  });

  it('FR-004 an exception made under an old accommodation version is stale even when the policy row is the same', async () => {
    const { prisma, service } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      accommodation_version: 2,
    });
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_POLICY_STALE,
    });
  });

  it('FR-004 a school with no configured policy refuses to record any exception', async () => {
    const { prisma, service } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(null);
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_POLICY_NOT_CONFIGURED,
    });
  });
});

describe('FR-018 exception intents are idempotent', () => {
  it('FR-018 the same intent and request replays the recorded exception without writing again', async () => {
    const { prisma, service } = await build();
    prisma.timetable_clash_exceptions.findFirst.mockResolvedValue(stored);
    const view = await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    expect(view.id).toBe('ex-1');
    expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
  });

  it('FR-018 the same intent with a different request is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const { prisma, service } = await build();
    prisma.timetable_clash_exceptions.findFirst.mockResolvedValue({
      ...stored,
      reason: 'Other',
    });
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({
      status: 409,
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('FR-018 a lost race on the intent returns the winner', async () => {
    const { prisma, service } = await build();
    const unique = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    prisma.timetable_clash_exceptions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored);
    prisma.$transaction.mockRejectedValue(unique);
    const view = await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    expect(view.id).toBe('ex-1');
  });

  it('FR-018 a unique violation with no winner is an idempotency conflict', async () => {
    const { prisma, service } = await build();
    const unique = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    prisma.$transaction.mockRejectedValue(unique);
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({ status: 409 });
  });

  it('FR-018 any other storage error propagates', async () => {
    const { prisma, service } = await build();
    prisma.$transaction.mockRejectedValue(new Error('down'));
    await expect(
      service.record(ACTOR, TENANT, SCOPE, DRAFT, body),
    ).rejects.toThrow('down');
  });
});
