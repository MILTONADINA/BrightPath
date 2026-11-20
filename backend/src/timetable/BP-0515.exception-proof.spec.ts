import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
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

const COHORT = '00000000-0000-4000-8000-000000000c01';
const body = {
  intent_id: INTENT,
  slot_no_a: 1,
  slot_no_b: 2,
  cohort_id: COHORT,
  reason: 'Approved accommodation',
  offering_version_ids: ['00000000-0000-4000-8000-000000000c91'],
  accommodation_version: 1,
  expires_at: '2099-01-31T00:00:00Z',
};
const clash = {
  type: 'class_collision',
  slot_no: 1,
  other_slot_no: 2,
  resource_id: COHORT,
};
const stored = {
  id: 'ex-9',
  version_id: DRAFT,
  slot_no_a: 1,
  slot_no_b: 2,
  resource_id: COHORT,
  reviewer_id: ACTOR,
  policy_version_id: POLICY_ID,
  accommodation_version: 1,
  expires_at: new Date('2099-01-31T00:00:00Z'),
  reason: 'Approved accommodation',
};

async function build(report: unknown[] = [clash]) {
  const prisma = makePrisma();
  prisma.timetable_clash_exceptions.findFirst.mockResolvedValue(null);
  prisma.timetable_versions.findFirst.mockResolvedValue({
    policy_version_id: POLICY_ID,
  });
  prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
  prisma.timetable_clash_exceptions.create.mockResolvedValue(stored);
  prisma.timetable_versions.updateMany.mockResolvedValue({ count: 1 });
  prisma.audit_logs.create.mockResolvedValue({});
  prisma.$queryRaw.mockResolvedValue([{ report }]);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionExceptionService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, service: module.get(TimetableVersionExceptionService) };
}

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) {
      const b = error.getResponse() as { code?: string; details?: unknown };
      return { status: error.getStatus(), code: b.code, details: b.details };
    }
    throw error;
  }
  return null;
}

describe('BP-BLUEPRINT-0515-001 FR-003 collisions are evaluated server side; overlaps are rejected or excepted with a reason', () => {
  it('BP-BLUEPRINT-0515-001 FR-003 the reviewer is the verified principal, never a client-supplied reviewer', async () => {
    const { prisma, service } = await build();
    const spoofed = {
      ...body,
      reviewer_id: 'someone-else',
      role: 'principal',
    } as typeof body;
    await service.record(ACTOR, TENANT, SCOPE, DRAFT, spoofed);
    const data = prisma.timetable_clash_exceptions.create.mock.calls[0][0].data;
    expect(data.reviewer_id).toBe(ACTOR);
    expect(data).not.toHaveProperty('role');
  });

  it('BP-BLUEPRINT-0515-001 FR-003 a rejecting policy refuses the overlap before any collision evaluation or write', async () => {
    const { prisma, service } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      collision_rule: 'reject',
    });
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({
      status: 422,
      code: ErrorCode.TIMETABLE_VALIDATION_FAILED,
      details: { errors: [{ type: 'exceptions_not_allowed' }] },
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0515-001 FR-003 an exception for a different pair than the real collision is rejected', async () => {
    const { prisma, service } = await build([{ ...clash, other_slot_no: 3 }]);
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({ details: { errors: [{ type: 'no_collision' }] } });
    expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0515-001 FR-003 the recorded exception is school scoped and bound to the offering versions and expiry', async () => {
    const { prisma, service } = await build();
    await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    const data = prisma.timetable_clash_exceptions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      offering_versions: body.offering_version_ids,
      expires_at: new Date(body.expires_at),
      reason: body.reason,
    });
  });
});

describe('BP-BLUEPRINT-0515-001 FR-004 an exception made before a policy change cannot be published', () => {
  it('BP-BLUEPRINT-0515-001 FR-004 a draft bound to an older policy refuses the exception as stale and runs no validation', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      policy_version_id: 'older-policy',
    });
    expect(
      await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toEqual({
      status: 409,
      code: ErrorCode.TIMETABLE_POLICY_STALE,
      details: {
        current_policy_version_id: POLICY_ID,
        current_accommodation_version: 1,
      },
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.timetable_clash_exceptions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0515-001 FR-004 a stale refusal leaves the draft and schedule untouched (no state change, no audit row)', async () => {
    const { prisma, service } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      accommodation_version: 5,
    });
    await refusal(service.record(ACTOR, TENANT, SCOPE, DRAFT, body));
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0515-001 FR-004 the stale check reads the policy of the caller tenant and school', async () => {
    const { prisma, service } = await build();
    await service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    expect(
      prisma.timetable_policy_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, organization_id: ORG });
  });
});

describe('BP-BLUEPRINT-0515-001 US-89.2 overlap with and without a valid exception', () => {
  it('BP-BLUEPRINT-0515-001 US-89.2: a reasoned exception for the real collision is recorded by the verified reviewer, a rejecting policy or a stale policy refuses it and nothing is recorded', async () => {
    const ok = await build();
    await ok.service.record(ACTOR, TENANT, SCOPE, DRAFT, body);
    expect(ok.prisma.timetable_clash_exceptions.create).toHaveBeenCalledTimes(
      1,
    );
    expect(
      ok.prisma.timetable_clash_exceptions.create.mock.calls[0][0].data,
    ).toMatchObject({
      reviewer_id: ACTOR,
      reason: body.reason,
      tenant_id: TENANT,
      organization_id: ORG,
    });
    const rejecting = await build();
    rejecting.prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      collision_rule: 'reject',
    });
    expect(
      await refusal(
        rejecting.service.record(ACTOR, TENANT, SCOPE, DRAFT, body),
      ),
    ).toMatchObject({
      status: 422,
      code: ErrorCode.TIMETABLE_VALIDATION_FAILED,
    });
    expect(
      rejecting.prisma.timetable_clash_exceptions.create,
    ).not.toHaveBeenCalled();
    const stale = await build();
    stale.prisma.timetable_versions.findFirst.mockResolvedValue({
      policy_version_id: 'older-policy',
    });
    expect(
      await refusal(stale.service.record(ACTOR, TENANT, SCOPE, DRAFT, body)),
    ).toMatchObject({ status: 409, code: ErrorCode.TIMETABLE_POLICY_STALE });
    expect(
      stale.prisma.timetable_clash_exceptions.create,
    ).not.toHaveBeenCalled();
  });
});
