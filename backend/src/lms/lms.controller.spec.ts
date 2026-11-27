import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { LmsForumLifecycleController } from './lms-forum-lifecycle.controller';
import { LmsAssignmentsController } from './lms-assignments.controller';
import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { LmsController } from './lms.controller';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { lastValueFrom, of } from 'rxjs';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { hashCapability } from '../common/graph-lms-video-provider-policy-helper';
import {
  LmsVideoContractInterceptor,
  LmsVideoContractPipe,
  findLmsVideoContractViolations,
} from './lms-video-contract.guard';
import { persistJoinGrant } from './video/lms-video-join.helper';

describe('LmsController', () => {
  let controller: LmsController;
  let materialsQuery: { listDetailed: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsController],
      providers: [
        {
          provide: LmsMaterialsQueryService,
          useValue: { listDetailed: jest.fn() },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LmsController>(LmsController);
    materialsQuery = module.get(LmsMaterialsQueryService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getMaterialsDetailed', () => {
    it('should delegate to the query service and return its result', async () => {
      const rows = [{ id: 'm1', title: 'Intro' }];
      materialsQuery.listDetailed.mockResolvedValue(rows);

      const req: any = {
        tenantId: 't1',
        user: { sub: 'u1' },
        userRoles: ['admin'],
      };
      const result = await controller.getMaterialsDetailed(req, {
        classId: 'class-1',
        limit: 25,
        after: 'cur-1',
      });

      expect(result).toBe(rows);
      expect(materialsQuery.listDetailed).toHaveBeenCalledWith({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['admin'],
        classId: 'class-1',
        limit: 25,
        after: 'cur-1',
      });
    });

    it('refuses (403) when no tenantId, with no service call', async () => {
      const req: any = { tenantId: undefined };
      await expect(controller.getMaterialsDetailed(req)).rejects.toThrow(
        ForbiddenException,
      );
      expect(materialsQuery.listDetailed).not.toHaveBeenCalled();
    });

    it('refuses (401) a request with no actor, before querying', async () => {
      const req: any = { tenantId: 't1', user: undefined };
      await expect(controller.getMaterialsDetailed(req)).rejects.toThrow(
        'Authenticated actor required',
      );
      expect(materialsQuery.listDetailed).not.toHaveBeenCalled();
    });

    it('should default userRoles to [] and pass undefined classId', async () => {
      materialsQuery.listDetailed.mockResolvedValue([]);
      const req: any = { tenantId: 't1', user: { sub: 'u1' } };
      await controller.getMaterialsDetailed(req);
      expect(materialsQuery.listDetailed).toHaveBeenCalledWith({
        tenantId: 't1',
        userId: 'u1',
        userRoles: [],
        classId: undefined,
        limit: 100,
        after: undefined,
      });
    });

    // Regression: a query failure must PROPAGATE, not be laundered into a 200
    // with an empty body. Swallowing it made the student portal's ErrorState +
    // retry unreachable and bypassed the shared client's 5xx toast, so an
    // outage was indistinguishable from "no materials published".
    it('should rethrow when the query service throws (never a 200 [])', async () => {
      const boom = new Error('DB failed');
      materialsQuery.listDetailed.mockRejectedValue(boom);
      const req: any = {
        tenantId: 't1',
        user: { sub: 'u1' },
        userRoles: ['student'],
      };
      await expect(controller.getMaterialsDetailed(req)).rejects.toThrow(
        'DB failed',
      );
    });
  });
});

describe('BPB-LMS-CONTENT D3 server primitives', () => {
  const guardWith = (rows: unknown[]) =>
    new LmsCapabilityGuard(new Reflector(), {
      lms_capability_profile: { findMany: jest.fn().mockResolvedValue(rows) },
    } as never);
  const callRoute = (
    guard: LmsCapabilityGuard,
    controller: { prototype: Record<string, unknown> },
    handler: string,
  ) =>
    guard.canActivate({
      getHandler: () => controller.prototype[handler],
      getClass: () => controller,
      switchToHttp: () => ({
        getRequest: () => ({ user: { tenant_id: 't1' } }),
      }),
    } as never);
  const profileRow = (capability: string) => ({
    capability,
    enabled: true,
    outcome_id: 'OUT-1',
  });

  it('BP-BLUEPRINT-0625-AC-001: Enable LMS materials while quizzes, recording and analytics stay unapproved', async () => {
    const guard = guardWith([profileRow('materials')]);
    await expect(
      callRoute(guard, LmsController, 'getMaterialsDetailed'),
    ).resolves.toBe(true);
    // quiz/assignment creation, discussion and the provider/analytics capabilities stay denied
    await expect(
      callRoute(guard, LmsAssignmentsController, 'create'),
    ).rejects.toMatchObject({
      status: 404,
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
    await expect(
      callRoute(guard, LmsForumLifecycleController, 'create'),
    ).rejects.toMatchObject({ status: 404 });
    class RecordingStart {
      start() {}
    }
    class AnalyticsFeed {
      feed() {}
    }
    RequireLmsCapability('provider')(RecordingStart);
    RequireLmsCapability('analytics')(AnalyticsFeed);
    await expect(
      callRoute(guard, RecordingStart, 'start'),
    ).rejects.toMatchObject({ status: 404 });
    await expect(callRoute(guard, AnalyticsFeed, 'feed')).rejects.toMatchObject(
      { status: 404 },
    );
  });

  it('BP-BLUEPRINT-0626-AC-001: Select a university taxonomy with no approved online-learning outcomes', async () => {
    // the tenant is a university: the guard reads only the projection, so no rows means no operation
    const none = guardWith([]);
    await expect(
      callRoute(none, LmsController, 'getMaterialsDetailed'),
    ).rejects.toMatchObject({
      status: 404,
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
    await expect(
      callRoute(none, LmsAssignmentsController, 'create'),
    ).rejects.toMatchObject({ status: 404 });
    // adding an approved outcome enables exactly the named operation and no neighbour
    const approved = guardWith([profileRow('discussion')]);
    await expect(
      callRoute(approved, LmsForumLifecycleController, 'create'),
    ).resolves.toBe(true);
    await expect(
      callRoute(approved, LmsController, 'getMaterialsDetailed'),
    ).rejects.toMatchObject({ status: 404 });
  });
});

// ---------------------------------------------------------------------------
// Feature 72 (BPB-LMS-VIDEO-PROVIDER) D3 anchor, FR-005 / US-72.5: the
// opaque-identity contract primitives applied to the course-material
// serializer output and a timetable row, and the hashed join capability.
// Written, not run (owner order 2026-11-10).
// ---------------------------------------------------------------------------

const V72_JOIN_PASSWORD = 'p4ss-secret-77';
const V72_SIGNED_RECORDING =
  'https://storage.example.test/rec/lesson.mp4?X-Amz-Signature=deadbeef&X-Amz-Expires=600';

async function v72Serialize(subject: string, body: unknown): Promise<unknown> {
  const handler: CallHandler = { handle: () => of(body) };
  return lastValueFrom(
    new LmsVideoContractInterceptor(subject).intercept(
      {} as ExecutionContext,
      handler,
    ),
  );
}

function v72Rejection(error: unknown) {
  expect(error).toBeInstanceOf(DomainException);
  const domain = error as DomainException;
  expect(domain.code).toBe(ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED);
  return domain;
}

describe('BPB-LMS-VIDEO-PROVIDER D3 server primitives', () => {
  it('BP-BLUEPRINT-0667-AC-001: Serialize course or timetable records containing join secrets or raw recording URLs', async () => {
    // Given a course record carrying a provider join password and a raw
    // recording storage URL, as the materials query would return it.
    const query = { listDetailed: jest.fn() };
    const controller = new LmsController(query as never);
    query.listDetailed.mockResolvedValue({
      data: [
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          title: 'Live algebra lesson',
          material_type: 'video',
          join_password: V72_JOIN_PASSWORD,
          external_url: V72_SIGNED_RECORDING,
        },
      ],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    });
    const body = await controller.getMaterialsDetailed(
      {
        tenantId: '11111111-1111-4111-8111-111111111111',
        user: { sub: '44444444-4444-4444-8444-444444444444' },
        userRoles: ['teacher'],
      } as never,
      {},
    );

    // When the serializer contract validation runs, it rejects both ...
    const courseError = v72Rejection(
      await v72Serialize('course_material', body).catch((e: unknown) => e),
    );
    const courseDetails = courseError.details as {
      subject: string;
      violations: { path: string; reason: string }[];
    };
    expect(courseDetails.subject).toBe('course_material');
    expect(courseDetails.violations).toEqual(
      expect.arrayContaining([
        { path: '$.data[0].join_password', reason: 'forbidden_key' },
        { path: '$.data[0].external_url', reason: 'secret_url' },
      ]),
    );
    // ... without ever echoing the secret.
    const echoed = JSON.stringify({
      message: courseError.message,
      details: courseError.details,
    });
    expect(echoed).not.toContain(V72_JOIN_PASSWORD);
    expect(echoed).not.toContain('deadbeef');

    // A timetable record carrying the same is rejected on the way in.
    const timetableEntry = {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      day_of_week: 1,
      period_number: 2,
      room: 'Lab 3',
      notes: 'https://meet.example.test/j/123?pwd=leaked',
      recording_url: 'https://cdn.example.test/raw/recording.mp4',
    };
    let thrown: unknown;
    try {
      new LmsVideoContractPipe('timetable_entry').transform(timetableEntry);
    } catch (error) {
      thrown = error;
    }
    const timetableError = v72Rejection(thrown);
    expect(
      (timetableError.details as { violations: { path: string }[] }).violations
        .map((v) => v.path)
        .sort(),
    ).toEqual(['$.notes', '$.recording_url'].sort());

    // In favour of opaque provider identities, which pass unchanged; a
    // reference key that holds a locator is itself rejected.
    const opaque = {
      data: [
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          title: 'Live algebra lesson',
          video_lesson_ref: 'lesson_5f2c9a0e1b7d',
          recording_ref: 'rec_ref_00000001',
          external_url: 'https://www.example.test/reading-list',
        },
      ],
    };
    await expect(v72Serialize('course_material', opaque)).resolves.toBe(opaque);
    expect(
      findLmsVideoContractViolations({
        video_lesson_ref: 'https://meet.example.test/j/1',
      }),
    ).toEqual([{ path: '$.video_lesson_ref', reason: 'not_opaque' }]);

    // Authorized users obtain an exact short-lived capability through NestJS,
    // never a stored secret: only the capability hash is persisted.
    const created: Record<string, unknown>[] = [];
    const prisma = {
      lms_join_grants: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          created.push(data);
          return { id: 'grant-1' };
        }),
      },
    };
    (prisma as Record<string, unknown>).$transaction = jest.fn(
      async (fn: (tx: unknown) => unknown) => fn(prisma),
    );
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const issuedAt = new Date('2026-11-20T06:00:00.000Z');
    const handoffToken = 'sbx_hof_one-time-handoff-token';
    await persistJoinGrant(prisma as never, audit as never, {
      tenantId: '11111111-1111-4111-8111-111111111111',
      organizationId: '22222222-2222-4222-8222-222222222222',
      sessionId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      lessonId: '33333333-3333-4333-8333-333333333333',
      actorId: '77777777-7777-4777-8777-777777777777',
      intentId: '66666666-6666-4666-8666-666666666666',
      handoffToken,
      issuedAt,
      expiresAt: new Date(issuedAt.getTime() + 300_000),
    });
    expect(created[0].capability_hash).toBe(hashCapability(handoffToken));
    expect(JSON.stringify(created)).not.toContain(handoffToken);
    expect(JSON.stringify(audit.logAwait.mock.calls)).not.toContain(
      handoffToken,
    );
  });
});
