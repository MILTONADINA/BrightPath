import { HttpException, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
import { TimetableVersionWithdrawService } from './timetable-version-withdraw.service';
import {
  ACTOR,
  DRAFT,
  INTENT,
  makePrisma,
  ORG,
  PUBLISHED_ROW,
  SCOPE,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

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

/** A refusal raised by a timetable database function, as Prisma surfaces it. */
const dbRefusal = (token: string) =>
  Object.assign(
    new Error(`Raw query failed. Code: P0001. Message: ERROR: ${token}`),
    {
      meta: { message: `ERROR: ${token}` },
    },
  );

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) {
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
    throw error;
  }
  return null;
};

const input = { intent_id: INTENT, base_version: 1 };

describe('FR-011 / US-89.5 publish promotes exactly one validated draft with provenance', () => {
  it('FR-011 calls the atomic function with the draft, actor, intent, revision and school timezone and returns the provenance', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    const view = await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    const values = prisma.$queryRaw.mock.calls[0].slice(1);
    expect(values).toEqual([
      TENANT,
      ORG,
      DRAFT,
      ACTOR,
      INTENT,
      1,
      'Africa/Nairobi',
    ]);
    expect(view).toMatchObject({
      id: VERSION,
      version_no: 1,
      state: 'published',
      provenance: {
        draft_version_id: DRAFT,
        validated_by: ACTOR,
        published_by: ACTOR,
        published_at: '2026-09-02T09:00:00.000Z',
      },
    });
    expect(
      prisma.timetable_versions.findFirstOrThrow.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
    });
  });

  it('FR-011 a lost response retried with the same intent returns the same version (replay)', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    const first = await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    const again = await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    expect(again.id).toBe(first.id);
    expect(prisma.$queryRaw.mock.calls[1].slice(5, 6)).toEqual([INTENT]);
  });

  it('US-89.5 a concurrent edit, a removed assignment or a wrong period each leave the published version in place', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValueOnce(dbRefusal('timetable.stale_base'));
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_VERSION_CONFLICT,
    });
    prisma.$queryRaw.mockRejectedValueOnce(
      dbRefusal('timetable.validation_failed'),
    );
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        report: [
          {
            type: 'removed_assignment',
            slot_no: 2,
            reason: 'teacher_not_assigned',
          },
          { type: 'wrong_period', slot_no: 3 },
        ],
      },
    ]);
    const failed = await refusal(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input),
    );
    expect(failed).toMatchObject({
      status: 422,
      code: ErrorCode.TIMETABLE_VALIDATION_FAILED,
    });
    expect(failed?.details?.errors).toEqual([
      {
        type: 'removed_assignment',
        slot_no: 2,
        reason: 'teacher_not_assigned',
      },
      { type: 'wrong_period', slot_no: 3 },
    ]);
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
  });
});

describe('FR-012 / FR-017 publish needs deliberate validated publication', () => {
  it('FR-012 an unvalidated draft is refused with validation_required, not published', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(
      dbRefusal('timetable.validation_required'),
    );
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({
      status: 422,
      code: ErrorCode.TIMETABLE_VALIDATION_FAILED,
      details: { errors: [{ type: 'validation_required' }] },
    });
  });

  it('FR-017 a non-draft source (a published version) cannot be published again or used to supersede', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(dbRefusal('timetable.not_a_draft'));
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, VERSION, input)),
    ).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_NOT_A_DRAFT,
    });
  });

  it('FR-017 withdraw has no path to publish or supersede: it only calls the withdraw function', async () => {
    const { prisma, withdraw } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: 'fact-1' }]);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      id: 'fact-1',
      version_id: VERSION,
      effective_at: new Date('2026-11-20T09:00:00Z'),
      notice_message: null,
      reason: 'Wrong venue list',
    });
    prisma.timetable_versions.findFirst.mockResolvedValueOnce({
      state: 'published',
      source_draft_id: DRAFT,
    });
    prisma.timetable_versions.findFirst.mockResolvedValueOnce({ id: DRAFT });
    await withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, {
      intent_id: INTENT,
      base_version: 1,
      effective_at: '2026-11-20T09:00:00Z',
      reason: 'Wrong venue list',
    });
    const sql = (prisma.$queryRaw.mock.calls[0][0] as string[]).join('?');
    expect(sql).toContain('timetable_version_withdraw');
    expect(sql).not.toContain('timetable_version_publish');
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
  });
});

