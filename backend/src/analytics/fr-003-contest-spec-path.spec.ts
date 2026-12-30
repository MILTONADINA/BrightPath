import {
  ForbiddenException,
  HttpStatus,
  NotFoundException,
  ParseUUIDPipe,
  RequestMethod,
} from '@nestjs/common';
import {
  HTTP_CODE_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ANALYTICS_CAPABILITY_KEY } from './analytics-capability.guard';
import { LmsAnalyticsIndicatorContestDto } from './dto/participation.dto';
import { ParticipationContestsController } from './participation-contests.controller';
import { ParticipationIndicatorContestsController } from './participation-indicator-contests.controller';

/**
 * FR-003, spec API table: POST /analytics/participation/indicators/:valueId/contests
 * with `{ intent_id, reason }`. The value id comes from the route (ParseUUIDPipe),
 * the capability is analytics.participation.contest.raise, the value is read
 * tenant-scoped and its school (from the stored row) must be covered by the
 * caller, and the existing ParticipationContestsService raises the contest
 * with tenant + school + value predicates. A learner contesting their own value
 * is admitted by the learner row.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '70000000-0000-4000-8000-000000000002';
const VALUE = 'b0000000-0000-4000-8000-000000000001';
const LEARNER = 'a0000000-0000-4000-8000-000000000001';
const TEACHER = '40000000-0000-4000-8000-000000000001';
const INTENT = 'c0000000-0000-4000-8000-000000000001';

function request(userId: string, schools: string[]) {
  return {
    user: { sub: userId, tenant_id: TENANT },
    capabilityGrants: {
      'analytics.participation.contest.raise': {
        tenantWide: false,
        organizationIds: schools,
      },
    },
  };
}

function makePrisma(opts: { value?: boolean; ownLearner?: boolean } = {}) {
  return {
    participation_indicator_values: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.value === false
            ? null
            : { organization_id: SCHOOL, student_id: LEARNER },
        ),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.ownLearner ? { id: LEARNER } : null),
    },
  };
}

function makeController(prisma: ReturnType<typeof makePrisma>) {
  const contests = {
    raiseContest: jest.fn().mockResolvedValue({ contestId: 'contest-1' }),
  };
  const controller = new ParticipationIndicatorContestsController(
    contests as never,
    prisma as never,
  );
  return { controller, contests };
}

describe('FR-003 contest spec path POST /analytics/participation/indicators/:valueId/contests', () => {
  const proto = ParticipationIndicatorContestsController.prototype;

  it('FR-003 is a 201 POST at the spec path under the raise capability', () => {
    expect(
      Reflect.getMetadata(
        PATH_METADATA,
        ParticipationIndicatorContestsController,
      ),
    ).toBe('analytics/participation/indicators');
    expect(Reflect.getMetadata(PATH_METADATA, proto.raise)).toBe(
      ':valueId/contests',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, proto.raise)).toBe(
      RequestMethod.POST,
    );
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, proto.raise)).toBe(
      HttpStatus.CREATED,
    );
    expect(Reflect.getMetadata(ANALYTICS_CAPABILITY_KEY, proto.raise)).toEqual([
      'analytics.participation.contest.raise',
    ]);
    expect(
      Reflect.getMetadata(
        ANALYTICS_CAPABILITY_KEY,
        ParticipationContestsController.prototype.raise,
      ),
    ).toEqual(['analytics.participation.contest.raise']);
  });

  it('FR-003 parses valueId with ParseUUIDPipe', () => {
    const args = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      ParticipationIndicatorContestsController,
      'raise',
    ) as Record<string, { data?: string; pipes?: unknown[] }>;
    const valueArg = Object.values(args).find((arg) => arg.data === 'valueId');
    expect(valueArg?.pipes).toContain(ParseUUIDPipe);
  });

  it('FR-003 validates the body as { intent_id, reason }', async () => {
    const errors = async (body: Record<string, unknown>) =>
      (
        await validate(plainToInstance(LmsAnalyticsIndicatorContestDto, body))
      ).map((e) => e.property);
    expect(
      await errors({ intent_id: INTENT, reason: 'Forum was offline' }),
    ).toEqual([]);
    expect(await errors({ reason: 'x' })).toContain('intent_id');
    expect(await errors({ intent_id: INTENT, reason: '' })).toContain('reason');
    expect(
      await errors({ intent_id: INTENT, reason: 'x'.repeat(2001) }),
    ).toContain('reason');
  });

  it('FR-003 staff covering the school raise through the service with tenant + school + value', async () => {
    const prisma = makePrisma();
    const { controller, contests } = makeController(prisma);
    const result = await controller.raise(
      VALUE,
      { intent_id: INTENT, reason: 'Forum was offline' },
      request(TEACHER, [SCHOOL]) as never,
    );
    expect(result).toEqual({ contestId: 'contest-1' });
    expect(
      prisma.participation_indicator_values.findFirst,
    ).toHaveBeenCalledWith({
      where: { id: VALUE, tenant_id: TENANT },
      select: { organization_id: true, student_id: true },
    });
    expect(contests.raiseContest).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: SCHOOL },
      TEACHER,
      { valueId: VALUE, reason: 'Forum was offline', intentId: INTENT },
    );
  });

  it('FR-003 refuses staff whose grant does not cover the value school', async () => {
    const prisma = makePrisma();
    const { controller, contests } = makeController(prisma);
    await expect(
      controller.raise(
        VALUE,
        { intent_id: INTENT, reason: 'r' },
        request(TEACHER, [OTHER_SCHOOL]) as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(contests.raiseContest).not.toHaveBeenCalled();
  });

  it('FR-003 admits a learner contesting their own value by the learner row', async () => {
    const prisma = makePrisma({ ownLearner: true });
    const { controller, contests } = makeController(prisma);
    await controller.raise(
      VALUE,
      { intent_id: INTENT, reason: 'I posted offline' },
      request(LEARNER, [OTHER_SCHOOL]) as never,
    );
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        profile_id: LEARNER,
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(contests.raiseContest).toHaveBeenCalledTimes(1);
  });

  it('FR-003 answers 404 for a value outside the tenant and reads nothing more', async () => {
    const prisma = makePrisma({ value: false });
    const { controller, contests } = makeController(prisma);
    await expect(
      controller.raise(
        VALUE,
        { intent_id: INTENT, reason: 'r' },
        request(TEACHER, [SCHOOL]) as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(contests.raiseContest).not.toHaveBeenCalled();
  });

  it('FR-003 refuses a caller with no grant before any read', () => {
    const prisma = makePrisma();
    const { controller } = makeController(prisma);
    expect(() =>
      controller.raise(VALUE, { intent_id: INTENT, reason: 'r' }, {
        user: { sub: TEACHER, tenant_id: TENANT },
      } as never),
    ).toThrow(ForbiddenException);
    expect(
      prisma.participation_indicator_values.findFirst,
    ).not.toHaveBeenCalled();
  });
});
