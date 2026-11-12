import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
import {
  DRAFT,
  ACTOR,
  INTENT,
  makePrisma,
  SCOPE,
  TENANT,
} from './timetable-version.spec-helper';

/*
 * FR-005 (BP-BLUEPRINT-0516-001): publication reserves rooms, staff and cohorts for
 * school-local intervals including configured margins in ONE atomic commit, and the
 * no-double-booking rule is a database constraint, not an application check.
 *
 * The constraint and margin arithmetic live in
 * supabase/migrations/20261110175600_timetable_versions_tables.sql
 * (timetable_reservations_no_overlap EXCLUDE USING gist ... WHERE released_at IS NULL)
 * and 20261110175601_timetable_versions_functions.sql (timetable_version_intervals,
 * timetable_version_publish). Those files are outside the backend-only verification
 * mount, so their SQL is proved by the migration-replay suite, not here; this spec
 * proves the backend side: one atomic database call, no application-side reservation,
 * and the 23P01 exclusion violation mapped to the registered conflict code.
 */

const STAFF_ID = '00000000-0000-4000-8000-000000000881';

async function build() {
  const prisma = makePrisma();
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionPublishService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, publish: module.get(TimetableVersionPublishService) };
}

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const body = error.getResponse() as {
      code?: string;
      details?: Record<string, unknown> | null;
    };
    return {
      status: error.getStatus(),
      code: body.code,
      details: body.details,
    };
  }
  return null;
}

const input = { intent_id: INTENT, base_version: 3 };

describe('FR-005 the publish path is one atomic database call and maps 23P01 to TIMETABLE.RESOURCE_CONFLICT', () => {
  it('FR-005 issues exactly one statement and no application-side reservation writes', async () => {
    const { publish, prisma } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: DRAFT }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue({
      id: DRAFT,
      version_no: 2,
      state: 'published',
      period_id: DRAFT,
      school_timezone: 'Africa/Nairobi',
      policy_versions: {},
      source_draft_id: DRAFT,
      supersedes: null,
      validated_at: null,
      validated_by: null,
      published_at: null,
      published_by: null,
    });
    await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    const [strings, ...values] = prisma.$queryRaw.mock.calls[0];
    expect((strings as TemplateStringsArray).join('?')).toContain(
      'public.timetable_version_publish(',
    );
    // the school timezone travels into the function that computes local intervals
    expect(values[values.length - 1]).toBe('Africa/Nairobi');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.timetable_version_slots.createMany).not.toHaveBeenCalled();
  });

  it('FR-005 a staff double-booking names the staff member and returns 409', async () => {
    const { publish, prisma } = await build();
    const message = `ERROR: timetable.resource_conflict kind=staff id=${STAFF_ID}`;
    prisma.$queryRaw.mockRejectedValue(
      Object.assign(
        new Error(`Raw query failed. Code: 23P01. Message: ${message}`),
        {
          code: 'P2010',
          meta: { code: '23P01', message },
        },
      ),
    );
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toEqual({
      status: 409,
      code: ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
      details: { resource_kind: 'staff', resource_id: STAFF_ID },
    });
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
  });

  it('FR-005 a bare constraint violation (raced past the function handler) still maps to the registered conflict', async () => {
    const { publish, prisma } = await build();
    const message =
      'ERROR: conflicting key value violates exclusion constraint "timetable_reservations_no_overlap"';
    prisma.$queryRaw.mockRejectedValue(
      Object.assign(new Error(`Raw query failed. Message: ${message}`), {
        code: 'P2010',
        meta: { code: '23P01', message },
      }),
    );
    const result = await refusal(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input),
    );
    expect(result).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
    });
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
  });
});
