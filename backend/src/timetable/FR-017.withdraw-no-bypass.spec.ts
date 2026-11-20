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
 * supabase/migrations/20261110124354_timetable_versions_functions.sql, outside the
 * backend-only verification mount. NOT_PROVEN here: no test in this mount runs those SQL
 * functions, so the specs below prove call-path and error mapping only, not the no-bypass
 * guarantee itself.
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
  it('FR-017 call-path mapping: a mocked validation_failed refusal is exposed as 422 with every reported error (the SQL no-bypass guarantee is not exercised here)', async () => {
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

  it('FR-017 call-path mapping: a mocked validation_required refusal is exposed as 422 (never-validated enforcement in SQL is not exercised here)', async () => {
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

  it('FR-017 call-path: a mocked not_published refusal maps to 409 and the withdraw call never invokes the publish function', async () => {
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

describe('BP-TIMETABLE-WITHDRAW-001 group (credit only per test title; FR-017 NOT_PROVEN here)', () => {
  const withdrawInput = {
    intent_id: INTENT,
    base_version: 1,
    effective_at: '2026-12-01T08:00:00Z',
    notice_message: 'Rooms change',
    reason: 'closing',
  };

  async function withdrawn(applied: boolean) {
    const ctx = await build();
    ctx.prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    ctx.prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      id: VERSION,
      version_id: VERSION,
      effective_at: new Date(withdrawInput.effective_at),
      notice_message: withdrawInput.notice_message,
      reason: 'closing',
    });
    ctx.prisma.timetable_versions.findFirst
      .mockResolvedValueOnce({
        state: applied ? 'withdrawn' : 'published',
        source_draft_id: DRAFT,
      })
      .mockResolvedValueOnce({ id: DRAFT });
    return ctx;
  }

  it('BP-TIMETABLE-WITHDRAW-001 FR-016: withdraw records one fact at the explicit effective time with notice, keeps the draft and publishes nothing', async () => {
    const { withdraw, prisma } = await withdrawn(false);
    const view = await withdraw.withdraw(
      ACTOR,
      TENANT,
      SCOPE,
      VERSION,
      withdrawInput,
    );
    expect(view).toMatchObject({
      fact_id: VERSION,
      effective_at: '2026-12-01T08:00:00.000Z',
      notice_message: 'Rooms change',
      applied: false,
      draft_retained: true,
    });
    const args = prisma.$queryRaw.mock.calls[0].slice(1);
    expect(args).toContain(INTENT);
    expect(args).toContainEqual(new Date('2026-12-01T08:00:00Z'));
    const sql = (
      prisma.$queryRaw.mock.calls[0][0] as TemplateStringsArray
    ).join('?');
    expect(sql).toContain('timetable_version_withdraw(');
    expect(sql).not.toContain('timetable_version_publish');
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
  });

  it('BP-TIMETABLE-WITHDRAW-001 FR-016: a notice shorter than the policy is refused and nothing is read back', async () => {
    const { withdraw, prisma } = await build();
    prisma.$queryRaw.mockRejectedValueOnce(
      dbRefusal('timetable.notice_too_short'),
    );
    const result = await refusal(
      withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, withdrawInput),
    );
    expect(result?.status).toBe(422);
    expect(prisma.timetable_withdrawals.findFirst).not.toHaveBeenCalled();
  });

  it('BP-TIMETABLE-WITHDRAW-001 FR-017 (row NOT_PROVEN: SQL no-bypass outside the backend mount) call-path mapping: mocked validation refusals are exposed with their errors, nothing is read back, and the four operation ids stay distinct', async () => {
    const { publish, prisma } = await build();
    prisma.$queryRaw
      .mockRejectedValueOnce(dbRefusal('timetable.validation_failed'))
      .mockResolvedValueOnce([
        {
          report: [
            { type: 'room_collision', slot_no: 1 },
            { type: 'impossible_time', slot_no: 2 },
            { type: 'cross_school_room', slot_no: 3 },
          ],
        },
      ]);
    const failed = await refusal(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, {
        intent_id: INTENT,
        base_version: 1,
      }),
    );
    expect(failed?.code).toBe(ErrorCode.TIMETABLE_VALIDATION_FAILED);
    expect(failed?.details?.errors?.map((e) => e.type)).toEqual([
      'room_collision',
      'impossible_time',
      'cross_school_room',
    ]);
    prisma.$queryRaw.mockRejectedValueOnce(
      dbRefusal('timetable.validation_required'),
    );
    expect(
      (
        await refusal(
          publish.publish(ACTOR, TENANT, SCOPE, DRAFT, {
            intent_id: INTENT,
            base_version: 1,
          }),
        )
      )?.details?.errors?.[0].type,
    ).toBe('validation_required');
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
    expect(
      new Set(
        TIMETABLE_FOUR_OPERATIONS.map(
          (op) => TIMETABLE_CATALOGUE_OPERATION_ID[op],
        ),
      ).size,
    ).toBe(4);
  });

  it('BP-TIMETABLE-WITHDRAW-001 US-89.7: a withdrawal keeps the draft, never promotes a version and leaves the withdraw and publish capabilities separate', async () => {
    const { withdraw, prisma } = await withdrawn(true);
    const view = await withdraw.withdraw(
      ACTOR,
      TENANT,
      SCOPE,
      VERSION,
      withdrawInput,
    );
    expect(view).toMatchObject({ applied: true, draft_retained: true });
    expect(
      (
        prisma.timetable_versions.findFirst.mock.calls[1][0] as {
          where: { state: unknown };
        }
      ).where.state,
    ).toEqual({ in: ['draft', 'validated'] });
    expect(
      Reflect.getMetadata(
        TIMETABLE_CAPABILITY_KEY,
        TimetableVersionWithdrawController,
      ),
    ).not.toBe(
      Reflect.getMetadata(
        TIMETABLE_CAPABILITY_KEY,
        TimetableVersionPublishController,
      ),
    );
    const refused = await build();
    refused.prisma.$queryRaw.mockRejectedValueOnce(
      dbRefusal('timetable.not_published'),
    );
    expect(
      (
        await refusal(
          refused.withdraw.withdraw(ACTOR, TENANT, SCOPE, DRAFT, withdrawInput),
        )
      )?.code,
    ).toBe(ErrorCode.TIMETABLE_NOT_PUBLISHED);
  });
});
