import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  TIMETABLE_CAPABILITY,
  TIMETABLE_CATALOGUE_OPERATION_ID,
  TIMETABLE_FOUR_OPERATIONS,
} from '../common/capabilities/timetable.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TIMETABLE_CAPABILITY_KEY } from './timetable-capability.guard';
import { TimetableVersionPublishController } from './timetable-version-publish.controller';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
import { TimetableVersionWithdrawController } from './timetable-version-withdraw.controller';
import { TimetableVersionWithdrawService } from './timetable-version-withdraw.service';
import {
  ACTOR,
  DRAFT,
  INTENT,
  makePrisma,
  SCOPE,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

/*
 * FR-017 (BP-TIMETABLE-WITHDRAW-001, BP-BLUEPRINT-0173-R04-AC-001,
 * BP-BLUEPRINT-0513-R04-AC-001): collisions, impossible times and cross-school
 * references cannot bypass validated publication through withdraw/supersede, and the
 * four operation mappings stay independent after a withdrawal.
 *
 * The SQL side (timetable_version_withdraw and timetable_apply_due_withdrawals never
 * insert or promote a version and only null the pointer; supersession happens only in
 * timetable_version_publish after re-validation) lives in
 * supabase/migrations/20261110175601_timetable_versions_functions.sql, outside the
 * backend-only verification mount, and is proved by the migration-replay suite.
 */

const dbRefusal = (token: string) =>
  Object.assign(new Error(`Raw query failed. Message: ERROR: ${token}`), {
    meta: { message: `ERROR: ${token}` },
  });

async function build() {
  const prisma = makePrisma();
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionPublishService,
      TimetableVersionWithdrawService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return {
    prisma,
    publish: module.get(TimetableVersionPublishService),
    withdraw: module.get(TimetableVersionWithdrawService),
  };
}

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const body = error.getResponse() as {
      code?: string;
      details?: { errors?: { type: string }[] } | null;
    };
    return {
      status: error.getStatus(),
      code: body.code,
      details: body.details,
    };
  }
  return null;
}

describe('FR-017 withdraw/supersede has no path around validated publication', () => {
  it('FR-017 a superseding draft with overlap, impossible time and cross-school room is refused with every error exposed', async () => {
    const { publish, prisma } = await build();
    const report = [
      { type: 'cohort_overlap', slot_no: 1 },
      { type: 'impossible_time', slot_no: 2 },
      { type: 'cross_school_room', slot_no: 3 },
    ];
    prisma.$queryRaw
      .mockRejectedValueOnce(dbRefusal('timetable.validation_failed'))
      .mockResolvedValueOnce([{ report }]);
    const result = await refusal(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, {
        intent_id: INTENT,
        base_version: 1,
      }),
    );
    expect(result?.status).toBe(422);
    expect(result?.code).toBe(ErrorCode.TIMETABLE_VALIDATION_FAILED);
    expect(result?.details?.errors?.map((e) => e.type)).toEqual(
      expect.arrayContaining(['impossible_time', 'cross_school_room']),
    );
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
  });

  it('FR-017 a draft that was never deliberately validated cannot supersede', async () => {
    const { publish, prisma } = await build();
    prisma.$queryRaw.mockRejectedValueOnce(
      dbRefusal('timetable.validation_required'),
    );
    const result = await refusal(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, {
        intent_id: INTENT,
        base_version: 1,
      }),
    );
    expect(result).toMatchObject({
      status: 422,
      code: ErrorCode.TIMETABLE_VALIDATION_FAILED,
      details: { errors: [{ type: 'validation_required' }] },
    });
  });

  it('FR-017 withdrawing a version that is not current is refused and publishes nothing', async () => {
    const { withdraw, prisma } = await build();
    prisma.$queryRaw.mockRejectedValueOnce(
      dbRefusal('timetable.not_published'),
    );
    const result = await refusal(
      withdraw.withdraw(ACTOR, TENANT, SCOPE, DRAFT, {
        intent_id: INTENT,
        base_version: 2,
        effective_at: '2026-12-01T08:00:00Z',
        reason: 'attempt to promote a draft',
      }),
    );
    expect(result).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_NOT_PUBLISHED,
    });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    const sql = (
      prisma.$queryRaw.mock.calls[0][0] as TemplateStringsArray
    ).join('?');
    expect(sql).not.toContain('timetable_version_publish');
  });
});

describe('FR-017 the four operation mappings stay independent after a withdrawal', () => {
  it('FR-017 after a successful withdraw the withdraw and publish routes keep their own capabilities and ids', async () => {
    const { withdraw, prisma } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      id: VERSION,
      version_id: VERSION,
      effective_at: new Date('2026-12-01T08:00:00Z'),
      notice_message: null,
      reason: 'closing',
    });
    prisma.timetable_versions.findFirst.mockResolvedValue({
      state: 'withdrawn',
      source_draft_id: null,
    });
    const before = { ...TIMETABLE_CATALOGUE_OPERATION_ID };
    await withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, {
      intent_id: INTENT,
      base_version: 1,
      effective_at: '2026-12-01T08:00:00Z',
      reason: 'closing',
    });
    expect(TIMETABLE_CATALOGUE_OPERATION_ID).toEqual(before);
    expect(
      Reflect.getMetadata(
        TIMETABLE_CAPABILITY_KEY,
        TimetableVersionWithdrawController,
      ),
    ).toBe(TIMETABLE_CAPABILITY.WITHDRAW);
    expect(
      Reflect.getMetadata(
        TIMETABLE_CAPABILITY_KEY,
        TimetableVersionPublishController,
      ),
    ).toBe(TIMETABLE_CAPABILITY.PUBLISH);
    expect(
      new Set(
        TIMETABLE_FOUR_OPERATIONS.map(
          (op) => TIMETABLE_CATALOGUE_OPERATION_ID[op],
        ),
      ).size,
    ).toBe(4);
  });
});
