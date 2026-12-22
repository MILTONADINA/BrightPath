import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsService } from './assignments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { ForbiddenException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { AssignmentListQueryDto } from './dto/assignment-list-query.dto';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('AssignmentsController', () => {
  let controller: AssignmentsController;

  const mockAssignmentsService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findForChild: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentsController],
      providers: [
        { provide: AssignmentsService, useValue: mockAssignmentsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssignmentsController>(AssignmentsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('routes findAll, findOne and findForChild as GET handlers', () => {
    for (const handler of [
      AssignmentsController.prototype.findAll,
      AssignmentsController.prototype.findOne,
      AssignmentsController.prototype.findForChild,
    ]) {
      expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
        RequestMethod.GET,
      );
    }
  });

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  describe('findAll', () => {
    it('should delegate with all filters', async () => {
      mockAssignmentsService.findAll.mockResolvedValue({
        data: [],
        meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
      });
      await controller.findAll(
        {
          courseId: 'course1',
          classId: 'c1',
          termId: 'term1',
          status: 'published',
          limit: 25,
          after: 'next-page',
        },
        req,
      );
      expect(mockAssignmentsService.findAll).toHaveBeenCalledWith(
        't1',
        'course1',
        'c1',
        'term1',
        'published',
        // roles forwarded so the service can hide drafts from non-staff
        req.userRoles ?? [],
        'u1',
        { limit: 25, after: 'next-page' },
      );
    });
  });

  describe('findOne', () => {
    it('should return single assignment', async () => {
      mockAssignmentsService.findOne.mockResolvedValue({ id: 'asgn-1' });
      const result = await controller.findOne('asgn-1', req);
      expect(result).toEqual({ id: 'asgn-1' });
    });
  });

  describe('findForChild', () => {
    it('delegates the guard-authorized child id with JWT tenant scope', async () => {
      mockAssignmentsService.findForChild.mockResolvedValue([
        { id: 'assignment-1' },
      ]);

      const result = await controller.findForChild('student-1', req);

      expect(mockAssignmentsService.findForChild).toHaveBeenCalledWith(
        't1',
        'student-1',
      );
      expect(result).toEqual([{ id: 'assignment-1' }]);
    });
  });

  // ========== MISSING / FALSY IDENTITY ==========
  // Each handler refuses with 403 "Tenant context required" before any
  // service call when the claim set is absent or falsy.
  describe('missing or falsy identity is refused before any service call', () => {
    const ID = '00000000-0000-0000-0000-000000000001';
    const absent = (): RoleScopedRequest => {
      const req: RoleScopedRequest = { user: { sub: '' } };
      Reflect.deleteProperty(req, 'user');
      return req;
    };
    const falsy = (): RoleScopedRequest => ({
      user: { sub: '', tenant_id: '' },
    });
    const handlers: Array<[string, (req: RoleScopedRequest) => unknown]> = [
      ['findAll', (r) => controller.findAll(new AssignmentListQueryDto(), r)],
      ['findOne', (r) => controller.findOne(ID, r)],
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
