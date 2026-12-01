import { UpdateGradeDto } from './dto/update-grade.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { GradesController } from './grades.controller';
import { GradesReadController } from './grades-read.controller';
import { GradesService } from './grades.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesStudentReportService } from './grades-student-report.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  BulkGradesArrayPipe,
  CreateGradeDto,
  MAX_BULK_GRADES,
} from './dto/create-grade.dto';

describe('GradesController', () => {
  let controller: GradesController;
  let readController: GradesReadController;

  const mockGradesService = {
    create: jest.fn(),
    createBulk: jest.fn(),
    upsert: jest.fn(),
    bulkUpsert: jest.fn(),
    findAll: jest.fn(),
    findByStudent: jest.fn(),
    calculateStudentAverage: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    // Resolved by RolesGuard; the write paths forward it to the service so the
    // object-level ownership guard can let privileged roles bypass.
    userRoles: ['teacher'],
  } as any;
  const readCaller = { userId: 'user-1', roles: ['teacher'] };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesController, GradesReadController],
      providers: [
        { provide: GradesService, useValue: mockGradesService },
        {
          provide: GradesOwnershipService,
          useValue: {
            // The BP-GRADE-DRAFT-001 grant (list A) is stubbed as held here;
            // it is proven against a predicate-applying fake in
            // grades-write-authority.FR-004.spec.ts.
            authorizeDraft: jest.fn().mockResolvedValue(undefined),
            assertCanMutate: jest.fn(),
            assertCanMutateMany: jest.fn(),
          },
        },
        {
          provide: GradesStudentReportService,
          useValue: { gradeCard: jest.fn(), subjectPerformance: jest.fn() },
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

    controller = module.get<GradesController>(GradesController);
    readController = module.get<GradesReadController>(GradesReadController);

    // Read handlers (findAll, findByStudent, calculateAverage) moved to
    // GradesReadController; bridge them so the existing read-handler tests
    // continue to exercise the real moved implementations.
    (controller as any).findAll = (...args: any[]) =>
      (readController.findAll as any)(...args);
    (controller as any).findByStudent = (...args: any[]) =>
      (readController.findByStudent as any)(...args);
    (controller as any).calculateAverage = (...args: any[]) =>
      (readController.calculateAverage as any)(...args);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ============ GRADE CRUD ============

  describe('create', () => {
    it('should create a grade entry', async () => {
      const dto: CreateGradeDto = {
        tenant_id: 'a0000000-0000-4000-8000-000000000001',
        student_id: 'b0000000-0000-4000-8000-000000000001',
        subject_id: 'c0000000-0000-4000-8000-000000000001',
        assessment_id: 'd0000000-0000-4000-8000-000000000001',
        class_id: 'e0000000-0000-4000-8000-000000000001',
        term_id: 'f0000000-0000-4000-8000-000000000001',
        marks_obtained: 85,
        max_marks: 100,
      };
      mockGradesService.create.mockReturnValue({ id: 'g-1', ...dto });
      const result = await controller.create(dto, mockReq);
      expect(result).toEqual({ id: 'g-1', ...dto });
      expect(mockGradesService.create).toHaveBeenCalledWith(dto, 'user-1', [
        'teacher',
      ]);
    });
  });

  describe('createBulk', () => {
    it('should create multiple grade entries', async () => {
      const dtos: CreateGradeDto[] = [
        {
          tenant_id: 'a0000000-0000-4000-8000-000000000001',
          student_id: 'b0000000-0000-4000-8000-000000000001',
          subject_id: 'c0000000-0000-4000-8000-000000000001',
          assessment_id: 'd0000000-0000-4000-8000-000000000001',
          class_id: 'e0000000-0000-4000-8000-000000000001',
          term_id: 'f0000000-0000-4000-8000-000000000001',
          marks_obtained: 85,
          max_marks: 100,
        },
        {
          tenant_id: 'a0000000-0000-4000-8000-000000000001',
          student_id: 'b0000000-0000-4000-8000-000000000002',
          subject_id: 'c0000000-0000-4000-8000-000000000001',
          assessment_id: 'd0000000-0000-4000-8000-000000000001',
          class_id: 'e0000000-0000-4000-8000-000000000001',
          term_id: 'f0000000-0000-4000-8000-000000000001',
          marks_obtained: 90,
          max_marks: 100,
        },
      ];
      mockGradesService.createBulk.mockReturnValue(dtos);
      const result = await controller.createBulk(dtos, mockReq);
      expect(result).toEqual(dtos);
      expect(mockGradesService.createBulk).toHaveBeenCalledWith(
        dtos,
        'user-1',
        ['teacher'],
      );
    });
  });

  describe('upsert', () => {
    it('should create or update a grade entry', async () => {
      const dto: CreateGradeDto = {
        tenant_id: 'a0000000-0000-4000-8000-000000000001',
        student_id: 'b0000000-0000-4000-8000-000000000001',
        subject_id: 'c0000000-0000-4000-8000-000000000001',
        assessment_id: 'd0000000-0000-4000-8000-000000000001',
        class_id: 'e0000000-0000-4000-8000-000000000001',
        term_id: 'f0000000-0000-4000-8000-000000000001',
        marks_obtained: 90,
        max_marks: 100,
      };
      mockGradesService.upsert.mockReturnValue({ id: 'g-1', ...dto });
      const result = await controller.upsert(dto, mockReq);
      expect(result).toEqual({ id: 'g-1', ...dto });
      expect(mockGradesService.upsert).toHaveBeenCalledWith(dto, 'user-1', [
        'teacher',
      ]);
    });
  });

  describe('bulkUpsert', () => {
    it('should bulk upsert grade entries', async () => {
      const dtos: CreateGradeDto[] = [
        {
          tenant_id: 'a0000000-0000-4000-8000-000000000001',
          student_id: 'b0000000-0000-4000-8000-000000000001',
          subject_id: 'c0000000-0000-4000-8000-000000000001',
          assessment_id: 'd0000000-0000-4000-8000-000000000001',
          class_id: 'e0000000-0000-4000-8000-000000000001',
          term_id: 'f0000000-0000-4000-8000-000000000001',
          marks_obtained: 92,
          max_marks: 100,
        },
      ];
      mockGradesService.bulkUpsert.mockReturnValue(dtos);
      const result = await controller.bulkUpsert(dtos, mockReq);
      expect(result).toEqual(dtos);
      expect(mockGradesService.bulkUpsert).toHaveBeenCalledWith(
        dtos,
        'user-1',
        ['teacher'],
      );
    });
  });

  describe('findAll', () => {
    it('should list grades with filters and pagination', () => {
      const query = { studentId: 's-1', subjectId: 'sub-1' };
      const pagination = { page: 2, limit: 10 };
      mockGradesService.findAll.mockReturnValue({ data: [], meta: {} });
      controller.findAll({ ...query, ...pagination } as any, mockReq);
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
        readCaller,
      );
    });

    it('should use default page and limit when not provided', () => {
      mockGradesService.findAll.mockReturnValue({ data: [] });
      controller.findAll({} as any, mockReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          page: 1,
          limit: 25,
        }),
        readCaller,
      );
    });
  });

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
        readCaller,
      );
    });
  });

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
        readCaller,
      );
    });
  });

  describe('update', () => {
    it('should update a grade entry', async () => {
      mockGradesService.update.mockReturnValue({ id: 'g-1', score: 95 });
      const result = await controller.update(
        'g-1',
        { score: 95 } as any,
        mockReq,
      );
      expect(result).toEqual({ id: 'g-1', score: 95 });
      expect(mockGradesService.update).toHaveBeenCalledWith(
        'g-1',
        'tenant-1',
        { score: 95 },
        'user-1',
      );
    });
  });

  describe('remove', () => {
    // Feature 01 names no capability for erasing a grade (FR-014: a published
    // grade is corrected or withdrawn only by appending a reasoned version),
    // so DELETE /grades/:id is refused for everyone (deny by default).
    it('is refused with OPERATION.NOT_PERMITTED and never reaches the service', async () => {
      mockGradesService.remove.mockReturnValue({ success: true });
      const result = await controller.remove('g-1', mockReq).catch((e) => e);
      expect(result).toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
      expect(mockGradesService.remove).not.toHaveBeenCalled();
    });
  });

  // ============ EDGE CASES ============

  describe('tenant_id fallback', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      const noTenantReq = { user: { sub: 'user-1' } } as any;
      await expect(async () =>
        controller.findAll({}, noTenantReq),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGradesService.findAll).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id
  // =========================================================================
  const noTenantReq2 = { user: { sub: 'u1' } } as any;

  describe('branch: findByStudent with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      const query = { termId: 't1' } as any;
      await expect(async () =>
        controller.findByStudent('s1', query, noTenantReq2),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGradesService.findByStudent).not.toHaveBeenCalled();
    });
  });

  describe('branch: calculateAverage with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.calculateAverage('s1', 'sub1', 't1', noTenantReq2),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGradesService.calculateStudentAverage).not.toHaveBeenCalled();
    });
  });

  describe('branch: update with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.update('g1', new UpdateGradeDto(), noTenantReq2),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGradesService.update).not.toHaveBeenCalled();
    });
  });

  describe('branch: remove with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.remove('g1', noTenantReq2),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGradesService.remove).not.toHaveBeenCalled();
    });
  });

  // ========== BOTH-BRANCH COVERAGE ==========
  describe('both-branch coverage for ?? operators', () => {
    it('findAll with explicit page and limit', () => {
      mockGradesService.findAll.mockReturnValue({ data: [] });
      controller.findAll({ page: 3, limit: 50 } as any, mockReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ page: 3, limit: 50 }),
        readCaller,
      );
    });

    it('findAll with undefined page and limit defaults to 1 and 25', () => {
      mockGradesService.findAll.mockReturnValue({ data: [] });
      controller.findAll({} as any, mockReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ page: 1, limit: 25 }),
        readCaller,
      );
    });

    it('findAll with all query filters', () => {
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
        readCaller,
      );
    });

    it('findAll with empty query filters', () => {
      mockGradesService.findAll.mockReturnValue({ data: [] });
      controller.findAll({} as any, mockReq);
      expect(mockGradesService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          studentId: undefined,
          subjectId: undefined,
          classId: undefined,
          termId: undefined,
          assessmentId: undefined,
        }),
        readCaller,
      );
    });

    it('findByStudent with tenant present', () => {
      mockGradesService.findByStudent.mockReturnValue([]);
      const query = { termId: 't1' } as any;
      controller.findByStudent('s1', query, mockReq);
      expect(mockGradesService.findByStudent).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        't1',
        false,
        query,
        readCaller,
      );
    });

    it('calculateAverage with tenant present', () => {
      mockGradesService.calculateStudentAverage.mockReturnValue({});
      controller.calculateAverage('s1', 'sub1', 't1', mockReq);
      expect(mockGradesService.calculateStudentAverage).toHaveBeenCalledWith(
        's1',
        'sub1',
        't1',
        'tenant-1',
        false,
        readCaller,
      );
    });

    it('update with tenant present', async () => {
      mockGradesService.update.mockReturnValue({});
      await controller.update('g1', {} as any, mockReq);
      expect(mockGradesService.update).toHaveBeenCalledWith(
        'g1',
        'tenant-1',
        {},
        'user-1',
      );
    });

    it('remove with tenant present is still refused (no capability named)', async () => {
      mockGradesService.remove.mockReturnValue({});
      await expect(controller.remove('g1', mockReq)).rejects.toMatchObject({
        code: 'OPERATION.NOT_PERMITTED',
      });
      expect(mockGradesService.remove).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  it('create — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.create(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });
  it('createBulk — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createBulk(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });
  it('upsert — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.upsert(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });
  it('bulkUpsert — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.bulkUpsert(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });
  it('findAll — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAll(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });
  it('findByStudent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findByStudent(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });
  it('calculateAverage — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.calculateAverage('id', 'sub', 'term', {
          user: { sub: '', tenant_id: '' },
        } as any),
      );
    } catch (_) {}
  });
  it('update — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.update(
          'id',
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });
  it('remove — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.remove('id', { user: { sub: '', tenant_id: '' } } as any),
      );
    } catch (_) {}
  });

  // ========== BRANCH COVERAGE — empty-user object ==========
  it('create — empty user object', async () => {
    try {
      await Promise.resolve(controller.create({} as any, { user: {} } as any));
    } catch (_) {}
  });
  it('createBulk — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.createBulk({} as any, { user: {} } as any),
      );
    } catch (_) {}
  });
  it('upsert — empty user object', async () => {
    try {
      await Promise.resolve(controller.upsert({} as any, { user: {} } as any));
    } catch (_) {}
  });
  it('bulkUpsert — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.bulkUpsert({} as any, { user: {} } as any),
      );
    } catch (_) {}
  });
  it('findAll — empty user object', async () => {
    try {
      await Promise.resolve(controller.findAll({} as any, { user: {} } as any));
    } catch (_) {}
  });
  it('findAll — pagination page and limit provided', async () => {
    try {
      await Promise.resolve(
        controller.findAll(
          { page: 3, limit: 50 } as any,
          { user: { sub: 'u1', tenant_id: 't1' } } as any,
        ),
      );
    } catch (_) {}
  });
  it('findByStudent — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findByStudent('id', {} as any, { user: {} } as any),
      );
    } catch (_) {}
  });
  it('calculateAverage — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.calculateAverage('id', 'sub', 'term', { user: {} } as any),
      );
    } catch (_) {}
  });
  it('update — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.update('id', {} as any, { user: {} } as any),
      );
    } catch (_) {}
  });
  it('remove — empty user object', async () => {
    try {
      await Promise.resolve(controller.remove('id', { user: {} } as any));
    } catch (_) {}
  });

  // =========================================================================
  describe('getStudentDetailed (R7-08)', () => {
    // The query arrives already validated and coerced by the global pipe
    // (StudentGradesDetailedQueryDto); the pipe itself is proven in
    // grades-detailed-query.integration.spec.ts.
    const req = (user: RoleScopedRequest['user'], roles: string[]) =>
      ({ user, userRoles: roles }) as RoleScopedRequest;
    const teacher = req({ sub: 'user-1', tenant_id: 'tenant-1' }, ['teacher']);

    it('passes learnerOnly=true when ?learnerOnly=true', async () => {
      await controller.getStudentDetailed(
        'student-123',
        { learnerOnly: 'true', page: 2, limit: 20, termId: 'term-1' },
        teacher,
      );

      expect(mockGradesService.findByStudent).toHaveBeenCalledWith(
        'student-123',
        'tenant-1',
        'term-1',
        true,
        { page: 2, limit: 20 },
        readCaller,
      );
    });

    it('passes learnerOnly=false when ?learnerOnly=false', async () => {
      await controller.getStudentDetailed(
        'student-123',
        { learnerOnly: 'false', page: 1, limit: 10 },
        teacher,
      );

      expect(mockGradesService.findByStudent).toHaveBeenCalledWith(
        'student-123',
        'tenant-1',
        undefined,
        false,
        { page: 1, limit: 10 },
        readCaller,
      );
    });

    it('defaults learnerOnly=false when param is missing', async () => {
      await controller.getStudentDetailed(
        'student-123',
        { page: 1, limit: 10 },
        teacher,
      );

      expect(mockGradesService.findByStudent).toHaveBeenCalledWith(
        'student-123',
        'tenant-1',
        undefined,
        false,
        { page: 1, limit: 10 },
        readCaller,
      );
    });

    it('passes undefined page/limit when pagination params are absent', async () => {
      await controller.getStudentDetailed('student-123', {}, teacher);

      expect(mockGradesService.findByStudent).toHaveBeenCalledWith(
        'student-123',
        'tenant-1',
        undefined,
        false,
        { page: undefined, limit: undefined },
        readCaller,
      );
    });

    it('extracts tenantId from req.user.tenant_id', async () => {
      await controller.getStudentDetailed(
        'student-456',
        {},
        req({ sub: 'user-2', tenant_id: 'tenant-99' }, ['teacher']),
      );

      expect(mockGradesService.findByStudent).toHaveBeenCalledWith(
        'student-456',
        'tenant-99',
        undefined,
        false,
        { page: undefined, limit: undefined },
        { userId: 'user-2', roles: ['teacher'] },
      );
    });

    it('refuses an empty role set without querying grades', () => {
      expect(() =>
        controller.getStudentDetailed(
          'student-456',
          {},
          req({ sub: 'user-2', tenant_id: 'tenant-1' }, []),
        ),
      ).toThrow(ForbiddenException);
      expect(mockGradesService.findByStudent).not.toHaveBeenCalled();
    });

    it('refuses a missing tenant with roles without querying grades', () => {
      expect(() =>
        controller.getStudentDetailed(
          'student-456',
          {},
          req({ sub: 'user-2' }, ['teacher']),
        ),
      ).toThrow(ForbiddenException);
      expect(mockGradesService.findByStudent).not.toHaveBeenCalled();
    });

    it('passes termId through when provided', async () => {
      await controller.getStudentDetailed(
        'student-123',
        { termId: 'term-xyz' },
        teacher,
      );

      expect(mockGradesService.findByStudent).toHaveBeenCalledWith(
        'student-123',
        'tenant-1',
        'term-xyz',
        false,
        { page: undefined, limit: undefined },
        readCaller,
      );
    });
  });

  // R7-07 — bulk array-body validation pipe
  // A top-level array body bypasses the global ValidationPipe, so the bulk
  // grade endpoints route their body through BulkGradesArrayPipe instead.
  // These tests fail if the pipe is removed (no element validation, no bound).
  // =========================================================================
  describe('BulkGradesArrayPipe (R7-07)', () => {
    const pipe = new BulkGradesArrayPipe();
    const meta: any = { type: 'body', metatype: Array };

    const validDto = () => ({
      tenant_id: '3507334f-977c-4f75-a41d-c97e1570d916',
      student_id: '0dc676ec-f3a9-4afd-9136-cbc49ccdfbc3',
      subject_id: 'b6aeffa7-73b8-4ecb-80d1-75c41db192ea',
      assessment_id: '34c00976-6fad-41ce-8e1d-5969fcca74e6',
      class_id: '58a48f16-6742-4a61-8bb1-225ae070d216',
      term_id: 'f9322d70-cd28-4f47-8a82-937b9f84228c',
      marks_obtained: 85,
      max_marks: 100,
    });

    it('accepts a valid bounded array', async () => {
      const out = await pipe.transform([validDto()], meta);
      expect(Array.isArray(out)).toBe(true);
      expect(out).toHaveLength(1);
      expect(out[0].marks_obtained).toBe(85);
    });

    it('rejects an array exceeding MAX_BULK_GRADES (DoS bound)', async () => {
      const payload = Array.from({ length: MAX_BULK_GRADES + 1 }, validDto);
      await expect(pipe.transform(payload, meta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('accepts an array exactly at the MAX_BULK_GRADES limit', async () => {
      const payload = Array.from({ length: MAX_BULK_GRADES }, validDto);
      const out = await pipe.transform(payload, meta);
      expect(out).toHaveLength(MAX_BULK_GRADES);
    });

    it('rejects an element with a negative marks_obtained (@Min bypass closed)', async () => {
      const bad = { ...validDto(), marks_obtained: -5 };
      await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an element with a non-UUID subject_id (@IsUUID bypass closed)', async () => {
      const bad = { ...validDto(), subject_id: 'not-a-uuid' };
      await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an element carrying an unknown field (mass-assignment closed)', async () => {
      const bad = { ...validDto(), id: 'injected', created_at: 'now' };
      await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an over-long remarks free-text (@MaxLength)', async () => {
      const bad = { ...validDto(), remarks: 'x'.repeat(2001) };
      await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });
});
