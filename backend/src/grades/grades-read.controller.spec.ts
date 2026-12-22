import { GradesQueryDto } from './dto/grades-query.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { GradesReadController } from './grades-read.controller';
import { GradesService } from './grades.service';
import { GradesStudentReportService } from './grades-student-report.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ForbiddenException } from '@nestjs/common';

describe('GradesReadController', () => {
  let controller: GradesReadController;

  const mockGradesService = {
    findAll: jest.fn(),
    findByStudent: jest.fn(),
    calculateStudentAverage: jest.fn(),
  };

  const mockReportService = {
    gradeCard: jest.fn().mockResolvedValue({ subjects: [], overallAverage: 0 }),
    subjectPerformance: jest.fn().mockResolvedValue([]),
  };

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    authorizedRoles: ['teacher'],
  } as any;
  const caller = { userId: 'user-1', roles: ['teacher'] };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesReadController],
      providers: [
        { provide: GradesService, useValue: mockGradesService },
        {
          provide: GradesStudentReportService,
          useValue: mockReportService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<GradesReadController>(GradesReadController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============ findAll ============

  describe('findAll', () => {
    it('authorizes exam officers for the staff grade feed', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        GradesReadController.prototype.findAll,
      ) as string[];

      expect(roles).toContain(UserRole.EXAM_OFFICER);
    });

    it('should list grades with filters and pagination from a single query DTO', () => {
      // Pagination now lives on the SAME GradesQueryDto (extends
      // PaginationQueryDto) — a single @Query() binding, no second DTO that
      // forbidNonWhitelisted would 400 on the filter params.
      const query = {
        studentId: 's-1',
        subjectId: 'sub-1',
        page: 2,
        limit: 10,
      };
      mockGradesService.findAll.mockReturnValue({ data: [], meta: {} });
      controller.findAll(query as any, mockReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 's-1',
          subjectId: 'sub-1',
          classId: undefined,
          termId: undefined,
          assessmentId: undefined,
          page: 2,
          limit: 10,
        },
        caller,
      );
    });

    it('should use default page and limit when not provided', () => {
      mockGradesService.findAll.mockReturnValue({ data: [] });
      controller.findAll({} as any, mockReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ page: 1, limit: 25 }),
        caller,
      );
    });

    it('should respect explicit page and limit', () => {
      mockGradesService.findAll.mockReturnValue({ data: [] });
      controller.findAll({ page: 3, limit: 50 } as any, mockReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ page: 3, limit: 50 }),
        caller,
      );
    });

    it('should pass through all query filters', () => {
      mockGradesService.findAll.mockReturnValue({ data: [] });
      controller.findAll(
        {
          studentId: 's1',
          subjectId: 'sub1',
          classId: 'c1',
          termId: 't1',
          assessmentId: 'a1',
          page: 1,
          limit: 10,
        } as any,
        mockReq,
      );
      expect(mockGradesService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 's1',
          subjectId: 'sub1',
          classId: 'c1',
          termId: 't1',
          assessmentId: 'a1',
          page: 1,
          limit: 10,
        },
        caller,
      );
    });

    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      const noTenantReq = { user: { sub: 'user-1' } } as any;
      await expect(async () =>
        controller.findAll(new GradesQueryDto(), noTenantReq),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGradesService.findAll).not.toHaveBeenCalled();
    });
  });

  // ============ findByStudent ============

  describe('findByStudent', () => {
    it('should return grades for a specific student', () => {
      mockGradesService.findByStudent.mockReturnValue([]);
      const query = { termId: 'term-1' } as any;
      controller.findByStudent('s-1', query, mockReq);
      expect(mockGradesService.findByStudent).toHaveBeenCalledWith(
        's-1',
        'tenant-1',
        'term-1',
        false,
        query,
        caller,
      );
    });

    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      const noTenantReq = { user: { sub: 'u1' } } as any;
      await expect(async () =>
        controller.findByStudent(
          's1',
          Object.assign(new GradesQueryDto(), { termId: 't1' }),
          noTenantReq,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGradesService.findByStudent).not.toHaveBeenCalled();
    });
  });

  // ============ calculateAverage ============

  describe('calculateAverage', () => {
    it('should calculate weighted average for a student', () => {
      mockGradesService.calculateStudentAverage.mockReturnValue({
        average: 87.5,
      });
      const result = controller.calculateAverage(
        's-1',
        'sub-1',
        'term-1',
        mockReq,
      );
      expect(result).toEqual({ average: 87.5 });
      expect(mockGradesService.calculateStudentAverage).toHaveBeenCalledWith(
        's-1',
        'sub-1',
        'term-1',
        'tenant-1',
        false,
        caller,
      );
    });

    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      const noTenantReq = { user: { sub: 'u1' } } as any;
      await expect(async () =>
        controller.calculateAverage('s1', 'sub1', 't1', noTenantReq),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGradesService.calculateStudentAverage).not.toHaveBeenCalled();
    });
  });

  // ============ EDGE CASES — empty user object ============
  // A user object with neither subject nor tenant (SupabaseGuard populated
  // nothing usable) is refused before any service read.
  const emptyUser = {
    user: {},
    authorizedRoles: ['teacher'],
  } as Partial<RoleScopedRequest> as RoleScopedRequest;
  it.each<[string, () => unknown]>([
    ['findAll', () => controller.findAll({}, emptyUser)],
    ['findByStudent', () => controller.findByStudent('id', {}, emptyUser)],
    [
      'calculateAverage',
      () => controller.calculateAverage('id', 'sub', 'term', emptyUser),
    ],
  ])('%s — empty user object is 403 Tenant context required', (_r, call) => {
    expect(call).toThrow(new ForbiddenException('Tenant context required'));
    for (const fn of Object.values(mockGradesService)) {
      expect(fn).not.toHaveBeenCalled();
    }
  });
});
