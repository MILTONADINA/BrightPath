import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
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
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, publish: module.get(TimetableVersionPublishService) };
}

const dbRefusal = (token: string) =>
  Object.assign(new Error(`Raw query failed. ERROR: ${token}`), {
    meta: { message: `ERROR: ${token}` },
  });

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const b = error.getResponse() as { code?: string; details?: unknown };
    return { status: error.getStatus(), code: b.code, details: b.details };
  }
  return null;
}

const sqlOf = (call: unknown[]) => (call[0] as string[]).join('?');
const input = { intent_id: INTENT, base_version: 4 };

describe('BP-BLUEPRINT-0516-001 FR-005 publication reserves rooms, staff and cohorts in one atomic commit', () => {
  // NOT_PROVEN for US-89.3 'never double-book': the exclusion constraint lives in
  // supabase/migrations (outside the backend-only mount); $queryRaw is scripted, so this
  // proves only the single atomic call and the mapping of a database resource-conflict
  // refusal to 409.
  it('BP-BLUEPRINT-0516-001 FR-005 maps a database resource-conflict refusal on the second of two concurrent publish calls to 409 and issues one atomic call each', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ id: VERSION }])
      .mockRejectedValueOnce(
        dbRefusal(
          'timetable.resource_conflict kind=staff id=22222222-2222-4222-8222-222222222222',
        ),
      );
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    const [winner, loser] = await Promise.all([
      refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
      refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ]);
    expect(winner).toBeNull();
    expect(loser).toEqual({
      status: 409,
      code: ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
      details: {
        resource_kind: 'staff',
        resource_id: '22222222-2222-4222-8222-222222222222',
      },
    });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    for (const call of prisma.$queryRaw.mock.calls) {
      expect(sqlOf(call)).toContain('timetable_version_publish(');
    }
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0516-001 FR-005 the exclusion constraint name maps to a resource conflict, while an unrecognised raw error is rethrown and never invented as one', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(
      Object.assign(new Error('exclusion violation'), { code: '23P01' }),
    );
    // A bare 23P01 with no recognisable text is not invented as a refusal.
    await expect(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input),
    ).rejects.toThrow('exclusion violation');
    prisma.$queryRaw.mockRejectedValue(
      new Error(
        'violates exclusion constraint timetable_reservations_no_overlap',
      ),
    );
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({
      status: 409,
      code: ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
    });
  });
});

describe('BP-BLUEPRINT-0516-001 FR-006 a changed version conflicts, a venue correction supersedes, deliveries are independent', () => {
  it('BP-BLUEPRINT-0516-001 FR-006 a resource conflict preserves the previous publication: no version is read back or written', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(dbRefusal('timetable.policy_stale'));
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({ status: 409, code: ErrorCode.TIMETABLE_POLICY_STALE });
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0516-001 FR-006 a venue correction is a new version number that names the superseded version and keeps its own id', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: 'v-correction' }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue({
      ...PUBLISHED_ROW,
      id: 'v-correction',
      version_no: 2,
      supersedes: VERSION,
    });
    const view = await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    expect(view.id).toBe('v-correction');
    expect(view.id).not.toBe(VERSION);
    expect(view.provenance.supersedes).toBe(VERSION);
    expect(
      prisma.timetable_versions.findFirstOrThrow.mock.calls[0][0].where,
    ).toMatchObject({
      id: 'v-correction',
      tenant_id: TENANT,
      organization_id: ORG,
    });
  });

  it('BP-BLUEPRINT-0516-001 FR-006 each recipient has an independent delivery state: a failed delivery does not change the publication', async () => {
    const { prisma, publish } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({ id: VERSION });
    prisma.timetable_deliveries.findMany.mockResolvedValue([
      {
        id: 'd1',
        recipient_id: 'r1',
        state: 'delivered',
        attempt_count: 1,
        last_failure_code: null,
        updated_at: new Date(),
      },
      {
        id: 'd2',
        recipient_id: 'r2',
        state: 'failed',
        attempt_count: 3,
        last_failure_code: 'PUSH_UNREACHABLE',
        updated_at: new Date(),
      },
    ]);
    const page = await publish.deliveries(ACTOR, TENANT, SCOPE, VERSION, {});
    expect(page.data.map((d) => [d.recipient_id, d.state])).toEqual([
      ['r1', 'delivered'],
      ['r2', 'failed'],
    ]);
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});

