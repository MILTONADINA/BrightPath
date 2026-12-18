import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import { AssignmentsAdminController } from './assignments-admin.controller';
import { AssignmentsService } from './assignments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsJourneyAdmissionGuard } from './journey/lms-assignment-journey-admission.guard';
import { LMS_JOURNEY_OPERATION } from './journey/lms-assignment-journey.operations';
import {
  admissionCode,
  routeGuards,
  routeIsDeprecated,
  routeOperation,
} from './journey/legacy/lms-assignment-legacy.spec-helper';
import { AssignmentsService as RealAssignmentsService } from './assignments.service';
import { codeOf } from './journey/lms-assignment-journey.spec-helper';

describe('AssignmentsAdminController', () => {
  let controller: AssignmentsAdminController;

  const mockAssignmentsService = {
    create: jest.fn(),
    update: jest.fn(),
    publish: jest.fn(),
    close: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentsAdminController],
      providers: [
        { provide: AssignmentsService, useValue: mockAssignmentsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsJourneyAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssignmentsAdminController>(
      AssignmentsAdminController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('routes create as POST, update/publish/close as PATCH and remove as DELETE', () => {
    const proto = AssignmentsAdminController.prototype;
    const verb = (handler: object) =>
      Reflect.getMetadata(METHOD_METADATA, handler);
    expect(verb(proto.create)).toBe(RequestMethod.POST);
    expect(verb(proto.update)).toBe(RequestMethod.PATCH);
    expect(verb(proto.publish)).toBe(RequestMethod.PATCH);
    expect(verb(proto.close)).toBe(RequestMethod.PATCH);
    expect(verb(proto.remove)).toBe(RequestMethod.DELETE);
  });

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  describe('create', () => {
    it('should delegate with tenant and user', async () => {
      mockAssignmentsService.create.mockResolvedValue({ id: 'asgn-1' });
      const result = await controller.create({ title: 'HW 1' } as any, req);
      expect(mockAssignmentsService.create).toHaveBeenCalledWith(
        { title: 'HW 1' },
        't1',
        'u1',
        [],
      );
      expect(result).toEqual({ id: 'asgn-1' });
    });
  });

  describe('update', () => {
    it('should update assignment', async () => {
      mockAssignmentsService.update.mockResolvedValue({
        id: 'asgn-1',
        title: 'Updated',
      });
      const result = await controller.update(
        'asgn-1',
        { title: 'Updated' } as any,
        req,
      );
      expect(result.title).toBe('Updated');
    });
  });

  describe('publish (Feature 64: retired flag flip)', () => {
    const handler = AssignmentsAdminController.prototype.publish;

    it('sits behind LmsJourneyAdmissionGuard for the PUBLISH operation and is deprecated', () => {
      expect(routeGuards(handler)).toContain(LmsJourneyAdmissionGuard);
      expect(routeOperation(handler)).toBe(LMS_JOURNEY_OPERATION.PUBLISH);
      expect(routeIsDeprecated(handler)).toBe(true);
    });

    it('answers the registered RELEASE.OPERATION.DISABLED with no admitting profile', async () => {
      expect(await admissionCode(AssignmentsAdminController, handler)).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    });

    it('delegates only tenant, id and actor (the service refuses the flag flip)', async () => {
      mockAssignmentsService.publish.mockRejectedValue(
        new Error('LEGACY_PATH_DENIED'),
      );
      await expect(controller.publish('asgn-1', req)).rejects.toThrow(
        'LEGACY_PATH_DENIED',
      );
      expect(mockAssignmentsService.publish).toHaveBeenCalledWith(
        'asgn-1',
        't1',
        'u1',
      );
    });

    it('leaves create, update, close and remove outside the cutover guard', () => {
      const proto = AssignmentsAdminController.prototype;
      for (const h of [proto.create, proto.update, proto.close, proto.remove]) {
        expect(routeGuards(h)).not.toContain(LmsJourneyAdmissionGuard);
      }
    });
  });

  describe('close', () => {
    it('should close assignment', async () => {
      mockAssignmentsService.close.mockResolvedValue({
        id: 'asgn-1',
        status: 'closed',
      });
      const result = await controller.close('asgn-1', req);
      expect(result.status).toBe('closed');
    });
  });

  describe('remove', () => {
    it('should delete assignment', async () => {
      mockAssignmentsService.remove.mockResolvedValue({ count: 1 });
      const result = await controller.remove('asgn-1', req);
      expect(result).toEqual({ count: 1 });
    });
  });

  // ========== MISSING / FALSY IDENTITY ==========
  // Each handler refuses with 403 "Tenant context required" before any
  // service call when the claim set is absent or falsy.
  describe('missing or falsy identity is refused before any service call', () => {
    const ID = '00000000-0000-0000-0000-000000000001';
    const absent = (): AuthenticatedRequest => {
      const req: AuthenticatedRequest = { user: { sub: '' } };
      Reflect.deleteProperty(req, 'user');
      return req;
    };
    const falsy = (): AuthenticatedRequest => ({
      user: { sub: '', tenant_id: '' },
    });
    const handlers: Array<[string, (req: AuthenticatedRequest) => unknown]> = [
      ['create', (r) => controller.create(new CreateAssignmentDto(), r)],
      ['update', (r) => controller.update(ID, new UpdateAssignmentDto(), r)],
      ['publish', (r) => controller.publish(ID, r)],
      ['close', (r) => controller.close(ID, r)],
      ['remove', (r) => controller.remove(ID, r)],
    ];
    for (const [name, call] of handlers) {
      for (const [label, req] of [
        ['user absent', absent],
        ['falsy tenant/sub', falsy],
      ] as const) {
        it(`${name} — ${label} → ForbiddenException(Tenant context required)`, async () => {
          let thrown: unknown;
          try {
            await call(req());
          } catch (e) {
            thrown = e;
          }
          expect(thrown).toBeInstanceOf(ForbiddenException);
          expect(thrown instanceof Error ? thrown.message : '').toBe(
            'Tenant context required',
          );
          for (const [fn, mock] of Object.entries(mockAssignmentsService)) {
            expect([fn, mock.mock.calls.length]).toEqual([fn, 0]);
          }
        });
      }
    }
  });
});

/**
 * Feature 64 D4 anchors: the legacy PATCH /assignments/:id/publish surface can never publish.
 * It is denied by the admission guard before any domain read, and even when reached its
 * service answers LEGACY_PATH_DENIED without flipping is_published, so no unversioned,
 * non-atomic publication (and no notification for one) can exist.
 */
function adminControllerWithRealService() {
  const prisma = {
    lms_assignments: {
      update: jest.fn(),
      updateMany: jest.fn(),
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const service = new RealAssignmentsService(prisma as never, {} as never);
  return { prisma, controller: new AssignmentsAdminController(service) };
}

const adminReq = { user: { sub: 'u1', tenant_id: 't1' } } as never;

describe('BP-BLUEPRINT-0653-001', () => {
  it('BP-BLUEPRINT-0653-AC-001: Publication is atomic and notification failure never changes it', async () => {
    const handler = AssignmentsAdminController.prototype.publish;
    expect(await admissionCode(AssignmentsAdminController, handler)).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
    const { prisma, controller } = adminControllerWithRealService();
    expect(
      await codeOf(
        Promise.resolve().then(() => controller.publish('a-1', adminReq)),
      ),
    ).toBe('LMS.ASSIGNMENT.LEGACY_PATH_DENIED');
    expect(prisma.lms_assignments.update).not.toHaveBeenCalled();
    expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0653-001', () => {
  it('BP-BLUEPRINT-0653-FRESH019-AC-001: Publication is atomic and notification failure never changes it', async () => {
    const handler = AssignmentsAdminController.prototype.publish;
    // Deprecated in favour of the versioned POST /assignments/:id/publications route.
    expect(routeIsDeprecated(handler)).toBe(true);
    const operation = Reflect.getMetadata('swagger/apiOperation', handler) as {
      description?: string;
    };
    expect(operation.description).toContain(
      'POST /assignments/:id/publications',
    );
    // No profile, including the first school profile, admits the legacy surface.
    for (const profile of [undefined, 'FIRST_SCHOOL_PORTAL_V1']) {
      expect(
        await admissionCode(AssignmentsAdminController, handler, profile),
      ).toBe('RELEASE.OPERATION.DISABLED');
    }
    // A repeated call stays a refusal: nothing is written, so nothing can be duplicated.
    const { prisma, controller } = adminControllerWithRealService();
    for (let i = 0; i < 2; i += 1) {
      expect(
        await codeOf(
          Promise.resolve().then(() => controller.publish('a-1', adminReq)),
        ),
      ).toBe('LMS.ASSIGNMENT.LEGACY_PATH_DENIED');
    }
    expect(prisma.lms_assignments.update).not.toHaveBeenCalled();
  });
});
