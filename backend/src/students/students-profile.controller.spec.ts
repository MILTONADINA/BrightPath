import { StudentsBulkImportController } from './students-bulk-import.controller';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { REQUIRED_ENTITLEMENT_KEY } from '../entitlements/feature-entitlement.guard';
import {
  requestFixture,
  authenticatedRequestFixture,
} from '../../test/request-fixture';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StudentsProfileController } from './students-profile.controller';
import { StudentsRecordsController } from './students-records.controller';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { AuditService } from '../audit/audit.service';
import { CounselingProfileGuard } from '../counseling/counseling-profile.guard';
import { CounselingCapabilityGuard } from '../counseling/counseling-capability.guard';
import { CounselingLegacyAccessService } from '../counseling/counseling-legacy-access.service';
import { ROLES_KEY } from '../auth/roles.decorator';
import { FeatureEntitlementGuard } from '../entitlements/feature-entitlement.guard';

/**
 * Feature 10 FR-007: the counseling handlers read the school scope that
 * CounselingCapabilityGuard set (the schools holding the capability); with no
 * scope on the request they fail closed (403) before any service call.
 */
const CAPABILITY_SCOPE = { tenantWide: false, organizationIds: ['school-1'] };

describe('StudentsProfileController', () => {
  let controller: StudentsProfileController;
  let recordsController: StudentsRecordsController;

  const mockStudentsService = {
    getCertificates: jest.fn(),
    getAchievements: jest.fn(),
    getCounselingSessions: jest.fn(),
    getCoursesCount: jest.fn(),
    createCounselingSession: jest.fn(),
    bulkImport: jest.fn(),
  };

  const mockReq = (sub = 'user-1', tenantId = 'tenant-1') =>
    ({
      user: { sub, tenant_id: tenantId },
      organizationScope: CAPABILITY_SCOPE,
    }) as never;

  const noTenantReq = { user: { sub: 'u1' } } as any;

  const mockAuditService = { log: jest.fn() };
  // The caller's own counselor staff row is the assignment predicate.
  const mockAccess = {
    ownCounselor: jest.fn().mockResolvedValue('staff-own'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsProfileController, StudentsRecordsController],
      providers: [
        { provide: StudentsService, useValue: mockStudentsService },
        { provide: AuditService, useValue: mockAuditService },
        { provide: CounselingLegacyAccessService, useValue: mockAccess },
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
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CounselingProfileGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CounselingCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StudentsProfileController>(
      StudentsProfileController,
    );
    recordsController = module.get<StudentsRecordsController>(
      StudentsRecordsController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
    mockAccess.ownCounselor.mockResolvedValue('staff-own');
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
        StudentsRecordsController.prototype[
          method as keyof typeof StudentsRecordsController.prototype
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
    it('should call service with id, tenant_id and the page query', () => {
      mockStudentsService.getCertificates.mockResolvedValue([]);
      recordsController.getCertificates('s1', mockReq(), {});
      expect(mockStudentsService.getCertificates).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        {},
      );
    });

    it('refuses a caller with no tenant before any service call', () => {
      expect(() =>
        recordsController.getCertificates('s1', noTenantReq, {}),
      ).toThrow(ForbiddenException);
      expect(mockStudentsService.getCertificates).not.toHaveBeenCalled();
    });
  });

  // ========== ACHIEVEMENTS ==========
  describe('getAchievements', () => {
    it('should call service with id, tenant_id and the page query', () => {
      mockStudentsService.getAchievements.mockResolvedValue([]);
      recordsController.getAchievements('s1', mockReq(), {});
      expect(mockStudentsService.getAchievements).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        {},
      );
    });

    it('refuses a caller with no tenant before any service call', () => {
      expect(() =>
        recordsController.getAchievements('s1', noTenantReq, {}),
      ).toThrow(ForbiddenException);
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
  // Feature 10 FR-007: they now authorize exactly as /counseling/sessions
  // (profile guard, capability guard, own-counselor assignment), no role list.
  describe('counseling routes carry the counseling capability gate + audit (R78, FR-007)', () => {
    const handlerOf = (method: string) =>
      StudentsProfileController.prototype[
        method as keyof typeof StudentsProfileController.prototype
      ];
    const rolesFor = (method: string): unknown[] =>
      (Reflect.getMetadata(ROLES_KEY, handlerOf(method)) as unknown[]) ?? [];

    it.each(['getCounselingSessions', 'createCounselingSession'])(
      '%s is gated by the counseling capability guards, no role list, not blanket TEACHER',
      (handler) => {
        expect(
          Reflect.getMetadata(ROLES_KEY, handlerOf(handler)),
        ).toBeUndefined();
        expect(rolesFor(handler)).not.toContain('teacher');
        expect(
          Reflect.getMetadata(GUARDS_METADATA, handlerOf(handler)),
        ).toEqual([CounselingProfileGuard, CounselingCapabilityGuard]);
        expect(
          Reflect.getMetadata(GUARDS_METADATA, StudentsProfileController),
        ).toEqual([SupabaseGuard]);
      },
    );

    it('getCoursesCount keeps its role, school-scope and parent-child guards', () => {
      expect(
        Reflect.getMetadata(GUARDS_METADATA, handlerOf('getCoursesCount')),
      ).toEqual([RolesGuard, StudentSchoolScopeGuard, ParentChildGuard]);
    });

    it('logs a READ audit row when listing sessions', async () => {
      await controller.getCounselingSessions(mockReq(), {
        studentId: 's1',
        counselorId: 'c1',
      });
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

    it('logs a CREATE audit row when recording a session', async () => {
      const dto = { student_id: 's1', notes: 'confidential' } as any;
      await controller.createCounselingSession(dto, mockReq());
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
    it('should call service with tenant_id, the capability scope, studentId and the caller own counselor id', async () => {
      mockStudentsService.getCounselingSessions.mockResolvedValue([]);
      await controller.getCounselingSessions(mockReq(), {
        studentId: 's1',
        counselorId: 'c1',
      });
      expect(mockAccess.ownCounselor).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        'c1',
      );
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        'tenant-1',
        CAPABILITY_SCOPE,
        's1',
        'staff-own',
        { studentId: 's1', counselorId: 'c1' },
      );
    });

    it('should pass undefined when optional params not provided', async () => {
      await controller.getCounselingSessions(mockReq(), {});
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        'tenant-1',
        CAPABILITY_SCOPE,
        undefined,
        'staff-own',
        {},
      );
    });

    it('refuses a counselorId naming another counselor before any service call', async () => {
      mockAccess.ownCounselor.mockRejectedValue(
        new ForbiddenException(
          'Counseling sessions are assigned to their own counselor.',
        ),
      );
      await expect(
        controller.getCounselingSessions(mockReq(), { counselorId: 'c2' }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockStudentsService.getCounselingSessions).not.toHaveBeenCalled();
      expect(mockAuditService.log).not.toHaveBeenCalled();
    });

    it('refuses a request with no counseling capability scope (403)', () => {
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as never;
      expect(() => controller.getCounselingSessions(req, {})).toThrow(
        ForbiddenException,
      );
      expect(mockAccess.ownCounselor).not.toHaveBeenCalled();
    });

    it('refuses a caller with no tenant before any service call', () => {
      expect(() => controller.getCounselingSessions(noTenantReq, {})).toThrow(
        ForbiddenException,
      );
      expect(mockStudentsService.getCounselingSessions).not.toHaveBeenCalled();
    });

    it('should pass studentId and counselorId', async () => {
      mockStudentsService.getCounselingSessions.mockResolvedValue([]);
      await controller.getCounselingSessions(
        requestFixture({
          user: { sub: 'u1', tenant_id: 't1' },
          organizationScope: CAPABILITY_SCOPE,
        }),
        { studentId: 's1', counselorId: 'c1' },
      );
      expect(mockStudentsService.getCounselingSessions).toHaveBeenCalledWith(
        't1',
        CAPABILITY_SCOPE,
        's1',
        'staff-own',
        { studentId: 's1', counselorId: 'c1' },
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

    it('refuses a caller with no tenant before any service call', () => {
      expect(() => controller.getCoursesCount('s1', noTenantReq)).toThrow(
        ForbiddenException,
      );
      expect(mockStudentsService.getCoursesCount).not.toHaveBeenCalled();
    });
  });

  // ========== CREATE COUNSELING SESSION ==========
  describe('createCounselingSession', () => {
    it('should call service with data and user sub', async () => {
      const data = { student_id: 's1', notes: 'Initial session' } as any;
      await controller.createCounselingSession(data, mockReq());
      expect(mockStudentsService.createCounselingSession).toHaveBeenCalledWith(
        data,
        'user-1',
        CAPABILITY_SCOPE,
      );
    });

    it('refuses a session assigned to another counselor before any write', async () => {
      mockAccess.ownCounselor.mockRejectedValue(
        new ForbiddenException(
          'Counseling sessions are assigned to their own counselor.',
        ),
      );
      const data = { student_id: 's1', counselor_id: 'other-staff' } as never;
      await expect(
        controller.createCounselingSession(data, mockReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAccess.ownCounselor).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        'other-staff',
      );
      expect(
        mockStudentsService.createCounselingSession,
      ).not.toHaveBeenCalled();
    });

    it('passes the school scope of the capability that authorized the route', async () => {
      const scope = { tenantWide: false, organizationIds: ['school-1'] };
      const data = { student_id: 's1' } as never;
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        organizationScope: scope,
      } as never;
      await controller.createCounselingSession(data, req);
      expect(mockStudentsService.createCounselingSession).toHaveBeenCalledWith(
        data,
        'user-1',
        scope,
      );
    });

    it('a request with no identity is a 401, never a write by an empty user id', () => {
      const data = { student_id: 's1' } as never;
      const anonymous = { user: { tenant_id: 'tenant-1' } } as never;
      expect(() => controller.createCounselingSession(data, anonymous)).toThrow(
        UnauthorizedException,
      );
      expect(
        mockStudentsService.createCounselingSession,
      ).not.toHaveBeenCalled();
    });

    it('should propagate errors', async () => {
      mockStudentsService.createCounselingSession.mockRejectedValue(
        new Error('Failed'),
      );
      await expect(
        controller.createCounselingSession(
          {} as any,
          requestFixture({
            user: { sub: 'u1', tenant_id: 'tenant-1' },
            organizationScope: CAPABILITY_SCOPE,
          }),
        ),
      ).rejects.toThrow('Failed');
    });
  });

  it('should refuse with 403 and not call the service when tenant_id is missing', () => {
    mockStudentsService.getCertificates.mockClear();
    expect(() =>
      recordsController.getCertificates('s1', noTenantReq, {}),
    ).toThrow(ForbiddenException);
    expect(mockStudentsService.getCertificates).not.toHaveBeenCalled();
  });

  it('should refuse with 403 and not call the service when tenant_id is missing', () => {
    mockStudentsService.getAchievements.mockClear();
    expect(() =>
      recordsController.getAchievements('s1', noTenantReq, {}),
    ).toThrow(ForbiddenException);
    expect(mockStudentsService.getAchievements).not.toHaveBeenCalled();
  });

  it('should refuse with 403 and not call the service when tenant_id is missing', () => {
    mockStudentsService.getCounselingSessions.mockClear();
    expect(() => controller.getCounselingSessions(noTenantReq, {})).toThrow(
      ForbiddenException,
    );
    expect(mockStudentsService.getCounselingSessions).not.toHaveBeenCalled();
  });

  it('should refuse with 403 and not call the service when tenant_id is missing', () => {
    mockStudentsService.getCoursesCount.mockClear();
    expect(() => controller.getCoursesCount('s1', noTenantReq)).toThrow(
      ForbiddenException,
    );
    expect(mockStudentsService.getCoursesCount).not.toHaveBeenCalled();
  });

  describe('bulkImportStudents', () => {
    const bulkController = new StudentsBulkImportController(
      Object.assign(
        Object.create(StudentsService.prototype),
        mockStudentsService,
      ),
    );
    it('is backend-gated by the bulk_operations entitlement', () => {
      const handler = StudentsBulkImportController.prototype.bulkImportStudents;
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
        students: ['A', 'B'].map((first_name) => ({
          first_name,
          last_name: 'Student',
          admission_number: first_name,
          date_of_birth: '2010-01-01',
          gender: 'female',
          enrollment_date: '2026-01-01',
        })),
      };
      const req = authenticatedRequestFixture({
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
      });
      bulkController.bulkImportStudents(dto, req);
      expect(mockStudentsService.bulkImport).toHaveBeenCalledWith(
        dto.students,
        'tenant-1',
        'user-1',
      );
    });

    it('should refuse with 403 and not call the service when tenant_id is missing', () => {
      mockStudentsService.bulkImport.mockClear();
      const dto = { students: [] };
      const req = authenticatedRequestFixture({ user: { sub: 'user-1' } });
      expect(() => bulkController.bulkImportStudents(dto, req)).toThrow(
        ForbiddenException,
      );
      expect(mockStudentsService.bulkImport).not.toHaveBeenCalled();
    });

    it('should propagate errors from bulkImport', async () => {
      mockStudentsService.bulkImport.mockRejectedValue(
        new Error('Too many records'),
      );
      const dto = { students: [] };
      await expect(
        bulkController.bulkImportStudents(
          dto,
          authenticatedRequestFixture({ user: { sub: 'u1', tenant_id: 't1' } }),
        ),
      ).rejects.toThrow('Too many records');
    });
  });
});