describe('FR-005 / FR-006 reservation conflicts name the resource and preserve the previous publication', () => {
  it('FR-005 the exclusion constraint result names the resource kind and id', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(
      dbRefusal(
        'timetable.resource_conflict kind=room id=11111111-1111-4111-8111-111111111111',
      ),
    );
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toEqual({
      status: 409,
      code: ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
      details: {
        resource_kind: 'room',
        resource_id: '11111111-1111-4111-8111-111111111111',
      },
    });
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
  });

  it('FR-005 a raw exclusion violation without our token still maps to a resource conflict', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(
      new Error(
        'conflicting key value violates exclusion constraint "timetable_reservations_no_overlap"',
      ),
    );
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
    });
  });

  it('FR-006 a changed policy or calendar version is an explicit conflict', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(dbRefusal('timetable.policy_stale'));
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_POLICY_STALE,
    });
  });

  it('FR-006 a venue correction publishes a new version that records what it superseded', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: 'v2' }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue({
      ...PUBLISHED_ROW,
      id: 'v2',
      version_no: 2,
      supersedes: VERSION,
    });
    const view = await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    expect(view.version_no).toBe(2);
    expect(view.provenance).toMatchObject({ supersedes: VERSION });
  });

  it('FR-006 lists per-recipient delivery states, independently of publication, at most 100 per page', async () => {
    const { prisma, publish } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({ id: VERSION });
    const rows = Array.from({ length: 3 }, (_, i) => ({
      id: `d${i}`,
      recipient_id: `r${i}`,
      state: i === 1 ? 'failed' : 'queued',
      attempt_count: i,
      last_failure_code: null,
      updated_at: new Date(),
    }));
    prisma.timetable_deliveries.findMany.mockResolvedValue(rows);
    const page = await publish.deliveries(ACTOR, TENANT, SCOPE, VERSION, {
      limit: 2,
    });
    expect(page.data.map((d) => d.state)).toEqual(['queued', 'failed']);
    expect(page.meta).toEqual({ limit: 2, hasMore: true, nextCursor: 'd1' });
    expect(prisma.timetable_deliveries.findMany.mock.calls[0][0]).toMatchObject(
      {
        take: 3,
        where: { tenant_id: TENANT, organization_id: ORG, version_id: VERSION },
      },
    );
    const capped = await publish.deliveries(ACTOR, TENANT, SCOPE, VERSION, {
      limit: 500,
    });
    expect(capped.meta.limit).toBe(100);
  });

  it('FR-006 a delivery list for a draft or foreign version is not found', async () => {
    const { prisma, publish } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    expect(
      await refusal(publish.deliveries(ACTOR, TENANT, SCOPE, DRAFT, {})),
    ).toMatchObject({ status: 404 });
    expect(
      prisma.timetable_versions.findFirst.mock.calls[0][0].where.state,
    ).toEqual({
      in: ['published', 'superseded', 'withdrawn'],
    });
  });
});

describe('FR-018 one logical intent per publish and withdraw', () => {
  it('FR-018 an intent reused for a different publication is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(dbRefusal('timetable.intent_conflict'));
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({
      status: 409,
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('FR-018 an error that is not a refusal is rethrown, never invented as one', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(new Error('connection reset'));
    await expect(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input),
    ).rejects.toThrow('connection reset');
  });

  it('FR-018 emits aggregate signals with outcome labels only, never names or schedules', async () => {
    const { prisma, publish } = await build();
    const logs: string[] = [];
    const spy = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((message: unknown) => {
        logs.push(String(message));
      });
    prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    spy.mockRestore();
    const line = logs.find((l) => l.includes('timetable_publish_total'));
    expect(JSON.parse(line ?? '{}')).toEqual({
      metric: 'timetable_publish_total',
      value: 1,
      labels: { outcome: 'ok' },
    });
    expect(line).not.toContain(DRAFT);
  });
});

describe('FR-016 / US-89.7 withdrawal records an immutable fact, keeps the draft and refuses short notice', () => {
  const body = {
    intent_id: INTENT,
    base_version: 1,
    effective_at: '2026-11-20T09:00:00Z',
    notice_message: 'Term timetable replaced',
    reason: 'Wrong venue list',
  };
  const fact = {
    id: 'fact-1',
    version_id: VERSION,
    effective_at: new Date('2026-11-20T09:00:00Z'),
    notice_message: 'Term timetable replaced',
    reason: 'Wrong venue list',
  };

  it('FR-016 returns the withdrawal fact and reports the draft as retained', async () => {
    const { prisma, withdraw } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: 'fact-1' }]);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue(fact);
    prisma.timetable_versions.findFirst.mockResolvedValueOnce({
      state: 'published',
      source_draft_id: DRAFT,
    });
    prisma.timetable_versions.findFirst.mockResolvedValueOnce({ id: DRAFT });
    const view = await withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, body);
    expect(view).toEqual({
      fact_id: 'fact-1',
      version_id: VERSION,
      kind: 'withdraw',
      effective_at: '2026-11-20T09:00:00.000Z',
      notice_message: 'Term timetable replaced',
      reason: 'Wrong venue list',
      applied: false,
      draft_retained: true,
    });
    expect(
      prisma.timetable_versions.findFirst.mock.calls[1][0].where.state,
    ).toEqual({
      in: ['draft', 'validated'],
    });
  });

  it('FR-016 an immediate withdrawal reports applied; a version with no source draft reports none retained', async () => {
    const { prisma, withdraw } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: 'fact-1' }]);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue(fact);
    prisma.timetable_versions.findFirst.mockResolvedValue({
      state: 'withdrawn',
      source_draft_id: null,
    });
    const view = await withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, body);
    expect(view).toMatchObject({ applied: true, draft_retained: false });
  });

  it('FR-016 an effective time earlier than the policy notice is refused', async () => {
    const { prisma, withdraw } = await build();
    prisma.$queryRaw.mockRejectedValue(dbRefusal('timetable.notice_too_short'));
    expect(
      await refusal(withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, body)),
    ).toMatchObject({
      status: 422,
      details: { errors: [{ type: 'notice_too_short' }] },
    });
  });

  it('US-89.7 withdrawing a version that is not the current publication is refused', async () => {
    const { prisma, withdraw } = await build();
    prisma.$queryRaw.mockRejectedValue(dbRefusal('timetable.not_published'));
    expect(
      await refusal(withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, body)),
    ).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_NOT_PUBLISHED,
    });
  });

  it('FR-016 a missing fact or version after the call is reported as not found', async () => {
    const { prisma, withdraw } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: 'fact-1' }]);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue(null);
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    expect(
      await refusal(withdraw.withdraw(ACTOR, TENANT, SCOPE, VERSION, body)),
    ).toMatchObject({ status: 404 });
  });
});
