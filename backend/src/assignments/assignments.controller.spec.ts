import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsService } from './assignments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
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

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.findAll).toBeDefined();
    expect(controller.findOne).toBeDefined();
    expect(controller.findForChild).toBeDefined();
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

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  describe('fail-closed principal', () => {
    const ID = '00000000-0000-0000-0000-000000000001';
    const absent = {} as RoleScopedRequest;
    const falsy = {
      user: { sub: '', tenant_id: '' },
    } as RoleScopedRequest;
    it.each([
      ['absent', absent],
      ['falsy', falsy],
    ])('findAll rejects a %s principal', (_n, r) => {
      expect(() => controller.findAll({} as AssignmentListQueryDto, r)).toThrow(
        UnauthorizedException,
      );
      expect(mockAssignmentsService.findAll).not.toHaveBeenCalled();
    });
    it.each([
      ['absent', absent],
      ['falsy', falsy],
    ])('findOne rejects a %s principal', (_n, r) => {
      expect(() => controller.findOne(ID, r)).toThrow(UnauthorizedException);
      expect(mockAssignmentsService.findOne).not.toHaveBeenCalled();
    });
    it('findForChild rejects an absent principal', () => {
      expect(() => controller.findForChild(ID, absent)).toThrow(
        UnauthorizedException,
      );
      expect(mockAssignmentsService.findForChild).not.toHaveBeenCalled();
    });
  });
});
