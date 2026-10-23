import { requestFixture } from '../../test/request-fixture';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StudentsProfileController } from './students-profile.controller';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { AuditService } from '../audit/audit.service';
import { COUNSELING_ROLES } from '../counseling/counseling.access';
import { ROLES_KEY } from '../auth/roles.decorator';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  FeatureEntitlementGuard,
  REQUIRED_ENTITLEMENT_KEY,
} from '../entitlements/feature-entitlement.guard';

describe('StudentsProfileController', () => {
  let controller: StudentsProfileController;

  const mockStudentsService = {
    getCertificates: jest.fn(),
    getAchievements: jest.fn(),
    getCounselingSessions: jest.fn(),
    getCoursesCount: jest.fn(),
    createCounselingSession: jest.fn(),
    bulkImport: jest.fn(),
  };

  const mockReq = (sub = 'user-1', tenantId = 'tenant-1') =>
    ({ user: { sub, tenant_id: tenantId } }) as any;

  const noTenantReq = { user: { sub: 'u1' } } as any;

  const mockAuditService = { log: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsProfileController],
      providers: [
        { provide: StudentsService, useValue: mockStudentsService },
        { provide: AuditService, useValue: mockAuditService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FeatureEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StudentsProfileController>(
      StudentsProfileController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== R30-01: cross-family IDOR guard ==========
  // GET :id/certificates and :id/achievements are role-gated to PARENT/STUDENT
  // and return child PII (name + admission_number). Without ParentChildGuard a
  // parent/student could pass any same-tenant student's UUID and read another
  // family's certificates/achievements. Assert the guard is applied at the
  // handler level so the linkage check runs.
  describe('ParentChildGuard is applied (R30-01)', () => {
    const guardsFor = (method: string): unknown[] =>
      (Reflect.getMetadata(
        '__guards__',
        StudentsProfileController.prototype[
          method as keyof typeof StudentsProfileController.prototype
        ],
      ) as unknown[]) ?? [];

    it('guards getCertificates with ParentChildGuard', () => {
      expect(guardsFor('getCertificates')).toContain(ParentChildGuard);
    });

    it('guards getAchievements with ParentChildGuard', () => {
      expect(guardsFor('getAchievements')).toContain(ParentChildGuard);
    });
  });

  // ========== CERTIFICATES ==========
  describe('getCertificates', () => {
    it('should call service with id and tenant_id', () => {
      mockStudentsService.getCertificates.mockResolvedValue([]);
      controller.getCertificates('s1', mockReq());
      expect(mockStudentsService.getCertificates).toHaveBeenCalledWith(
        's1',
        'tenant-1',
      );
    });

    it('should refuse with 403 and not call the service when tenant_id is missing', () => {
      mockStudentsService.getCertificates.mockClear();
      expect(() => controller.getCertificates('s1', noTenantReq)).toThrow(
        ForbiddenException,
      );
      expect(mockStudentsService.getCertificates).not.toHaveBeenCalled();
    });
  });

  // ========== ACHIEVEMENTS ==========
  describe('getAchievements', () => {
    it('should call service with id and tenant_id', () => {
      mockStudentsService.getAchievements.mockResolvedValue([]);
      controller.getAchievements('s1', mockReq());
      expect(mockStudentsService.getAchievements).toHaveBeenCalledWith(
        's1',
        'tenant-1',
      );
    });

    it('should refuse with 403 and not call the service when tenant_id is missing', () => {
      mockStudentsService.getAchievements.mockClear();
      expect(() => controller.getAchievements('s1', noTenantReq)).toThrow(
        ForbiddenException,
      );
      expect(mockStudentsService.getAchievements).not.toHaveBeenCalled();
    });
  });

  // ========== COUNSELING SESSIONS ROUTE PATH (collision fix) ==========
  // A single-segment literal ('counseling-sessions') is shadowed by
  // StudentsController's GET :id (ParseUUIDPipe, registered first) and 400s.
  // Assert the handlers use the collision-free two-segment 'counseling/sessions'
  // path so the real handler is reachable.
  describe('counseling session route paths are collision-free', () => {
    const pathFor = (method: string): string =>
      Reflect.getMetadata(
        'path',
        StudentsProfileController.prototype[
          method as keyof typeof StudentsProfileController.prototype
        ],
      ) as string;

    it('getCounselingSessions is mapped to counseling/sessions', () => {
      expect(pathFor('getCounselingSessions')).toBe('counseling/sessions');
    });

    it('createCounselingSession is mapped to counseling/sessions', () => {
      expect(pathFor('createCounselingSession')).toBe('counseling/sessions');
    });
  });

  // ========== R78: counseling side-door parity with /counseling/* ==========
  // These two handlers are a SECOND door onto counseling_sessions (confidential
  // mental-health / safeguarding notes). They were gated ADMIN+TEACHER, so any
  // teacher could read/plant every student's notes with no privacy-audit row —
  // while the canonical /counseling/* controllers rejected them with 403.
  describe('counseling routes carry COUNSELING_ROLES + audit (R78)', () => {
    const rolesFor = (method: string): unknown[] =>
      (Reflect.getMetadata(
        ROLES_KEY,
        StudentsProfileController.prototype[
          method as keyof typeof StudentsProfileController.prototype
        ],
      ) as unknown[]) ?? [];

    it.each(['getCounselingSessions', 'createCounselingSession'])(
      '%s is gated by COUNSELING_ROLES, not blanket TEACHER',
      (handler) => {
        expect(rolesFor(handler)).toEqual([...COUNSELING_ROLES]);
        expect(rolesFor(handler)).not.toContain('teacher');
      },
    );

    it('logs a READ audit row when listing sessions', () => {
      controller.getCounselingSessions(mockReq(), 's1', 'c1');
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-1',
          userId: 'user-1',
          action: 'READ',
          resourceType: 'CounselingSession',
          resourceId: 's1',
        }),
      );
    });

    it('logs a CREATE audit row when recording a session', () => {
      const dto = { student_id: 's1', notes: 'confidential' } as any;
      controller.createCounselingSession(dto, mockReq());
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-1',
          userId: 'user-1',
          action: 'CREATE',
          resourceType: 'CounselingSession',
          resourceId: 's1',
        }),
      );
    });
  });

  // ========== COUNSELING SESSIONS ==========
  describe('getCounselingSessions', () => {
    it('should call service with tenant_id, studentId, and counselorId', () => {
      mockStudentsService.getCounselingSessions.mockResolvedValue([]);
      controller.getCounselingSessions(mockReq(), 's1', 'c1');
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        'tenant-1',
        's1',
        'c1',
      );
    });

    it('should pass undefined when optional params not provided', () => {
      controller.getCounselingSessions(mockReq());
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
        undefined,
      );
    });

    it('should refuse with 403 and not call the service when tenant_id is missing', () => {
      mockStudentsService.getCounselingSessions.mockClear();
      expect(() => controller.getCounselingSessions(noTenantReq)).toThrow(
        ForbiddenException,
      );
      expect(mockStudentsService.getCounselingSessions).not.toHaveBeenCalled();
    });

    it('should pass studentId and counselorId', async () => {
      mockStudentsService.getCounselingSessions.mockResolvedValue([]);
      await controller.getCounselingSessions(
        requestFixture({ user: { sub: 'u1', tenant_id: 't1' } }),
        's1',
        'c1',
      );
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        't1',
        's1',
        'c1',
      );
    });
  });

  // ========== COURSES COUNT ==========
  describe('getCoursesCount', () => {
    it('should call service with id and tenant_id', () => {
      mockStudentsService.getCoursesCount.mockResolvedValue({ count: 5 });
      controller.getCoursesCount('s1', mockReq());
      expect(mockStudentsService.getCoursesCount).toHaveBeenCalledWith(
        's1',
        'tenant-1',
      );
    });

    it('should refuse with 403 and not call the service when tenant_id is missing', () => {
      mockStudentsService.getCoursesCount.mockClear();
      expect(() => controller.getCoursesCount('s1', noTenantReq)).toThrow(
        ForbiddenException,
      );
      expect(mockStudentsService.getCoursesCount).not.toHaveBeenCalled();
    });
  });

  // ========== CREATE COUNSELING SESSION ==========
  describe('createCounselingSession', () => {
    it('should call service with data and user sub', () => {
      const data = { student_id: 's1', notes: 'Initial session' } as any;
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } };
      controller.createCounselingSession(data, req);
      expect(mockStudentsService.createCounselingSession).toHaveBeenCalledWith(
        data,
        'user-1',
      );
    });

    it('should propagate errors', async () => {
      mockStudentsService.createCounselingSession.mockRejectedValue(
        new Error('Failed'),
      );
      await expect(
        controller.createCounselingSession(
          {} as any,
          requestFixture({ user: { sub: 'u1', tenant_id: 'tenant-1' } }),
        ),
      ).rejects.toThrow('Failed');
    });
  });

  // ========== BULK IMPORT ==========
  describe('bulkImportStudents', () => {
    it('is backend-gated by the bulk_operations entitlement', () => {
      const handler = StudentsProfileController.prototype.bulkImportStudents;
      const guards =
        (Reflect.getMetadata(GUARDS_METADATA, handler) as
          Array<{ name?: string }> | undefined) ?? [];
      expect(guards.map((guard) => guard.name)).toContain(
        'FeatureEntitlementGuard',
      );
      expect(Reflect.getMetadata(REQUIRED_ENTITLEMENT_KEY, handler)).toBe(
        'bulk_operations',
      );
    });

    it('should call service with students array, tenant_id, and user sub', () => {
      const dto = {
        students: [{ first_name: 'A' }, { first_name: 'B' }],
      } as any;
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;
      controller.bulkImportStudents(dto, req);
      expect(mockStudentsService.bulkImport).toHaveBeenCalledWith(
        dto.students,
        'tenant-1',
        'user-1',
      );
    });

    it('should refuse with 403 and not call the service when tenant_id is missing', () => {
      mockStudentsService.bulkImport.mockClear();
      const dto = { students: [] } as any;
      const req = { user: { sub: 'user-1' } } as any;
      expect(() => controller.bulkImportStudents(dto, req)).toThrow(
        ForbiddenException,
      );
      expect(mockStudentsService.bulkImport).not.toHaveBeenCalled();
    });

    it('should propagate errors from bulkImport', async () => {
      mockStudentsService.bulkImport.mockRejectedValue(
        new Error('Too many records'),
      );
      const dto = { students: [] } as any;
      await expect(
        controller.bulkImportStudents(dto, {
          user: { sub: 'u1', tenant_id: 't1' },
        } as any),
      ).rejects.toThrow('Too many records');
    });
  });
});
