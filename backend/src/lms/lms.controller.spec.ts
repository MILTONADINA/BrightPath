import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { LmsForumsController } from './lms-forums.controller';
import { LmsAssignmentsController } from './lms-assignments.controller';
import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { LmsController } from './lms.controller';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';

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
      callRoute(guard, LmsForumsController, 'createForum'),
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
      callRoute(approved, LmsForumsController, 'createForum'),
    ).resolves.toBe(true);
    await expect(
      callRoute(approved, LmsController, 'getMaterialsDetailed'),
    ).rejects.toMatchObject({ status: 404 });
  });
});
