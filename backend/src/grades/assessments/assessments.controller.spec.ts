import { Test, TestingModule } from '@nestjs/testing';
import { GradesAssessmentsController } from './assessments.controller';
import { GradesService } from '../grades.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import type { GradesCreateAssessmentDto } from '../dto/create-assessment.dto';

describe('GradesAssessmentsController', () => {
  let controller: GradesAssessmentsController;

  const mockGradesService = {
    findAllAssessments: jest.fn(),
    findAssessmentById: jest.fn(),
    createAssessment: jest.fn(),
    updateAssessment: jest.fn(),
    deleteAssessment: jest.fn(),
    getAssessmentResults: jest.fn(),
    submitAssessmentResult: jest.fn(),
    getAssessmentStatistics: jest.fn(),
    updateAssessmentStatus: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesAssessmentsController],
      providers: [
        {
          provide: GradesService,
          useValue: mockGradesService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<GradesAssessmentsController>(
      GradesAssessmentsController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['teacher'],
  };

  describe('create', () => {
    it('should delegate to gradesService.createAssessment', async () => {
      mockGradesService.createAssessment.mockResolvedValue({ id: 'a1' });
      const result = await controller.create({ name: 'Quiz 1' } as any, req);
      expect(mockGradesService.createAssessment).toHaveBeenCalledWith(
        { name: 'Quiz 1' },
        'u1',
        ['teacher'],
      );
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('findAll', () => {
    it('should list assessments with filters', async () => {
      mockGradesService.findAllAssessments.mockResolvedValue([]);
      await controller.findAll(
        { termId: 'term1', classId: 'c1', subjectId: 'sub1' },
        req,
      );
      expect(mockGradesService.findAllAssessments).toHaveBeenCalledWith(
        't1',
        {
          termId: 'term1',
          classId: 'c1',
          subjectId: 'sub1',
        },
        { userId: 'u1', roles: ['teacher'] },
        { limit: undefined, after: undefined },
      );
    });
  });

  describe('findOne', () => {
    it('should return assessment by id', async () => {
      mockGradesService.findAssessmentById.mockResolvedValue({
        id: 'a1',
        name: 'Midterm',
      });
      const result = await controller.findOne('a1', req);
      expect(mockGradesService.findAssessmentById).toHaveBeenCalledWith(
        'a1',
        't1',
        { userId: 'u1', roles: ['teacher'] },
      );
      expect(result).toEqual({ id: 'a1', name: 'Midterm' });
    });
  });

  describe('update', () => {
    it('should update assessment', async () => {
      mockGradesService.updateAssessment.mockResolvedValue({
        id: 'a1',
        name: 'Updated',
      });
      const result = await controller.update(
        'a1',
        { name: 'Updated' } as any,
        req,
      );
      expect(result.name).toBe('Updated');
    });

    it('threads the caller (sub + roles) for object-level auth', async () => {
      mockGradesService.updateAssessment.mockResolvedValue({ id: 'a1' });
      const callerReq: any = {
        user: { sub: 'u1', tenant_id: 't1' },
        userRoles: ['teacher'],
      };
      await controller.update('a1', { name: 'X' } as any, callerReq);
      expect(mockGradesService.updateAssessment).toHaveBeenCalledWith(
        'a1',
        't1',
        { name: 'X' },
        { userId: 'u1', roles: ['teacher'] },
      );
    });
  });

  describe('remove', () => {
    it('should delete assessment', async () => {
      mockGradesService.deleteAssessment.mockResolvedValue({ count: 1 });
      const result = await controller.remove('a1', req);
      expect(mockGradesService.deleteAssessment).toHaveBeenCalledWith(
        'a1',
        't1',
        { userId: 'u1', roles: ['teacher'] },
      );
      expect(result).toEqual({ count: 1 });
    });
  });

  describe('getStatistics', () => {
    it('should return statistics', async () => {
      (mockGradesService as any).getAssessmentStatistics = jest
        .fn()
        .mockResolvedValue({ count: 5 });
      const result = await controller.getStatistics('a1', req);
      expect(
        (mockGradesService as any).getAssessmentStatistics,
      ).toHaveBeenCalledWith('a1', 't1', {
        userId: 'u1',
        roles: ['teacher'],
      });
      expect(result).toEqual({ count: 5 });
    });
  });

  describe('updateStatus', () => {
    it('should update status', async () => {
      (mockGradesService as any).updateAssessmentStatus = jest
        .fn()
        .mockResolvedValue({ id: 'a1', status: 'published' });
      const result = await controller.updateStatus(
        'a1',
        { status: 'published' } as any,
        req,
      );
      expect(result.status).toBe('published');
    });

    it('threads the caller (sub + roles) for object-level auth', async () => {
      const spy = jest.fn().mockResolvedValue({ id: 'a1' });
      (mockGradesService as any).updateAssessmentStatus = spy;
      const callerReq: any = {
        user: { sub: 'u1', tenant_id: 't1' },
        userRoles: ['teacher'],
      };
      await controller.updateStatus(
        'a1',
        { status: 'released' } as any,
        callerReq,
      );
      expect(spy).toHaveBeenCalledWith('a1', 't1', 'released', {
        userId: 'u1',
        roles: ['teacher'],
        impersonated: false,
      });
    });
  });

  it('forwards only route-authorized roles to assessment operations', async () => {
    const scopedReq: any = {
      user: { sub: 'multi-role', tenant_id: 'tenant-1' },
      userRoles: ['principal', 'teacher'],
      authorizedRoles: ['teacher'],
    };
    (mockGradesService as any).updateAssessmentStatus = jest.fn();
    await controller.create({ name: 'Quiz' } as any, scopedReq);
    await controller.update('a1', { name: 'Quiz 2' } as any, scopedReq);
    await controller.updateStatus(
      'a1',
      { status: 'submitted' } as any,
      scopedReq,
    );

    expect(mockGradesService.createAssessment).toHaveBeenCalledWith(
      { name: 'Quiz' },
      'multi-role',
      ['teacher'],
    );
    expect(mockGradesService.updateAssessment).toHaveBeenCalledWith(
      'a1',
      'tenant-1',
      { name: 'Quiz 2' },
      { userId: 'multi-role', roles: ['teacher'] },
    );
    expect(
      (mockGradesService as any).updateAssessmentStatus,
    ).toHaveBeenCalledWith('a1', 'tenant-1', 'submitted', {
      userId: 'multi-role',
      roles: ['teacher'],
      impersonated: false,
    });
  });

  // getGrades / getScores moved to AssessmentsListController — see
  // assessments-list.controller.spec.ts.

  // ========== FALSY TENANT/SUB ==========
  // Every tenant-addressed route resolves the tenant through requireTenantId
  // before the service (service_role Prisma) is called. `create` names no
  // tenant: it forwards only the subject, and the service derives the tenant
  // from that subject's profile (authorizeAssessmentCreate), so a token's
  // tenant claim is never trusted there.
  const falsyTenant: AuthenticatedRequest = {
    user: { sub: '', tenant_id: '' },
    userRoles: ['teacher'],
  };
  const assessmentId = '00000000-0000-0000-0000-000000000001';
  const tenantRoutes: Array<[keyof typeof mockGradesService, () => unknown]> = [
    ['findAllAssessments', () => controller.findAll({}, falsyTenant)],
    ['findAssessmentById', () => controller.findOne(assessmentId, falsyTenant)],
    [
      'updateAssessment',
      () => controller.update(assessmentId, { name: 'Quiz' }, falsyTenant),
    ],
    ['deleteAssessment', () => controller.remove(assessmentId, falsyTenant)],
    [
      'getAssessmentStatistics',
      () => controller.getStatistics(assessmentId, falsyTenant),
    ],
    [
      'updateAssessmentStatus',
      () =>
        controller.updateStatus(assessmentId, { status: 'draft' }, falsyTenant),
    ],
  ];

  it.each(tenantRoutes)(
    '%s — falsy tenant/sub is 403 Tenant context required and never reaches the service',
    (_serviceMethod, call) => {
      expect(call).toThrow(new ForbiddenException('Tenant context required'));
      for (const fn of Object.values(mockGradesService)) {
        expect(fn).not.toHaveBeenCalled();
      }
    },
  );

  it('create — falsy tenant/sub forwards only the subject; the service derives the tenant', async () => {
    mockGradesService.createAssessment.mockRejectedValue(
      new ForbiddenException('No profile'),
    );
    const dto: GradesCreateAssessmentDto = {
      tenant_id: 'a0000000-0000-4000-8000-000000000001',
      name: 'Quiz 1',
    };
    await expect(controller.create(dto, falsyTenant)).rejects.toThrow(
      ForbiddenException,
    );
    expect(mockGradesService.createAssessment).toHaveBeenCalledTimes(1);
    expect(mockGradesService.createAssessment).toHaveBeenCalledWith(dto, '', [
      'teacher',
    ]);
  });
});
