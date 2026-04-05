import { Test, TestingModule } from '@nestjs/testing';
import { TeacherController } from './teacher.controller';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TeacherController', () => {
  let controller: TeacherController;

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

  const mockReq = { user: { sub: 'user-1' }, tenantId: 'tenant-1' } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TeacherController],
      providers: [
        { provide: TeacherService, useValue: mockTeacherService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TeacherController>(TeacherController);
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
      expect(mockTeacherService.getStaffRecord).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual({ id: 'staff-1' });
    });
  });

  // ── Classes ─────────────────────────────────────────────────────────

  describe('getTeacherClasses', () => {
    it('should call teacherService.getTeacherClasses', async () => {
      mockTeacherService.getTeacherClasses.mockResolvedValue([{ id: 'class-1' }]);
      const result = await controller.getTeacherClasses(mockReq);
      expect(mockTeacherService.getTeacherClasses).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([{ id: 'class-1' }]);
    });
  });

  // ── Timetable ───────────────────────────────────────────────────────

  describe('getTimetable', () => {
    it('should call teacherService.getTimetable with optional date', async () => {
      mockTeacherService.getTimetable.mockResolvedValue([]);
      const result = await controller.getTimetable(mockReq, '2026-04-04');
      expect(mockTeacherService.getTimetable).toHaveBeenCalledWith('user-1', 'tenant-1', '2026-04-04');
      expect(result).toEqual([]);
    });
  });

  // ── Stats ───────────────────────────────────────────────────────────

  describe('getTeacherStats', () => {
    it('should call teacherService.getTeacherStats', async () => {
      mockTeacherService.getTeacherStats.mockResolvedValue({ classCount: 3 });
      const result = await controller.getTeacherStats(mockReq);
      expect(mockTeacherService.getTeacherStats).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual({ classCount: 3 });
    });
  });

  describe('getLMSStats', () => {
    it('should call teacherService.getLMSStats', async () => {
      mockTeacherService.getLMSStats.mockResolvedValue({ coursesCreated: 5 });
      const result = await controller.getLMSStats(mockReq);
      expect(mockTeacherService.getLMSStats).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual({ coursesCreated: 5 });
    });
  });

  // ── Assignments ─────────────────────────────────────────────────────

  describe('getTeacherAssignments', () => {
    it('should call teacherService.getTeacherAssignments', async () => {
      mockTeacherService.getTeacherAssignments.mockResolvedValue([]);
      const result = await controller.getTeacherAssignments(mockReq);
      expect(mockTeacherService.getTeacherAssignments).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getRecentAssignments', () => {
    it('should call teacherService.getRecentAssignments with default limit', async () => {
      mockTeacherService.getRecentAssignments.mockResolvedValue([]);
      const result = await controller.getRecentAssignments(mockReq, undefined);
      expect(mockTeacherService.getRecentAssignments).toHaveBeenCalledWith('user-1', 'tenant-1', 5);
      expect(result).toEqual([]);
    });

    it('should call teacherService.getRecentAssignments with custom limit', async () => {
      mockTeacherService.getRecentAssignments.mockResolvedValue([]);
      await controller.getRecentAssignments(mockReq, 10);
      expect(mockTeacherService.getRecentAssignments).toHaveBeenCalledWith('user-1', 'tenant-1', 10);
    });
  });

  // ── Enrollments & Grades ────────────────────────────────────────────

  describe('getClassEnrollments', () => {
    it('should call teacherService.getClassEnrollments with classId and tenant', async () => {
      mockTeacherService.getClassEnrollments.mockResolvedValue([]);
      const result = await controller.getClassEnrollments(mockReq, 'class-1');
      expect(mockTeacherService.getClassEnrollments).toHaveBeenCalledWith('class-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getClassGrades', () => {
    it('should call teacherService.getClassGrades with classId, subjectId, tenant, and optional termId', async () => {
      mockTeacherService.getClassGrades.mockResolvedValue([]);
      const result = await controller.getClassGrades(mockReq, 'class-1', 'subj-1', 'term-1');
      expect(mockTeacherService.getClassGrades).toHaveBeenCalledWith('class-1', 'subj-1', 'tenant-1', 'term-1');
      expect(result).toEqual([]);
    });
  });

  // ── Materials ───────────────────────────────────────────────────────

  describe('getTeacherMaterials', () => {
    it('should call teacherService.getTeacherMaterials with user sub', () => {
      mockTeacherService.getTeacherMaterials.mockResolvedValue([]);
      const result = controller.getTeacherMaterials(mockReq);
      expect(mockTeacherService.getTeacherMaterials).toHaveBeenCalledWith('user-1');
      return expect(result).resolves.toEqual([]);
    });
  });

  // ── Submissions ─────────────────────────────────────────────────────

  describe('getRecentSubmissions', () => {
    it('should call teacherService.getRecentSubmissions with default limit', async () => {
      mockTeacherService.getRecentSubmissions.mockResolvedValue([]);
      const result = await controller.getRecentSubmissions(mockReq, undefined);
      expect(mockTeacherService.getRecentSubmissions).toHaveBeenCalledWith('user-1', 'tenant-1', 10);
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
      mockTeacherService.getStaffRecord.mockResolvedValue({ tenant_id: 'tenant-1' });
      mockTeacherService.getCurrentTerm.mockResolvedValue({ id: 'term-1' });
      const result = await controller.getCurrentTerm(mockReq);
      expect(mockTeacherService.getCurrentTerm).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual({ id: 'term-1' });
    });
  });

  // ── Students ────────────────────────────────────────────────────────

  describe('getTeacherStudents', () => {
    it('should call teacherService.getTeacherStudents', async () => {
      mockTeacherService.getTeacherStudents.mockResolvedValue([]);
      const result = await controller.getTeacherStudents(mockReq);
      expect(mockTeacherService.getTeacherStudents).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ── Homework ────────────────────────────────────────────────────────

  describe('getHomework', () => {
    it('should call teacherService.getHomework with optional classId', async () => {
      mockTeacherService.getHomework.mockResolvedValue([]);
      const result = await controller.getHomework(mockReq, 'class-1');
      expect(mockTeacherService.getHomework).toHaveBeenCalledWith('user-1', 'tenant-1', 'class-1');
      expect(result).toEqual([]);
    });
  });

  describe('createHomework', () => {
    it('should call teacherService.createHomework with dto enriched with user and tenant', async () => {
      const dto = { title: 'Math HW', class_id: 'class-1' } as any;
      mockTeacherService.createHomework.mockResolvedValue({ id: 'hw-1' });
      const result = await controller.createHomework(mockReq, dto);
      expect(mockTeacherService.createHomework).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Math HW', created_by: 'user-1', tenant_id: 'tenant-1' }),
      );
      expect(result).toEqual({ id: 'hw-1' });
    });
  });

  // ── My Classes ──────────────────────────────────────────────────────

  describe('getMyClasses', () => {
    it('should call teacherService.getMyClasses', async () => {
      mockTeacherService.getMyClasses.mockResolvedValue([]);
      const result = await controller.getMyClasses(mockReq);
      expect(mockTeacherService.getMyClasses).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ── Class Roster ────────────────────────────────────────────────────

  describe('getClassRoster', () => {
    it('should call teacherService.getClassRoster with classId and tenant', async () => {
      mockTeacherService.getClassRoster.mockResolvedValue([]);
      const result = await controller.getClassRoster(mockReq, 'class-1');
      expect(mockTeacherService.getClassRoster).toHaveBeenCalledWith('class-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ── Subjects & Courses ──────────────────────────────────────────────

  describe('getSubjects', () => {
    it('should call teacherService.getTeacherSubjects', async () => {
      mockTeacherService.getTeacherSubjects.mockResolvedValue([]);
      const result = await controller.getSubjects(mockReq);
      expect(mockTeacherService.getTeacherSubjects).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getCourses', () => {
    it('should call teacherService.getTeacherCourses', async () => {
      mockTeacherService.getTeacherCourses.mockResolvedValue([]);
      const result = await controller.getCourses(mockReq);
      expect(mockTeacherService.getTeacherCourses).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getClassesAndSubjects', () => {
    it('should call teacherService.getClassesAndSubjects', async () => {
      mockTeacherService.getClassesAndSubjects.mockResolvedValue([]);
      const result = await controller.getClassesAndSubjects(mockReq);
      expect(mockTeacherService.getClassesAndSubjects).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ── Assessments ─────────────────────────────────────────────────────

  describe('getAssessments', () => {
    it('should call teacherService.getTeacherAssessments', async () => {
      mockTeacherService.getTeacherAssessments.mockResolvedValue([]);
      const result = await controller.getAssessments(mockReq);
      expect(mockTeacherService.getTeacherAssessments).toHaveBeenCalledWith('user-1', 'tenant-1');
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
      );
      expect(result).toEqual({ id: 'assess-1' });
    });
  });

  describe('deleteAssessment', () => {
    it('should call teacherService.deleteAssessment with assessmentId and tenant', async () => {
      mockTeacherService.deleteAssessment.mockResolvedValue({ deleted: true });
      const result = await controller.deleteAssessment(mockReq, 'assess-1');
      expect(mockTeacherService.deleteAssessment).toHaveBeenCalledWith('assess-1', 'tenant-1');
      expect(result).toEqual({ deleted: true });
    });
  });

  describe('getAssessmentDetail', () => {
    it('should call teacherService.getAssessmentDetail', async () => {
      mockTeacherService.getAssessmentDetail.mockResolvedValue({ id: 'assess-1' });
      const result = await controller.getAssessmentDetail(mockReq, 'assess-1');
      expect(mockTeacherService.getAssessmentDetail).toHaveBeenCalledWith('assess-1', 'tenant-1');
      expect(result).toEqual({ id: 'assess-1' });
    });
  });

  describe('getAssessmentRoster', () => {
    it('should call teacherService.getAssessmentRoster', async () => {
      mockTeacherService.getAssessmentRoster.mockResolvedValue([]);
      const result = await controller.getAssessmentRoster(mockReq, 'assess-1');
      expect(mockTeacherService.getAssessmentRoster).toHaveBeenCalledWith('assess-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('saveGrades', () => {
    it('should call teacherService.saveGrades with assessmentId, grades, user sub, and tenant', async () => {
      const dto = { grades: [{ student_id: 's-1', score: 85 }] } as any;
      mockTeacherService.saveGrades.mockResolvedValue({ saved: 1 });
      const result = await controller.saveGrades(mockReq, 'assess-1', dto);
      expect(mockTeacherService.saveGrades).toHaveBeenCalledWith('assess-1', dto.grades, 'user-1', 'tenant-1');
      expect(result).toEqual({ saved: 1 });
    });
  });

  // ── Analytics ───────────────────────────────────────────────────────

  describe('getAnalyticsClasses', () => {
    it('should call teacherService.getAnalyticsClasses', async () => {
      mockTeacherService.getAnalyticsClasses.mockResolvedValue([]);
      const result = await controller.getAnalyticsClasses(mockReq);
      expect(mockTeacherService.getAnalyticsClasses).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getAnalyticsPerformance', () => {
    it('should call teacherService.getAnalyticsPerformance', async () => {
      mockTeacherService.getAnalyticsPerformance.mockResolvedValue({});
      const result = await controller.getAnalyticsPerformance(mockReq);
      expect(mockTeacherService.getAnalyticsPerformance).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual({});
    });
  });

  describe('getAssignmentStats', () => {
    it('should call teacherService.getAssignmentStats', async () => {
      mockTeacherService.getAssignmentStats.mockResolvedValue({});
      const result = await controller.getAssignmentStats(mockReq);
      expect(mockTeacherService.getAssignmentStats).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual({});
    });
  });

  // ── Parents ─────────────────────────────────────────────────────────

  describe('getClassParents', () => {
    it('should call teacherService.getClassParents with classId and tenant', async () => {
      mockTeacherService.getClassParents.mockResolvedValue([]);
      const result = await controller.getClassParents(mockReq, 'class-1');
      expect(mockTeacherService.getClassParents).toHaveBeenCalledWith('class-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getAllParents', () => {
    it('should call teacherService.getAllParents', async () => {
      mockTeacherService.getAllParents.mockResolvedValue([]);
      const result = await controller.getAllParents(mockReq);
      expect(mockTeacherService.getAllParents).toHaveBeenCalledWith('user-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getParentsByIds', () => {
    it('should call teacherService.getParentsByIds with ids and tenant', async () => {
      const dto = { ids: ['p-1', 'p-2'] } as any;
      mockTeacherService.getParentsByIds.mockResolvedValue([]);
      const result = await controller.getParentsByIds(mockReq, dto);
      expect(mockTeacherService.getParentsByIds).toHaveBeenCalledWith(['p-1', 'p-2'], 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  // ── Term Assessments & CATs ─────────────────────────────────────────

  describe('getTermAssessments', () => {
    it('should call teacherService.getTermAssessments with tenant', async () => {
      mockTeacherService.getTermAssessments.mockResolvedValue([]);
      const result = await controller.getTermAssessments(mockReq);
      expect(mockTeacherService.getTermAssessments).toHaveBeenCalledWith('tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getCATs', () => {
    it('should call teacherService.getCATs with classId, termId, and tenant', async () => {
      mockTeacherService.getCATs.mockResolvedValue([]);
      const result = await controller.getCATs(mockReq, 'class-1', 'term-1');
      expect(mockTeacherService.getCATs).toHaveBeenCalledWith('class-1', 'term-1', 'tenant-1');
      expect(result).toEqual([]);
    });
  });

  describe('getGradeStatus', () => {
    it('should call teacherService.getGradeStatus with classId, subjectId, and tenant', async () => {
      mockTeacherService.getGradeStatus.mockResolvedValue({ complete: true });
      const result = await controller.getGradeStatus(mockReq, 'class-1', 'subj-1');
      expect(mockTeacherService.getGradeStatus).toHaveBeenCalledWith('class-1', 'subj-1', 'tenant-1');
      expect(result).toEqual({ complete: true });
    });
  });

  // ── Class Student Count ─────────────────────────────────────────────

  describe('getClassStudentCount', () => {
    it('should return count wrapped in object', async () => {
      mockTeacherService.getClassStudentCount.mockResolvedValue(25);
      const result = await controller.getClassStudentCount(mockReq, 'class-1');
      expect(mockTeacherService.getClassStudentCount).toHaveBeenCalledWith('class-1', 'tenant-1');
      expect(result).toEqual({ count: 25 });
    });
  });
});
