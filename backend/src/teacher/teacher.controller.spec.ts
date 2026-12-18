import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { TeacherController } from './teacher.controller';
import { TeacherClassesController } from './teacher-classes.controller';
import { TeacherAssessmentsController } from './teacher-assessments.controller';
import { TeacherAssessmentReadsController } from './teacher-assessment-reads.controller';
import { TeacherGradesController } from './teacher-grades.controller';
import { TeacherAnalyticsController } from './teacher-analytics.controller';
import { TeacherParentsController } from './teacher-parents.controller';
import { TeacherDiscoveryController } from './teacher-discovery.controller';
import { TeacherHomeworkController } from './teacher-homework.controller';
import { TeacherService } from './teacher.service';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { expectRefusal, fixture } from '../auth/refusal-proof.spec-helper';
import { UnauthorizedException } from '@nestjs/common';

describe('TeacherController', () => {
  let controller: any;

  const mockOwnership = { assertCanImport: jest.fn() };

  const mockTeacherService = {
    getStaffRecord: jest.fn(),
    getTeacherClasses: jest.fn(),
    getTimetable: jest.fn(),
    getTeacherStats: jest.fn(),
    getLMSStats: jest.fn(),
    getTeacherAssignments: jest.fn(),
    getClassEnrollments: jest.fn(),
    getClassGrades: jest.fn(),
    getTeacherMaterials: jest.fn(),
    getRecentAssignments: jest.fn(),
    getRecentSubmissions: jest.fn(),
    getCurrentTerm: jest.fn(),
    getTeacherStudents: jest.fn(),
    getHomework: jest.fn(),
    createHomework: jest.fn(),
    getMyClasses: jest.fn(),
    getClassRoster: jest.fn(),
    getTeacherSubjects: jest.fn(),
    getTeacherCourses: jest.fn(),
    getClassesAndSubjects: jest.fn(),
    getTeacherAssessments: jest.fn(),
    createAssessment: jest.fn(),
    deleteAssessment: jest.fn(),
    getAssessmentDetail: jest.fn(),
    getAssessmentRoster: jest.fn(),
    saveGrades: jest.fn(),
    getAnalyticsClasses: jest.fn(),
    getAnalyticsPerformance: jest.fn(),
    getAssignmentStats: jest.fn(),
    getClassParents: jest.fn(),
    getAllParents: jest.fn(),
    getParentsByIds: jest.fn(),
    getTermAssessments: jest.fn(),
    getCATs: jest.fn(),
    getGradeStatus: jest.fn(),
    getClassStudentCount: jest.fn(),
  };

  const mockReq = {
    user: { sub: 'user-1' },
    tenantId: 'tenant-1',
    userRoles: ['teacher'],
    authorizedRoles: ['teacher'],
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        TeacherController,
        TeacherClassesController,
        TeacherAssessmentsController,
        TeacherAssessmentReadsController,
        TeacherGradesController,
        TeacherAnalyticsController,
        TeacherParentsController,
        TeacherDiscoveryController,
        TeacherHomeworkController,
      ],
      providers: [
        { provide: TeacherService, useValue: mockTeacherService },
        { provide: GradesOwnershipService, useValue: mockOwnership },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const subControllers = [
      module.get(TeacherController),
      module.get(TeacherClassesController),
      module.get(TeacherAssessmentsController),
      module.get(TeacherAssessmentReadsController),
      module.get(TeacherGradesController),
      module.get(TeacherAnalyticsController),
      module.get(TeacherParentsController),
      module.get(TeacherDiscoveryController),
      module.get(TeacherHomeworkController),
    ];
    controller = {};
    for (const ctrl of subControllers) {
      let proto = Object.getPrototypeOf(ctrl);
      while (proto && proto !== Object.prototype) {
        for (const key of Object.getOwnPropertyNames(proto)) {
          if (
            key !== 'constructor' &&
            typeof (ctrl as any)[key] === 'function' &&
            !(key in controller)
          ) {
            controller[key] = (ctrl as any)[key].bind(ctrl);
          }
        }
        proto = Object.getPrototypeOf(proto);
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ── Profile ─────────────────────────────────────────────────────────

  describe('getStaffRecord', () => {
    it('should call teacherService.getStaffRecord with user sub and tenant', async () => {
      mockTeacherService.getStaffRecord.mockResolvedValue({ id: 'staff-1' });
      const result = await controller.getStaffRecord(mockReq);
      expect(mockTeacherService.getStaffRecord).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toEqual({ id: 'staff-1' });
    });
  });

  // ── Classes ─────────────────────────────────────────────────────────

  describe('getTeacherClasses', () => {
    it('should call teacherService.getTeacherClasses', async () => {
      mockTeacherService.getTeacherClasses.mockResolvedValue([
        { id: 'class-1' },
      ]);
      const result = await controller.getTeacherClasses(mockReq);
      expect(mockTeacherService.getTeacherClasses).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([{ id: 'class-1' }]);
    });
  });

  // ── Timetable ───────────────────────────────────────────────────────

  describe('getTimetable', () => {
    it('should call teacherService.getTimetable with optional date', async () => {
      mockTeacherService.getTimetable.mockResolvedValue([]);
      const result = await controller.getTimetable(mockReq, '2026-04-04');
      expect(mockTeacherService.getTimetable).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        '2026-04-04',
      );
      expect(result).toEqual([]);
    });
  });

  // ── Stats ───────────────────────────────────────────────────────────

  describe('getTeacherStats', () => {
    it('should call teacherService.getTeacherStats', async () => {
      mockTeacherService.getTeacherStats.mockResolvedValue({ classCount: 3 });
      const result = await controller.getTeacherStats(mockReq);
      expect(mockTeacherService.getTeacherStats).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual({ classCount: 3 });
    });
  });

  describe('getLMSStats', () => {
    it('should call teacherService.getLMSStats', async () => {
      mockTeacherService.getLMSStats.mockResolvedValue({ coursesCreated: 5 });
      const result = await controller.getLMSStats(mockReq);
      expect(mockTeacherService.getLMSStats).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toEqual({ coursesCreated: 5 });
    });
  });

  // ── Assignments ─────────────────────────────────────────────────────

  describe('getTeacherAssignments', () => {
    it('should call teacherService.getTeacherAssignments', async () => {
      mockTeacherService.getTeacherAssignments.mockResolvedValue([]);
      const result = await controller.getTeacherAssignments(mockReq);
      expect(mockTeacherService.getTeacherAssignments).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toEqual([]);
    });
  });

  describe('getRecentAssignments', () => {
    it('should call teacherService.getRecentAssignments with default limit', async () => {
      mockTeacherService.getRecentAssignments.mockResolvedValue([]);
      const result = await controller.getRecentAssignments(mockReq, undefined);
      expect(mockTeacherService.getRecentAssignments).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        5,
      );
      expect(result).toEqual([]);
    });

    it('should call teacherService.getRecentAssignments with custom limit', async () => {
      mockTeacherService.getRecentAssignments.mockResolvedValue([]);
      await controller.getRecentAssignments(mockReq, 10);
      expect(mockTeacherService.getRecentAssignments).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        10,
      );
    });
  });

  // ── Enrollments & Grades ────────────────────────────────────────────

  describe('getClassEnrollments', () => {
    it('should call teacherService.getClassEnrollments with classId and tenant', async () => {
      mockTeacherService.getClassEnrollments.mockResolvedValue([]);
      const result = await controller.getClassEnrollments(mockReq, 'class-1');
      expect(mockTeacherService.getClassEnrollments).toHaveBeenCalledWith(
        'class-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  describe('getClassGrades', () => {
    it('should call teacherService.getClassGrades with classId, subjectId, tenant, and optional termId', async () => {
      mockTeacherService.getClassGrades.mockResolvedValue([]);
      const result = await controller.getClassGrades(
        mockReq,
        'class-1',
        'subj-1',
        'term-1',
      );
      expect(mockTeacherService.getClassGrades).toHaveBeenCalledWith(
        'class-1',
        'subj-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
        'term-1',
      );
      expect(result).toEqual([]);
    });
  });

  // ── Materials ───────────────────────────────────────────────────────

  describe('getTeacherMaterials', () => {
    it('should call teacherService.getTeacherMaterials with user sub', () => {
      mockTeacherService.getTeacherMaterials.mockResolvedValue([]);
      const result = controller.getTeacherMaterials(mockReq);
      expect(mockTeacherService.getTeacherMaterials).toHaveBeenCalledWith(
        'user-1',
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  // ── Submissions ─────────────────────────────────────────────────────

  describe('getRecentSubmissions', () => {
    it('should call teacherService.getRecentSubmissions with default limit', async () => {
      mockTeacherService.getRecentSubmissions.mockResolvedValue([]);
      const result = await controller.getRecentSubmissions(mockReq, undefined);
      expect(mockTeacherService.getRecentSubmissions).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        10,
      );
      expect(result).toEqual([]);
    });
  });

  // ── Current Term ────────────────────────────────────────────────────

  describe('getCurrentTerm', () => {
    it('should return null when staff record not found', async () => {
      mockTeacherService.getStaffRecord.mockResolvedValue(null);
      const result = await controller.getCurrentTerm(mockReq);
      expect(result).toBeNull();
    });

    it('should call getCurrentTerm with staff tenant_id', async () => {
      mockTeacherService.getStaffRecord.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockTeacherService.getCurrentTerm.mockResolvedValue({ id: 'term-1' });
      const result = await controller.getCurrentTerm(mockReq);
      expect(mockTeacherService.getCurrentTerm).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual({ id: 'term-1' });
    });
  });

  // ── Students ────────────────────────────────────────────────────────

  describe('getTeacherStudents', () => {
    it('should call teacherService.getTeacherStudents', async () => {
      mockTeacherService.getTeacherStudents.mockResolvedValue([]);
      const result = await controller.getTeacherStudents(mockReq);
      expect(mockTeacherService.getTeacherStudents).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  // ── Homework ────────────────────────────────────────────────────────

  describe('getHomework', () => {
    it('should call teacherService.getHomework with optional classId', async () => {
      mockTeacherService.getHomework.mockResolvedValue([]);
      const result = await controller.getHomework(mockReq, 'class-1');
      expect(mockTeacherService.getHomework).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        'class-1',
      );
      expect(result).toEqual([]);
    });
  });

  describe('createHomework', () => {
    it('should call teacherService.createHomework with dto enriched with user and tenant', async () => {
      const dto = { title: 'Math HW', class_id: 'class-1' } as any;
      mockTeacherService.createHomework.mockResolvedValue({ id: 'hw-1' });
      const result = await controller.createHomework(mockReq, dto);
      expect(mockTeacherService.createHomework).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Math HW',
          created_by: 'user-1',
          tenant_id: 'tenant-1',
          roles: mockReq.userRoles,
        }),
      );
      expect(result).toEqual({ id: 'hw-1' });
    });
  });

  // ── My Classes ──────────────────────────────────────────────────────

  describe('getMyClasses', () => {
    it('should call teacherService.getMyClasses', async () => {
      mockTeacherService.getMyClasses.mockResolvedValue([]);
      const result = await controller.getMyClasses(mockReq);
      expect(mockTeacherService.getMyClasses).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  // ── Class Roster ────────────────────────────────────────────────────

  describe('getClassRoster', () => {
    it('should call teacherService.getClassRoster with classId and tenant', async () => {
      mockTeacherService.getClassRoster.mockResolvedValue([]);
      const result = await controller.getClassRoster(mockReq, 'class-1');
      expect(mockTeacherService.getClassRoster).toHaveBeenCalledWith(
        'class-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  // ── Subjects & Courses ──────────────────────────────────────────────

  describe('getSubjects', () => {
    it('should call teacherService.getTeacherSubjects', async () => {
      mockTeacherService.getTeacherSubjects.mockResolvedValue([]);
      const result = await controller.getSubjects(mockReq);
      expect(mockTeacherService.getTeacherSubjects).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  describe('getCourses', () => {
    it('should call teacherService.getTeacherCourses', async () => {
      mockTeacherService.getTeacherCourses.mockResolvedValue([]);
      const result = await controller.getCourses(mockReq);
      expect(mockTeacherService.getTeacherCourses).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  describe('getClassesAndSubjects', () => {
    it('should call teacherService.getClassesAndSubjects', async () => {
      mockTeacherService.getClassesAndSubjects.mockResolvedValue([]);
      const result = await controller.getClassesAndSubjects(mockReq);
      expect(mockTeacherService.getClassesAndSubjects).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  // ── Assessments ─────────────────────────────────────────────────────

  describe('getAssessments', () => {
    it('should call teacherService.getTeacherAssessments', async () => {
      mockTeacherService.getTeacherAssessments.mockResolvedValue([]);
      const result = await controller.getAssessments(mockReq);
      expect(mockTeacherService.getTeacherAssessments).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  describe('createAssessment', () => {
    it('should call teacherService.createAssessment with dto enriched with tenant', async () => {
      const dto = { name: 'Test 1', class_id: 'class-1' } as any;
      mockTeacherService.createAssessment.mockResolvedValue({ id: 'assess-1' });
      const result = await controller.createAssessment(mockReq, dto);
      expect(mockTeacherService.createAssessment).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Test 1', tenant_id: 'tenant-1' }),
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual({ id: 'assess-1' });
    });
  });

  describe('deleteAssessment', () => {
    it('should call teacherService.deleteAssessment with assessmentId and tenant', async () => {
      mockTeacherService.deleteAssessment.mockResolvedValue({ deleted: true });
      const result = await controller.deleteAssessment(mockReq, 'assess-1');
      expect(mockTeacherService.deleteAssessment).toHaveBeenCalledWith(
        'assess-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual({ deleted: true });
    });
  });

  describe('getAssessmentDetail', () => {
    it('should call teacherService.getAssessmentDetail', async () => {
      mockTeacherService.getAssessmentDetail.mockResolvedValue({
        id: 'assess-1',
      });
      const result = await controller.getAssessmentDetail(mockReq, 'assess-1');
      expect(mockTeacherService.getAssessmentDetail).toHaveBeenCalledWith(
        'assess-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual({ id: 'assess-1' });
    });
  });

  describe('getAssessmentRoster', () => {
    it('should call teacherService.getAssessmentRoster', async () => {
      mockTeacherService.getAssessmentRoster.mockResolvedValue([]);
      const query = { limit: 42, after: 'cursor-1' } as any;
      const result = await controller.getAssessmentRoster(
        mockReq,
        'assess-1',
        query,
      );
      expect(mockTeacherService.getAssessmentRoster).toHaveBeenCalledWith(
        'assess-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
        query,
      );
      expect(result).toEqual([]);
    });
  });

  describe('saveGrades', () => {
    it('should call teacherService.saveGrades with assessmentId, grades, user sub, and tenant', async () => {
      const dto = { grades: [{ student_id: 's-1', score: 85 }] } as any;
      mockTeacherService.saveGrades.mockResolvedValue({ saved: 1 });
      const result = await controller.saveGrades(mockReq, 'assess-1', dto);
      expect(mockTeacherService.saveGrades).toHaveBeenCalledWith(
        'assess-1',
        dto.grades,
        'user-1',
        'tenant-1',
        ['teacher'],
      );
      expect(result).toEqual({ saved: 1 });
    });
  });

  // ── Analytics ───────────────────────────────────────────────────────

  describe('getAnalyticsClasses', () => {
    it('should call teacherService.getAnalyticsClasses', async () => {
      mockTeacherService.getAnalyticsClasses.mockResolvedValue([]);
      const result = await controller.getAnalyticsClasses(mockReq);
      expect(mockTeacherService.getAnalyticsClasses).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  describe('getAnalyticsPerformance', () => {
    it('should call teacherService.getAnalyticsPerformance', async () => {
      mockTeacherService.getAnalyticsPerformance.mockResolvedValue({});
      const result = await controller.getAnalyticsPerformance(mockReq);
      expect(mockTeacherService.getAnalyticsPerformance).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual({});
    });
  });

  describe('getAssignmentStats', () => {
    it('should call teacherService.getAssignmentStats', async () => {
      mockTeacherService.getAssignmentStats.mockResolvedValue({});
      const result = await controller.getAssignmentStats(mockReq);
      expect(mockTeacherService.getAssignmentStats).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toEqual({});
    });
  });

  // ── Parents ─────────────────────────────────────────────────────────

  describe('getClassParents', () => {
    it('should call teacherService.getClassParents with classId, userId, tenant and roles', async () => {
      mockTeacherService.getClassParents.mockResolvedValue([]);
      const result = await controller.getClassParents(mockReq, 'class-1');
      // SECURITY: userId + roles are threaded so the service can gate non-admin
      // teachers to their OWN classes (cross-class IDOR / guardian-PII leak).
      expect(mockTeacherService.getClassParents).toHaveBeenCalledWith(
        'class-1',
        'user-1',
        'tenant-1',
        ['teacher'],
      );
      expect(result).toEqual([]);
    });

    it('passes an empty roles array when req.userRoles is undefined', async () => {
      mockTeacherService.getClassParents.mockResolvedValue([]);
      const reqNoRoles = {
        user: { sub: 'user-1' },
        tenantId: 'tenant-1',
      } as any;
      await controller.getClassParents(reqNoRoles, 'class-1');
      expect(mockTeacherService.getClassParents).toHaveBeenCalledWith(
        'class-1',
        'user-1',
        'tenant-1',
        [],
      );
    });
  });

  describe('getAllParents', () => {
    it('should call teacherService.getAllParents', async () => {
      mockTeacherService.getAllParents.mockResolvedValue([]);
      const result = await controller.getAllParents(mockReq);
      expect(mockTeacherService.getAllParents).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
        undefined, // AE-03: the route passes its validated page query (absent here)
      );
      expect(result).toEqual([]);
    });
  });

  describe('getParentsByIds', () => {
    it('should call teacherService.getParentsByIds with ids and tenant', async () => {
      const dto = { ids: ['p-1', 'p-2'] } as any;
      mockTeacherService.getParentsByIds.mockResolvedValue([]);
      const result = await controller.getParentsByIds(mockReq, dto);
      expect(mockTeacherService.getParentsByIds).toHaveBeenCalledWith(
        ['p-1', 'p-2'],
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  // ── Term Assessments & CATs ─────────────────────────────────────────

  describe('getTermAssessments', () => {
    it('should call teacherService.getTermAssessments with tenant', async () => {
      mockTeacherService.getTermAssessments.mockResolvedValue([]);
      const result = await controller.getTermAssessments(mockReq);
      expect(mockTeacherService.getTermAssessments).toHaveBeenCalledWith(
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });
  });

  describe('getCATs', () => {
    it('should call teacherService.getCATs with classId, termId, and tenant', async () => {
      mockTeacherService.getCATs.mockResolvedValue([]);
      const result = await controller.getCATs(mockReq, 'class-1', 'term-1');
      expect(mockTeacherService.getCATs).toHaveBeenCalledWith(
        'class-1',
        'term-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual([]);
    });

    it('forwards undefined classId/termId for the unfiltered case', async () => {
      mockTeacherService.getCATs.mockResolvedValue([]);
      await controller.getCATs(mockReq);
      expect(mockTeacherService.getCATs).toHaveBeenCalledWith(
        undefined,
        undefined,
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });
  });

  describe('getGradeStatus', () => {
    it('should call teacherService.getGradeStatus with classId, subjectId, and tenant', async () => {
      mockTeacherService.getGradeStatus.mockResolvedValue({ complete: true });
      const result = await controller.getGradeStatus(
        mockReq,
        'class-1',
        'subj-1',
      );
      expect(mockTeacherService.getGradeStatus).toHaveBeenCalledWith(
        'class-1',
        'subj-1',
        'tenant-1',
      );
      expect(result).toEqual({ complete: true });
    });

    // IDOR guard: the ownership check runs (with the caller identity) before
    // any grade-status read, so a plain teacher can't query completion counts
    // for a class/subject they don't teach.
    it('enforces assertCanImport before delegating', async () => {
      mockOwnership.assertCanImport.mockClear();
      mockTeacherService.getGradeStatus.mockResolvedValue({});
      await controller.getGradeStatus(mockReq, 'class-9', 'subj-9');
      expect(mockOwnership.assertCanImport).toHaveBeenCalledWith(
        'class-9',
        'subj-9',
        'tenant-1',
        mockReq.user.sub,
        expect.any(Array),
      );
    });

    it('propagates a 403 from assertCanImport and does NOT read grade-status', async () => {
      mockOwnership.assertCanImport.mockRejectedValueOnce(
        new ForbiddenException('Not assigned'),
      );
      mockTeacherService.getGradeStatus.mockClear();
      await expect(
        controller.getGradeStatus(mockReq, 'class-x', 'subj-x'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockTeacherService.getGradeStatus).not.toHaveBeenCalled();
    });
  });

  // ── Class Student Count ─────────────────────────────────────────────

  describe('getClassStudentCount', () => {
    it('should return count wrapped in object', async () => {
      mockTeacherService.getClassStudentCount.mockResolvedValue(25);
      const result = await controller.getClassStudentCount(mockReq, 'class-1');
      expect(mockTeacherService.getClassStudentCount).toHaveBeenCalledWith(
        'class-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual({ count: 25 });
    });
  });

  // ========== Branch coverage: ?? falsy paths (missing tenantId) ==========
  describe('branch coverage — missing tenantId triggers ?? falsy path', () => {
    const reqNoTenant = { user: { sub: 'u1' } } as any; // no tenantId property

    it('getStaffRecord with missing tenantId', async () => {
      mockTeacherService.getStaffRecord.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.getStaffRecord(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getStaffRecord).not.toHaveBeenCalled();
    });

    it('getTeacherClasses with missing tenantId', async () => {
      mockTeacherService.getTeacherClasses.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getTeacherClasses(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTeacherClasses).not.toHaveBeenCalled();
    });

    it('getTimetable with missing tenantId and no date', async () => {
      mockTeacherService.getTimetable.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getTimetable(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTimetable).not.toHaveBeenCalled();
    });

    it('getTimetable with date param', async () => {
      mockTeacherService.getTimetable.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getTimetable(reqNoTenant, '2024-03-15'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTimetable).not.toHaveBeenCalled();
    });

    it('getTeacherStats with missing tenantId', async () => {
      mockTeacherService.getTeacherStats.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.getTeacherStats(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTeacherStats).not.toHaveBeenCalled();
    });

    it('getLMSStats with missing tenantId', async () => {
      mockTeacherService.getLMSStats.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.getLMSStats(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getLMSStats).not.toHaveBeenCalled();
    });

    it('getTeacherAssignments with missing tenantId', async () => {
      mockTeacherService.getTeacherAssignments.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getTeacherAssignments(reqNoTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTeacherAssignments).not.toHaveBeenCalled();
    });

    it('getClassEnrollments with missing tenantId', async () => {
      mockTeacherService.getClassEnrollments.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getClassEnrollments(reqNoTenant, 'c1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getClassEnrollments).not.toHaveBeenCalled();
    });

    it('getClassGrades with missing tenantId and optional termId', async () => {
      mockTeacherService.getClassGrades.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getClassGrades(reqNoTenant, 'c1', 's1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getClassGrades).not.toHaveBeenCalled();
    });

    it('getClassGrades with termId', async () => {
      mockTeacherService.getClassGrades.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getClassGrades(reqNoTenant, 'c1', 's1', 'term-1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getClassGrades).not.toHaveBeenCalled();
    });

    it('getRecentAssignments with missing tenantId and default limit', async () => {
      mockTeacherService.getRecentAssignments.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getRecentAssignments(reqNoTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getRecentAssignments).not.toHaveBeenCalled();
    });

    it('getRecentAssignments with custom limit', async () => {
      mockTeacherService.getRecentAssignments.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getRecentAssignments(reqNoTenant, 10),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getRecentAssignments).not.toHaveBeenCalled();
    });

    it('getRecentSubmissions with missing tenantId and default limit', async () => {
      mockTeacherService.getRecentSubmissions.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getRecentSubmissions(reqNoTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getRecentSubmissions).not.toHaveBeenCalled();
    });

    it('getRecentSubmissions with custom limit', async () => {
      mockTeacherService.getRecentSubmissions.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getRecentSubmissions(reqNoTenant, 20),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getRecentSubmissions).not.toHaveBeenCalled();
    });

    it('getCurrentTerm with missing tenantId — staff is null', async () => {
      mockTeacherService.getStaffRecord.mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() => controller.getCurrentTerm(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getCurrentTerm).not.toHaveBeenCalled();
    });

    it('getCurrentTerm with missing tenantId — staff exists', async () => {
      mockTeacherService.getStaffRecord.mockResolvedValue({ tenant_id: 't-x' });
      mockTeacherService.getCurrentTerm.mockResolvedValue({ id: 'term-1' });
      await expect(
        Promise.resolve().then(() => controller.getCurrentTerm(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getCurrentTerm).not.toHaveBeenCalled();
    });

    it('getTeacherStudents with missing tenantId', async () => {
      mockTeacherService.getTeacherStudents.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getTeacherStudents(reqNoTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTeacherStudents).not.toHaveBeenCalled();
    });

    it('getHomework with missing tenantId and no classId', async () => {
      mockTeacherService.getHomework.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getHomework(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getHomework).not.toHaveBeenCalled();
    });

    it('getHomework with classId', async () => {
      mockTeacherService.getHomework.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getHomework(reqNoTenant, 'c1')),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getHomework).not.toHaveBeenCalled();
    });

    it('createHomework with missing tenantId', async () => {
      mockTeacherService.createHomework.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.createHomework(reqNoTenant, { title: 'HW' }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.createHomework).not.toHaveBeenCalled();
    });

    it('getMyClasses with missing tenantId', async () => {
      mockTeacherService.getMyClasses.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getMyClasses(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getMyClasses).not.toHaveBeenCalled();
    });

    it('getClassRoster with missing tenantId', async () => {
      mockTeacherService.getClassRoster.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getClassRoster(reqNoTenant, 'c1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getClassRoster).not.toHaveBeenCalled();
    });

    it('getSubjects with missing tenantId', async () => {
      mockTeacherService.getTeacherSubjects.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getSubjects(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTeacherSubjects).not.toHaveBeenCalled();
    });

    it('getCourses with missing tenantId', async () => {
      mockTeacherService.getTeacherCourses.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getCourses(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTeacherCourses).not.toHaveBeenCalled();
    });

    it('getClassesAndSubjects with missing tenantId', async () => {
      mockTeacherService.getClassesAndSubjects.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getClassesAndSubjects(reqNoTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getClassesAndSubjects).not.toHaveBeenCalled();
    });

    it('getAssessments with missing tenantId', async () => {
      mockTeacherService.getTeacherAssessments.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getAssessments(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTeacherAssessments).not.toHaveBeenCalled();
    });

    it('createAssessment with missing tenantId', async () => {
      mockTeacherService.createAssessment.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.createAssessment(reqNoTenant, { name: 'Test' }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.createAssessment).not.toHaveBeenCalled();
    });

    it('deleteAssessment with missing tenantId', async () => {
      mockTeacherService.deleteAssessment.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.deleteAssessment(reqNoTenant, 'a1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.deleteAssessment).not.toHaveBeenCalled();
    });

    it('getAssessmentDetail with missing tenantId', async () => {
      mockTeacherService.getAssessmentDetail.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.getAssessmentDetail(reqNoTenant, 'a1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getAssessmentDetail).not.toHaveBeenCalled();
    });

    it('getAssessmentRoster with missing tenantId', async () => {
      mockTeacherService.getAssessmentRoster.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getAssessmentRoster(reqNoTenant, 'a1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getAssessmentRoster).not.toHaveBeenCalled();
    });

    it('saveGrades with missing tenantId', async () => {
      mockTeacherService.saveGrades.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.saveGrades(reqNoTenant, 'a1', { grades: [] }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.saveGrades).not.toHaveBeenCalled();
    });

    it('getAnalyticsClasses with missing tenantId', async () => {
      mockTeacherService.getAnalyticsClasses.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getAnalyticsClasses(reqNoTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getAnalyticsClasses).not.toHaveBeenCalled();
    });

    it('getAnalyticsPerformance with missing tenantId', async () => {
      mockTeacherService.getAnalyticsPerformance.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getAnalyticsPerformance(reqNoTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getAnalyticsPerformance).not.toHaveBeenCalled();
    });

    it('getAssignmentStats with missing tenantId', async () => {
      mockTeacherService.getAssignmentStats.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.getAssignmentStats(reqNoTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getAssignmentStats).not.toHaveBeenCalled();
    });

    it('getClassParents with missing tenantId', async () => {
      mockTeacherService.getClassParents.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getClassParents(reqNoTenant, 'c1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getClassParents).not.toHaveBeenCalled();
    });

    it('getAllParents with missing tenantId', async () => {
      mockTeacherService.getAllParents.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getAllParents(reqNoTenant)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getAllParents).not.toHaveBeenCalled();
    });

    it('getParentsByIds with missing tenantId', async () => {
      mockTeacherService.getParentsByIds.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getParentsByIds(reqNoTenant, { ids: ['p1'] }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getParentsByIds).not.toHaveBeenCalled();
    });

    it('getTermAssessments with missing tenantId', async () => {
      mockTeacherService.getTermAssessments.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getTermAssessments(reqNoTenant),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getTermAssessments).not.toHaveBeenCalled();
    });

    it('getCATs with missing tenantId', async () => {
      mockTeacherService.getCATs.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getCATs(reqNoTenant, 'c1', 't1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getCATs).not.toHaveBeenCalled();
    });

    it('getGradeStatus with missing tenantId', async () => {
      mockTeacherService.getGradeStatus.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.getGradeStatus(reqNoTenant, 'c1', 's1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getGradeStatus).not.toHaveBeenCalled();
    });

    it('getClassStudentCount with missing tenantId', async () => {
      mockTeacherService.getClassStudentCount.mockResolvedValue(0);
      await expect(
        Promise.resolve().then(() =>
          controller.getClassStudentCount(reqNoTenant, 'c1'),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTeacherService.getClassStudentCount).not.toHaveBeenCalled();
    });
  });

  // ========== BOTH-BRANCH COVERAGE ==========
  describe('both-branch coverage for ?? and ?: operators', () => {
    // ── getTimetable: date present and absent ──
    it('getTimetable with date param', async () => {
      mockTeacherService.getTimetable.mockResolvedValue([]);
      await controller.getTimetable(mockReq, '2026-03-15');
      expect(mockTeacherService.getTimetable).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        '2026-03-15',
      );
    });

    it('getTimetable without date param', async () => {
      mockTeacherService.getTimetable.mockResolvedValue([]);
      await controller.getTimetable(mockReq);
      expect(mockTeacherService.getTimetable).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        undefined,
      );
    });

    // ── getRecentAssignments: limit ternary — present and absent ──
    it('getRecentAssignments with limit param', async () => {
      mockTeacherService.getRecentAssignments.mockResolvedValue([]);
      await controller.getRecentAssignments(mockReq, 20);
      expect(mockTeacherService.getRecentAssignments).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        20,
      );
    });

    it('getRecentAssignments without limit defaults to 5', async () => {
      mockTeacherService.getRecentAssignments.mockResolvedValue([]);
      await controller.getRecentAssignments(mockReq);
      expect(mockTeacherService.getRecentAssignments).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        5,
      );
    });

    it('getRecentAssignments with limit=0 (falsy) defaults to 5', async () => {
      mockTeacherService.getRecentAssignments.mockResolvedValue([]);
      await controller.getRecentAssignments(mockReq, 0);
      expect(mockTeacherService.getRecentAssignments).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        5,
      );
    });

    // ── getRecentSubmissions: limit ternary — present and absent ──
    it('getRecentSubmissions with limit param', async () => {
      mockTeacherService.getRecentSubmissions.mockResolvedValue([]);
      await controller.getRecentSubmissions(mockReq, 25);
      expect(mockTeacherService.getRecentSubmissions).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        25,
      );
    });

    it('getRecentSubmissions without limit defaults to 10', async () => {
      mockTeacherService.getRecentSubmissions.mockResolvedValue([]);
      await controller.getRecentSubmissions(mockReq);
      expect(mockTeacherService.getRecentSubmissions).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        10,
      );
    });

    it('getRecentSubmissions with limit=0 (falsy) defaults to 10', async () => {
      mockTeacherService.getRecentSubmissions.mockResolvedValue([]);
      await controller.getRecentSubmissions(mockReq, 0);
      expect(mockTeacherService.getRecentSubmissions).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        10,
      );
    });

    // ── getCurrentTerm: staff null check — staff exists vs null ──
    it('getCurrentTerm returns null when staff is null', async () => {
      mockTeacherService.getStaffRecord.mockResolvedValue(null);
      const result = await controller.getCurrentTerm(mockReq);
      expect(result).toBeNull();
    });

    it('getCurrentTerm returns term when staff exists', async () => {
      mockTeacherService.getStaffRecord.mockResolvedValue({
        id: 'staff-1',
        tenant_id: 'tenant-1',
      });
      mockTeacherService.getCurrentTerm.mockResolvedValue({ id: 'term-1' });
      const result = await controller.getCurrentTerm(mockReq);
      expect(mockTeacherService.getCurrentTerm).toHaveBeenCalledWith(
        'tenant-1',
      );
      expect(result).toEqual({ id: 'term-1' });
    });

    // ── getClassGrades: termId present and absent ──
    it('getClassGrades with termId', async () => {
      mockTeacherService.getClassGrades.mockResolvedValue([]);
      await controller.getClassGrades(mockReq, 'c1', 's1', 'term-1');
      expect(mockTeacherService.getClassGrades).toHaveBeenCalledWith(
        'c1',
        's1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
        'term-1',
      );
    });

    it('getClassGrades without termId', async () => {
      mockTeacherService.getClassGrades.mockResolvedValue([]);
      await controller.getClassGrades(mockReq, 'c1', 's1');
      expect(mockTeacherService.getClassGrades).toHaveBeenCalledWith(
        'c1',
        's1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
        undefined,
      );
    });

    // ── getHomework: classId present and absent ──
    it('getHomework with classId', async () => {
      mockTeacherService.getHomework.mockResolvedValue([]);
      await controller.getHomework(mockReq, 'cls-1');
      expect(mockTeacherService.getHomework).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        'cls-1',
      );
    });

    it('getHomework without classId', async () => {
      mockTeacherService.getHomework.mockResolvedValue([]);
      await controller.getHomework(mockReq);
      expect(mockTeacherService.getHomework).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        undefined,
      );
    });

    // ── tenant present paths for all endpoints ──
    it('getStaffRecord with tenant present', async () => {
      mockTeacherService.getStaffRecord.mockResolvedValue({ id: 'staff-1' });
      await controller.getStaffRecord(mockReq);
      expect(mockTeacherService.getStaffRecord).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
    });

    it('getTeacherClasses with tenant present', async () => {
      mockTeacherService.getTeacherClasses.mockResolvedValue([]);
      await controller.getTeacherClasses(mockReq);
      expect(mockTeacherService.getTeacherClasses).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getTeacherStats with tenant present', async () => {
      mockTeacherService.getTeacherStats.mockResolvedValue({});
      await controller.getTeacherStats(mockReq);
      expect(mockTeacherService.getTeacherStats).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getLMSStats with tenant present', async () => {
      mockTeacherService.getLMSStats.mockResolvedValue({});
      await controller.getLMSStats(mockReq);
      expect(mockTeacherService.getLMSStats).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
    });

    it('getTeacherAssignments with tenant present', async () => {
      mockTeacherService.getTeacherAssignments.mockResolvedValue([]);
      await controller.getTeacherAssignments(mockReq);
      expect(mockTeacherService.getTeacherAssignments).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
    });

    it('getClassEnrollments with tenant present', async () => {
      mockTeacherService.getClassEnrollments.mockResolvedValue([]);
      await controller.getClassEnrollments(mockReq, 'c1');
      expect(mockTeacherService.getClassEnrollments).toHaveBeenCalledWith(
        'c1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getTeacherStudents with tenant present', async () => {
      mockTeacherService.getTeacherStudents.mockResolvedValue([]);
      await controller.getTeacherStudents(mockReq);
      expect(mockTeacherService.getTeacherStudents).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('createHomework with tenant present', async () => {
      mockTeacherService.createHomework.mockResolvedValue({ id: 'hw1' });
      await controller.createHomework(mockReq, { title: 'Math HW' } as any);
      expect(mockTeacherService.createHomework).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Math HW',
          created_by: 'user-1',
          tenant_id: 'tenant-1',
          roles: mockReq.authorizedRoles,
        }),
      );
    });

    it('getMyClasses with tenant present', async () => {
      mockTeacherService.getMyClasses.mockResolvedValue([]);
      await controller.getMyClasses(mockReq);
      expect(mockTeacherService.getMyClasses).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getClassRoster with tenant present', async () => {
      mockTeacherService.getClassRoster.mockResolvedValue([]);
      await controller.getClassRoster(mockReq, 'c1');
      expect(mockTeacherService.getClassRoster).toHaveBeenCalledWith(
        'c1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getSubjects with tenant present', async () => {
      mockTeacherService.getTeacherSubjects.mockResolvedValue([]);
      await controller.getSubjects(mockReq);
      expect(mockTeacherService.getTeacherSubjects).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getCourses with tenant present', async () => {
      mockTeacherService.getTeacherCourses.mockResolvedValue([]);
      await controller.getCourses(mockReq);
      expect(mockTeacherService.getTeacherCourses).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getClassesAndSubjects with tenant present', async () => {
      mockTeacherService.getClassesAndSubjects.mockResolvedValue([]);
      await controller.getClassesAndSubjects(mockReq);
      expect(mockTeacherService.getClassesAndSubjects).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getAssessments with tenant present', async () => {
      mockTeacherService.getTeacherAssessments.mockResolvedValue([]);
      await controller.getAssessments(mockReq);
      expect(mockTeacherService.getTeacherAssessments).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('createAssessment with tenant present', async () => {
      mockTeacherService.createAssessment.mockResolvedValue({ id: 'a1' });
      await controller.createAssessment(mockReq, { name: 'Test' } as any);
      expect(mockTeacherService.createAssessment).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Test', tenant_id: 'tenant-1' }),
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('deleteAssessment with tenant present', async () => {
      mockTeacherService.deleteAssessment.mockResolvedValue({});
      await controller.deleteAssessment(mockReq, 'a1');
      expect(mockTeacherService.deleteAssessment).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getAssessmentDetail with tenant present', async () => {
      mockTeacherService.getAssessmentDetail.mockResolvedValue({});
      await controller.getAssessmentDetail(mockReq, 'a1');
      expect(mockTeacherService.getAssessmentDetail).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getAssessmentRoster with tenant present', async () => {
      mockTeacherService.getAssessmentRoster.mockResolvedValue([]);
      await controller.getAssessmentRoster(mockReq, 'a1');
      expect(mockTeacherService.getAssessmentRoster).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
        expect.objectContaining({ limit: 100 }),
      );
    });

    it('saveGrades with tenant present', async () => {
      mockTeacherService.saveGrades.mockResolvedValue({});
      await controller.saveGrades(mockReq, 'a1', { grades: [] } as any);
      expect(mockTeacherService.saveGrades).toHaveBeenCalledWith(
        'a1',
        [],
        'user-1',
        'tenant-1',
        ['teacher'],
      );
    });

    it('getAnalyticsClasses with tenant present', async () => {
      mockTeacherService.getAnalyticsClasses.mockResolvedValue([]);
      await controller.getAnalyticsClasses(mockReq);
      expect(mockTeacherService.getAnalyticsClasses).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getAnalyticsPerformance with tenant present', async () => {
      mockTeacherService.getAnalyticsPerformance.mockResolvedValue({});
      await controller.getAnalyticsPerformance(mockReq);
      expect(mockTeacherService.getAnalyticsPerformance).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getAssignmentStats with tenant present', async () => {
      mockTeacherService.getAssignmentStats.mockResolvedValue({});
      await controller.getAssignmentStats(mockReq);
      expect(mockTeacherService.getAssignmentStats).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
    });

    it('getClassParents with tenant present', async () => {
      mockTeacherService.getClassParents.mockResolvedValue([]);
      await controller.getClassParents(mockReq, 'c1');
      expect(mockTeacherService.getClassParents).toHaveBeenCalledWith(
        'c1',
        'user-1',
        'tenant-1',
        ['teacher'],
      );
    });

    it('getAllParents with tenant present', async () => {
      mockTeacherService.getAllParents.mockResolvedValue([]);
      await controller.getAllParents(mockReq);
      expect(mockTeacherService.getAllParents).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
        undefined, // AE-03: the route passes its validated page query (absent here)
      );
    });

    it('getParentsByIds with tenant present', async () => {
      mockTeacherService.getParentsByIds.mockResolvedValue([]);
      await controller.getParentsByIds(mockReq, { ids: ['p1'] } as any);
      expect(mockTeacherService.getParentsByIds).toHaveBeenCalledWith(
        ['p1'],
        'user-1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getTermAssessments with tenant present', async () => {
      mockTeacherService.getTermAssessments.mockResolvedValue([]);
      await controller.getTermAssessments(mockReq);
      expect(mockTeacherService.getTermAssessments).toHaveBeenCalledWith(
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getCATs with tenant present', async () => {
      mockTeacherService.getCATs.mockResolvedValue([]);
      await controller.getCATs(mockReq, 'c1', 't1');
      expect(mockTeacherService.getCATs).toHaveBeenCalledWith(
        'c1',
        't1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
    });

    it('getGradeStatus with tenant present', async () => {
      mockTeacherService.getGradeStatus.mockResolvedValue({});
      await controller.getGradeStatus(mockReq, 'c1', 's1');
      expect(mockTeacherService.getGradeStatus).toHaveBeenCalledWith(
        'c1',
        's1',
        'tenant-1',
      );
    });

    it('getClassStudentCount with tenant present', async () => {
      mockTeacherService.getClassStudentCount.mockResolvedValue(30);
      const result = await controller.getClassStudentCount(mockReq, 'c1');
      expect(mockTeacherService.getClassStudentCount).toHaveBeenCalledWith(
        'c1',
        'tenant-1',
        { userId: 'user-1', roles: ['teacher'] },
      );
      expect(result).toEqual({ count: 30 });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getStaffRecord — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getStaffRecord(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTeacherClasses — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getTeacherClasses(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTimetable — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getTimetable(
          fixture({ user: { sub: '', tenant_id: '' } }),
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTeacherStats — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getTeacherStats(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getLMSStats — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getLMSStats(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTeacherAssignments — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getTeacherAssignments(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getClassEnrollments — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getClassEnrollments(
          fixture({ user: { sub: '', tenant_id: '' } }),
          'param1',
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getClassGrades — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getClassGrades(
          fixture({ user: { sub: '', tenant_id: '' } }),
          'param1',
          'param1',
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTeacherMaterials — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getTeacherMaterials(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  it('getRecentAssignments — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getRecentAssignments(
          fixture({ user: { sub: '', tenant_id: '' } }),
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getRecentSubmissions — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getRecentSubmissions(
          fixture({ user: { sub: '', tenant_id: '' } }),
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getCurrentTerm — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getCurrentTerm(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTeacherStudents — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getTeacherStudents(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getHomework — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getHomework(
          fixture({ user: { sub: '', tenant_id: '' } }),
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createHomework — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.createHomework(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getMyClasses — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getMyClasses(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getClassRoster — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getClassRoster(
          fixture({ user: { sub: '', tenant_id: '' } }),
          'param1',
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getSubjects — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getSubjects(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getCourses — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getCourses(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getClassesAndSubjects — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getClassesAndSubjects(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getAssessments — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getAssessments(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createAssessment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.createAssessment(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('deleteAssessment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.deleteAssessment(
          fixture({ user: { sub: '', tenant_id: '' } }),
          'param1',
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getAssessmentDetail — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getAssessmentDetail(
          fixture({ user: { sub: '', tenant_id: '' } }),
          'param1',
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getAssessmentRoster — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getAssessmentRoster(
          fixture({ user: { sub: '', tenant_id: '' } }),
          'param1',
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('saveGrades — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.saveGrades(
          fixture({ user: { sub: '', tenant_id: '' } }),
          'param1',
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getAnalyticsClasses — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getAnalyticsClasses(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getAnalyticsPerformance — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getAnalyticsPerformance(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getAssignmentStats — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getAssignmentStats(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getClassParents — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getClassParents(
          fixture({ user: { sub: '', tenant_id: '' } }),
          'param1',
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getAllParents — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getAllParents(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  it('getParentsByIds — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getParentsByIds(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTermAssessments — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getTermAssessments(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getCATs — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getCATs(
          fixture({ user: { sub: '', tenant_id: '' } }),
          undefined,
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getGradeStatus — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getGradeStatus(
          fixture({ user: { sub: '', tenant_id: '' } }),
          undefined,
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getClassStudentCount — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockOwnership, mockTeacherService, mockReq },
      () =>
        controller.getClassStudentCount(
          fixture({ user: { sub: '', tenant_id: '' } }),
          'param1',
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  // ========== NULL USER BRANCH COVERAGE ==========
  describe('null user / empty user — falsy arm of every ?? || ?. operator', () => {
    it('getStaffRecord null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getStaffRecord(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getStaffRecord empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getStaffRecord(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTeacherClasses null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherClasses(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTeacherClasses empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherClasses(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTimetable null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTimetable(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTimetable empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTimetable(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTeacherStats null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherStats(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTeacherStats empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherStats(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getLMSStats null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getLMSStats(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getLMSStats empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getLMSStats(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTeacherAssignments null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherAssignments(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTeacherAssignments empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherAssignments(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassEnrollments null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassEnrollments(fixture({}), 'c1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassEnrollments empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassEnrollments(fixture({ user: {} }), 'c1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassGrades null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassGrades(fixture({}), 'c1', 's1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassGrades empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassGrades(fixture({ user: {} }), 'c1', 's1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTeacherMaterials null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherMaterials(fixture({})),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });
    it('getTeacherMaterials empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherMaterials(fixture({ user: {} })),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });
    it('getRecentAssignments null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getRecentAssignments(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getRecentAssignments empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getRecentAssignments(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getRecentSubmissions null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getRecentSubmissions(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getRecentSubmissions empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getRecentSubmissions(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getCurrentTerm null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getCurrentTerm(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getCurrentTerm empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getCurrentTerm(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTeacherStudents null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherStudents(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTeacherStudents empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTeacherStudents(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getHomework null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getHomework(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getHomework empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getHomework(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createHomework null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.createHomework(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createHomework empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.createHomework(fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getMyClasses null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getMyClasses(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getMyClasses empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getMyClasses(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassRoster null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassRoster(fixture({}), 'c1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassRoster empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassRoster(fixture({ user: {} }), 'c1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getSubjects null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getSubjects(fixture({})),
        TypeError,
      );
    });
    it('getSubjects empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getSubjects(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getCourses null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getCourses(fixture({})),
        TypeError,
      );
    });
    it('getCourses empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getCourses(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassesAndSubjects null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassesAndSubjects(fixture({})),
        TypeError,
      );
    });
    it('getClassesAndSubjects empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassesAndSubjects(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAssessments null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAssessments(fixture({})),
        TypeError,
      );
    });
    it('getAssessments empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAssessments(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createAssessment null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.createAssessment(fixture({}), fixture({})),
        TypeError,
      );
    });
    it('createAssessment empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.createAssessment(fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('deleteAssessment null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.deleteAssessment(fixture({}), 'a1'),
        TypeError,
      );
    });
    it('deleteAssessment empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.deleteAssessment(fixture({ user: {} }), 'a1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAssessmentDetail null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAssessmentDetail(fixture({}), 'a1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAssessmentDetail empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAssessmentDetail(fixture({ user: {} }), 'a1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAssessmentRoster null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAssessmentRoster(fixture({}), 'a1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAssessmentRoster empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAssessmentRoster(fixture({ user: {} }), 'a1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('saveGrades null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.saveGrades(fixture({}), 'a1', fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('saveGrades empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.saveGrades(fixture({ user: {} }), 'a1', fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAnalyticsClasses null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAnalyticsClasses(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAnalyticsClasses empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAnalyticsClasses(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAnalyticsPerformance null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAnalyticsPerformance(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAnalyticsPerformance empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAnalyticsPerformance(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAssignmentStats null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAssignmentStats(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAssignmentStats empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAssignmentStats(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassParents null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassParents(fixture({}), 'c1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassParents empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassParents(fixture({ user: {} }), 'c1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getAllParents null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAllParents(fixture({})),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });
    it('getAllParents empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getAllParents(fixture({ user: {} })),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });
    it('getParentsByIds null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getParentsByIds(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getParentsByIds empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getParentsByIds(fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTermAssessments null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTermAssessments(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTermAssessments empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getTermAssessments(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getCATs null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getCATs(fixture({}), 'c1', 't1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getCATs empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getCATs(fixture({ user: {} }), 'c1', 't1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getGradeStatus null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getGradeStatus(fixture({}), 'c1', 's1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getGradeStatus empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getGradeStatus(fixture({ user: {} }), 'c1', 's1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassStudentCount null user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassStudentCount(fixture({}), 'c1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getClassStudentCount empty user', async () => {
      await expectRefusal(
        { mockOwnership, mockTeacherService, mockReq },
        () => controller.getClassStudentCount(fixture({ user: {} }), 'c1'),
        ForbiddenException,
        'Tenant context required',
      );
    });
  });
});