describe('BP-TIMETABLE-PUBLISH-001 FR-011 publish promotes exactly one validated draft with provenance', () => {
  it('BP-TIMETABLE-PUBLISH-001 FR-011 the base version and intent reach the atomic function so a concurrent edit cannot also publish', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, {
      intent_id: INTENT,
      base_version: 9,
    });
    expect(prisma.$queryRaw.mock.calls[0].slice(1)).toEqual([
      TENANT,
      ORG,
      DRAFT,
      ACTOR,
      INTENT,
      9,
      'Africa/Nairobi',
    ]);
  });

  it('BP-TIMETABLE-PUBLISH-001 FR-011 a lost response replayed with the same intent returns the identical single published version', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    const a = await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    const b = await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    expect(b).toEqual(a);
    expect(a.provenance).toMatchObject({
      draft_version_id: DRAFT,
      validated_by: ACTOR,
      published_by: ACTOR,
    });
  });

  it('BP-TIMETABLE-PUBLISH-001 FR-011 the same intent used for a different publication is refused, not republished', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(dbRefusal('timetable.intent_conflict'));
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({
      status: 409,
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
  });
});

describe('BP-TIMETABLE-PUBLISH-001 FR-012 invalid schedules preserve the published version and need deliberate validated publication', () => {
  it('BP-TIMETABLE-PUBLISH-001 FR-012 overlapping terms, impossible local time and a cross-school room are all exposed and nothing is published', async () => {
    const { prisma, publish } = await build();
    const report = [
      { type: 'overlapping_terms' },
      { type: 'impossible_local_time', slot_no: 2 },
      { type: 'cross_school', kind: 'room', slot_no: 3 },
    ];
    prisma.$queryRaw
      .mockRejectedValueOnce(dbRefusal('timetable.validation_failed'))
      .mockResolvedValueOnce([{ report }]);
    const failed = await refusal(
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input),
    );
    expect(failed).toMatchObject({
      status: 422,
      code: ErrorCode.TIMETABLE_VALIDATION_FAILED,
      details: { errors: report },
    });
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
  });

  it('BP-TIMETABLE-PUBLISH-001 FR-012 a concurrent collision found at publish time is a resource conflict that keeps the current version', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockRejectedValue(
      dbRefusal(
        'timetable.resource_conflict kind=room id=33333333-3333-4333-8333-333333333333',
      ),
    );
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({
      status: 409,
      details: { resource_kind: 'room' },
    });
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();
  });

  it('BP-TIMETABLE-PUBLISH-001 FR-012 publish is independent of draft, view and withdraw: it touches only the publish function', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    const sql = sqlOf(prisma.$queryRaw.mock.calls[0]);
    expect(sql).toContain('timetable_version_publish(');
    expect(sql).not.toContain('timetable_version_withdraw');
    expect(prisma.timetable_version_slots.deleteMany).not.toHaveBeenCalled();
    expect(prisma.timetable_version_slots.createMany).not.toHaveBeenCalled();
    expect(prisma.timetable_withdrawals.findFirst).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0516-001 US-89.3 (row NOT_PROVEN: winner fixed by mock order; SQL exclusion constraint outside the backend mount) simultaneous reservations never double-book', () => {
  it('BP-BLUEPRINT-0516-001 US-89.3 (row NOT_PROVEN, call path only): of two simultaneous publishers exactly one commits and the other gets a resource conflict with no second version read back', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ id: VERSION }])
      .mockRejectedValueOnce(
        dbRefusal('timetable.resource_conflict kind=staff id=s-1'),
      );
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    const results = await Promise.allSettled([
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input),
      publish.publish(ACTOR, TENANT, SCOPE, DRAFT, {
        intent_id: '00000000-0000-4000-8000-0000000000f9',
        base_version: 4,
      }),
    ]);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
    const loser = results[1] as PromiseRejectedResult;
    expect((loser.reason as HttpException).getStatus()).toBe(409);
    expect(
      ((loser.reason as HttpException).getResponse() as { code: string }).code,
    ).toBe(ErrorCode.TIMETABLE_RESOURCE_CONFLICT);
    expect(prisma.timetable_versions.findFirstOrThrow).toHaveBeenCalledTimes(1);
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
  });
  it('BP-BLUEPRINT-0516-001 US-89.3 NOT_PROVEN (409 mapping only; simultaneous double-booking rests on the SQL exclusion constraint and two concurrent sessions, see the enclosing title) a publish refused only because another published version holds the resource returns 409 TIMETABLE.RESOURCE_CONFLICT naming it, while a draft with any other error stays 422 with every error', async () => {
    const held = [
      {
        type: 'published_collision',
        resource_kind: 'room',
        resource_id: '33333333-3333-4333-8333-333333333333',
        slot_no: 1,
      },
      {
        type: 'published_collision',
        resource_kind: 'staff',
        resource_id: '22222222-2222-4222-8222-222222222222',
        slot_no: 1,
      },
    ];
    const { prisma, publish } = await build();
    prisma.$queryRaw
      .mockRejectedValueOnce(dbRefusal('timetable.validation_failed'))
      .mockResolvedValueOnce([{ report: held }]);
    expect(
      await refusal(publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toEqual({
      status: 409,
      code: ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
      details: {
        resource_kind: 'room',
        resource_id: '33333333-3333-4333-8333-333333333333',
      },
    });
    expect(sqlOf(prisma.$queryRaw.mock.calls[1])).toContain(
      'timetable_version_validate(',
    );
    expect(prisma.timetable_versions.findFirstOrThrow).not.toHaveBeenCalled();

    const mixed = [...held, { type: 'impossible_local_time', slot_no: 2 }];
    const other = await build();
    other.prisma.$queryRaw
      .mockRejectedValueOnce(dbRefusal('timetable.validation_failed'))
      .mockResolvedValueOnce([{ report: mixed }]);
    expect(
      await refusal(other.publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toEqual({
      status: 422,
      code: ErrorCode.TIMETABLE_VALIDATION_FAILED,
      details: { errors: mixed },
    });
  });
});

describe('BP-TIMETABLE-PUBLISH-001 US-89.5 and FR-011 scenarios exposed as one story', () => {
  it('BP-TIMETABLE-PUBLISH-001 US-89.5: a lost response replays to the one published version, an invalid draft is refused with its errors and publish touches only its own function', async () => {
    const { prisma, publish } = await build();
    prisma.$queryRaw.mockResolvedValue([{ id: VERSION }]);
    prisma.timetable_versions.findFirstOrThrow.mockResolvedValue(PUBLISHED_ROW);
    const first = await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    const replay = await publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input);
    expect(replay).toEqual(first);
    for (const call of prisma.$queryRaw.mock.calls) {
      expect(sqlOf(call)).toContain('timetable_version_publish(');
      expect(sqlOf(call)).not.toContain('timetable_version_withdraw');
    }
    const bad = await build();
    bad.prisma.$queryRaw
      .mockRejectedValueOnce(dbRefusal('timetable.validation_failed'))
      .mockResolvedValueOnce([{ report: [{ type: 'impossible_local_time' }] }]);
    expect(
      await refusal(bad.publish.publish(ACTOR, TENANT, SCOPE, DRAFT, input)),
    ).toMatchObject({
      status: 422,
      details: { errors: [{ type: 'impossible_local_time' }] },
    });
    expect(bad.prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
  });
});
