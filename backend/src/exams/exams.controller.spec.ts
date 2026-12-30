import { GenerateSeatingDto, CreateExamSessionDto } from './dto/exams.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requestFixture } from '../../test/request-fixture';
import { ExamSessionsQueryDto } from './dto/exams.dto';
import { UpdateExamSessionDto } from './dto/exams.dto';
import { CreateExamTimetableEntryDto } from './dto/exams.dto';
import { AssignInvigilatorDto } from './dto/exams.dto';
import { CompletenessQueryDto } from './dto/exams.dto';
import { MissingGradesQueryDto } from './dto/exams.dto';
import { ExamReportStatsQueryDto } from './dto/exams.dto';
import { GeneratePdfReportDto } from './dto/exams.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ExamsController } from './exams.controller';
import { ExamsSessionsController } from './exams-sessions.controller';
import { ExamsCompletenessController } from './exams-completeness.controller';
import { ExamsOperationsController } from './exams-operations.controller';
import { ExamsService } from './exams.service';
import { ExamsSeatingService } from './exams-seating.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';

describe('ExamsController', () => {
  let controller: ExamsController;
  let sessionsController: ExamsSessionsController;
  let completenessController: ExamsCompletenessController;
  let operationsController: ExamsOperationsController;

  const mockExamsService = {
    createSession: jest.fn(),
    findAllSessions: jest.fn(),
    findOneSession: jest.fn(),
    updateSession: jest.fn(),
    getStatistics: jest.fn(),
    createTimetableEntry: jest.fn(),
    getTimetable: jest.fn(),
    generateSeating: jest.fn(),
    getSeating: jest.fn(),
    getStudentSeating: jest.fn(),
    assignInvigilator: jest.fn(),
    getInvigilatorAssignments: jest.fn(),
    getStaffSchedule: jest.fn(),
    getTerms: jest.fn(),
    getClasses: jest.fn(),
    getSubjects: jest.fn(),
    getClassSections: jest.fn(),
    getGradeCompleteness: jest.fn(),
    getMissingGrades: jest.fn(),
    getExamReportStats: jest.fn(),
    generatePdfReport: jest.fn(),
  };

  const mockSeatingService = {
    generateSeating: jest.fn(),
    getSeating: jest.fn(),
    getStudentSeating: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        ExamsController,
        ExamsSessionsController,
        ExamsCompletenessController,
        ExamsOperationsController,
      ],
      providers: [
        { provide: ExamsService, useValue: mockExamsService },
        { provide: ExamsSeatingService, useValue: mockSeatingService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ExamsController>(ExamsController);
    sessionsController = module.get<ExamsSessionsController>(
      ExamsSessionsController,
    );
    completenessController = module.get<ExamsCompletenessController>(
      ExamsCompletenessController,
    );
    operationsController = module.get<ExamsOperationsController>(
      ExamsOperationsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  const mockReq = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

  describe('createSession', () => {
    it('should delegate to examsService.createSession with JWT tenant_id', () => {
      mockExamsService.createSession.mockResolvedValue({ id: 'es-1' });
      const result = sessionsController.createSession(
        { name: 'Midterm' } as any,
        mockReq,
      );
      // createSession(dto, tenantId, userId): tenant comes from the JWT (2nd arg).
      expect(mockExamsService.createSession).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Midterm' }),
        'tenant-1',
        'user-1',
      );
      return expect(result).resolves.toEqual({ id: 'es-1' });
    });

    it('should use the JWT tenant_id, never a body-supplied one', () => {
      mockExamsService.createSession.mockResolvedValue({ id: 'es-1' });
      // organization_id / tenant_id are resolved/stamped server-side from the
      // JWT tenant arg; any body value is ignored by the service.
      sessionsController.createSession({ name: 'Midterm' } as any, mockReq);
      expect(mockExamsService.createSession).toHaveBeenCalledWith(
        expect.any(Object),
        'tenant-1',
        'user-1',
      );
    });

    it('should throw ForbiddenException when JWT has no tenant_id', () => {
      expect(() =>
        sessionsController.createSession(
          { name: 'Midterm' } as any,
          {
            user: { sub: 'user-1' },
          } as any,
        ),
      ).toThrow(ForbiddenException);
      expect(mockExamsService.createSession).not.toHaveBeenCalled();
    });
  });

  describe('findAllSessions', () => {
    it('should delegate to examsService.findAllSessions with tenant_id', () => {
      mockExamsService.findAllSessions.mockResolvedValue([]);
      sessionsController.findAllSessions(mockReq, {
        academic_year_id: 'ay-1',
      } as any);
      expect(mockExamsService.findAllSessions).toHaveBeenCalledWith(
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        'ay-1',
      );
    });
  });

  describe('findOneSession', () => {
    it('should delegate to examsService.findOneSession', () => {
      mockExamsService.findOneSession.mockResolvedValue({ id: 'es-1' });
      sessionsController.findOneSession('es-1', mockReq);
      expect(mockExamsService.findOneSession).toHaveBeenCalledWith(
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
      );
    });
  });

  describe('updateSession', () => {
    it('should delegate to examsService.updateSession', () => {
      mockExamsService.updateSession.mockResolvedValue({ id: 'es-1' });
      sessionsController.updateSession(
        'es-1',
        { name: 'Updated' } as any,
        mockReq,
      );
      expect(mockExamsService.updateSession).toHaveBeenCalledWith(
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        expect.any(Object),
      );
    });
  });

  describe('getStatistics', () => {
    it('should delegate to examsService.getStatistics', () => {
      mockExamsService.getStatistics.mockResolvedValue({ average: 75 });
      sessionsController.getStatistics('es-1', mockReq);
      expect(mockExamsService.getStatistics).toHaveBeenCalledWith(
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
      );
    });
  });

  describe('createTimetableEntry', () => {
    it('should delegate to examsService.createTimetableEntry', () => {
      mockExamsService.createTimetableEntry.mockResolvedValue({ id: 'tt-1' });
      controller.createTimetableEntry({ subject: 'Math' } as any, mockReq);
      expect(mockExamsService.createTimetableEntry).toHaveBeenCalledWith(
        expect.any(Object),
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
      );
    });
  });

  describe('getTimetable', () => {
    it('should delegate to examsService.getTimetable', () => {
      mockExamsService.getTimetable.mockResolvedValue([]);
      // The real guard always publishes the roles that authorized the route.
      controller.getTimetable('es-1', {
        ...mockReq,
        authorizedRoles: ['admin'],
      });
      expect(mockExamsService.getTimetable).toHaveBeenCalledWith(
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        false,
      );
    });

    it('FR-009.b treats a request with no role as learner-only', () => {
      mockExamsService.getTimetable.mockResolvedValue([]);

      controller.getTimetable('es-1', mockReq);

      expect(mockExamsService.getTimetable).toHaveBeenCalledWith(
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        true,
      );
    });

    it.each([['student'], ['parent']])(
      'marks a %s-only request as learner-only',
      (role) => {
        mockExamsService.getTimetable.mockResolvedValue([]);

        controller.getTimetable('es-1', {
          ...mockReq,
          userRoles: [role],
        } as any);

        expect(mockExamsService.getTimetable).toHaveBeenCalledWith(
          'es-1',
          'tenant-1',
          { tenantWide: false, organizationIds: [] },
          true,
        );
      },
    );

    it('does not grant draft access from a support role excluded by the route', () => {
      mockExamsService.getTimetable.mockResolvedValue([]);

      controller.getTimetable('es-1', {
        ...mockReq,
        userRoles: ['parent', 'nurse'],
        authorizedRoles: ['parent'],
      } as any);

      expect(mockExamsService.getTimetable).toHaveBeenCalledWith(
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        true,
      );
    });

    it('keeps draft access for a teacher that authorized the route', () => {
      controller.getTimetable('es-1', {
        ...mockReq,
        userRoles: ['parent', 'teacher'],
        authorizedRoles: ['parent', 'teacher'],
      } as any);

      expect(mockExamsService.getTimetable).toHaveBeenCalledWith(
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        false,
      );
    });
  });

  describe('generateSeating', () => {
    it('should delegate to seatingService.generateSeating with the JWT tenant_id', () => {
      mockSeatingService.generateSeating.mockResolvedValue({ seats: [] });
      controller.generateSeating(
        { exam_timetable_entry_id: 'tt-1' } as any,
        mockReq,
      );
      // R4-02: the CALLER tenant from the JWT is passed, not derived from the body.
      expect(mockSeatingService.generateSeating).toHaveBeenCalledWith(
        { exam_timetable_entry_id: 'tt-1' },
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
      );
      // The unscoped facade path must no longer be used for this route.
      expect(mockExamsService.generateSeating).not.toHaveBeenCalled();
    });

    it('refuses with 403 when the JWT carries no tenant_id', async () => {
      mockSeatingService.generateSeating.mockResolvedValue({ seats: [] });
      await expect(
        Promise.resolve().then(() =>
          controller.generateSeating(
            Object.assign(new GenerateSeatingDto(), {
              exam_timetable_entry_id: 'tt-1',
            }),
            requestFixture({ user: { sub: 'u1' } }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSeatingService.generateSeating).not.toHaveBeenCalled();
    });
  });

  // ========== completeness / invigilators / reports — now in ExamsCompletenessController ==========

  describe('getTerms', () => {
    it('should delegate to examsService.getTerms', () => {
      mockExamsService.getTerms.mockResolvedValue([]);
      completenessController.getTerms(mockReq);
      expect(mockExamsService.getTerms).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getClasses', () => {
    it('should delegate to examsService.getClasses', () => {
      mockExamsService.getClasses.mockResolvedValue([]);
      completenessController.getClasses(mockReq);
      expect(mockExamsService.getClasses).toHaveBeenCalledWith('tenant-1', {
        tenantWide: false,
        organizationIds: [],
      });
    });
  });

  describe('getGradeCompleteness', () => {
    it('should delegate to examsService.getGradeCompleteness', () => {
      mockExamsService.getGradeCompleteness.mockResolvedValue({});
      completenessController.getGradeCompleteness(mockReq, {
        term_id: 't-1',
      } as any);
      expect(mockExamsService.getGradeCompleteness).toHaveBeenCalledWith(
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        't-1',
      );
    });
  });

  describe('getExamReportStats', () => {
    it('should delegate to examsService.getExamReportStats', () => {
      mockExamsService.getExamReportStats.mockResolvedValue({});
      operationsController.getExamReportStats(mockReq, {
        term_id: 't-1',
        class_id: 'c-1',
        subject_id: 's-1',
      } as any);
      expect(mockExamsService.getExamReportStats).toHaveBeenCalledWith(
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        't-1',
        'c-1',
        's-1',
      );
    });
  });

  describe('generatePdfReport', () => {
    it('should delegate to examsService.generatePdfReport', () => {
      mockExamsService.generatePdfReport.mockResolvedValue({ url: 'pdf-url' });
      operationsController.generatePdfReport(mockReq, {
        term_id: 't-1',
        class_id: 'c-1',
        course_id: 'co-1',
      } as any);
      expect(mockExamsService.generatePdfReport).toHaveBeenCalledWith(
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        't-1',
        'c-1',
        'co-1',
      );
    });
  });

  // =========================================================================
  // Additional coverage: seating, invigilators, completeness endpoints
  // =========================================================================

  describe('getSeating', () => {
    it('should delegate to examsService.getSeating', () => {
      mockExamsService.getSeating.mockResolvedValue([]);
      controller.getSeating('tt-1', mockReq);
      expect(mockExamsService.getSeating).toHaveBeenCalledWith(
        'tt-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
      );
    });
  });

  describe('getStudentSeating', () => {
    it('should delegate to examsService.getStudentSeating', () => {
      mockExamsService.getStudentSeating.mockResolvedValue({});
      controller.getStudentSeating('stu-1', 'es-1', {
        ...mockReq,
        authorizedRoles: ['admin'],
      });
      expect(mockExamsService.getStudentSeating).toHaveBeenCalledWith(
        'stu-1',
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        false,
      );
    });

    it('FR-009.b treats a seating request with no role as learner-only', () => {
      mockExamsService.getStudentSeating.mockResolvedValue({});

      controller.getStudentSeating('stu-1', 'es-1', mockReq);

      expect(mockExamsService.getStudentSeating).toHaveBeenCalledWith(
        'stu-1',
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        true,
      );
    });

    it.each([['student'], ['parent']])(
      'marks a %s-only seating request as learner-only',
      (role) => {
        mockExamsService.getStudentSeating.mockResolvedValue({});

        controller.getStudentSeating('stu-1', 'es-1', {
          ...mockReq,
          userRoles: [role],
        } as any);

        expect(mockExamsService.getStudentSeating).toHaveBeenCalledWith(
          'stu-1',
          'es-1',
          'tenant-1',
          { tenantWide: false, organizationIds: [] },
          true,
        );
      },
    );

    it('does not grant draft seating access from a role excluded by the route', () => {
      mockExamsService.getStudentSeating.mockResolvedValue({});

      controller.getStudentSeating('stu-1', 'es-1', {
        ...mockReq,
        userRoles: ['parent', 'nurse'],
        authorizedRoles: ['parent'],
      } as any);

      expect(mockExamsService.getStudentSeating).toHaveBeenCalledWith(
        'stu-1',
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        true,
      );
    });

    it('keeps draft seating access for a teacher that authorized the route', () => {
      controller.getStudentSeating('stu-1', 'es-1', {
        ...mockReq,
        userRoles: ['parent', 'teacher'],
        authorizedRoles: ['parent', 'teacher'],
      } as any);

      expect(mockExamsService.getStudentSeating).toHaveBeenCalledWith(
        'stu-1',
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        false,
      );
    });

    // R-IDOR: this read is role-gated to PARENT/STUDENT and returns a single
    // student's seating by :studentId. Without ParentChildGuard a parent could
    // pass any same-tenant student's UUID. Assert the guard is wired.
    it('is guarded by ParentChildGuard', () => {
      const guards =
        (Reflect.getMetadata(
          '__guards__',
          ExamsController.prototype.getStudentSeating,
        ) as unknown[] | undefined) ?? [];
      expect(guards).toContain(ParentChildGuard);
    });
  });

  describe('assignInvigilator', () => {
    it('should delegate to examsService.assignInvigilator', () => {
      mockExamsService.assignInvigilator.mockResolvedValue({ id: 'inv-1' });
      operationsController.assignInvigilator(
        { staff_id: 'staff-1', timetable_id: 'tt-1' } as any,
        mockReq,
      );
      expect(mockExamsService.assignInvigilator).toHaveBeenCalledWith(
        expect.objectContaining({ staff_id: 'staff-1', tenant_id: 'tenant-1' }),
        { tenantWide: false, organizationIds: [] },
      );
    });
  });

  describe('getInvigilatorAssignments', () => {
    it('should delegate to examsService.getInvigilatorAssignments', () => {
      mockExamsService.getInvigilatorAssignments.mockResolvedValue([]);
      operationsController.getInvigilatorAssignments('tt-1', mockReq);
      expect(mockExamsService.getInvigilatorAssignments).toHaveBeenCalledWith(
        'tt-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
      );
    });
  });

  describe('getStaffSchedule', () => {
    it('should delegate to examsService.getStaffSchedule', () => {
      mockExamsService.getStaffSchedule.mockResolvedValue([]);
      operationsController.getStaffSchedule('staff-1', 'es-1', mockReq);
      expect(mockExamsService.getStaffSchedule).toHaveBeenCalledWith(
        'staff-1',
        'es-1',
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
      );
    });
  });

  describe('getSubjects', () => {
    it('should delegate to examsService.getSubjects', () => {
      mockExamsService.getSubjects.mockResolvedValue([]);
      completenessController.getSubjects(mockReq);
      expect(mockExamsService.getSubjects).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('getClassSections', () => {
    it('should delegate to examsService.getClassSections', () => {
      mockExamsService.getClassSections.mockResolvedValue([]);
      completenessController.getClassSections(mockReq);
      expect(mockExamsService.getClassSections).toHaveBeenCalledWith(
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
      );
    });
  });

  describe('getMissingGrades', () => {
    it('should delegate to examsService.getMissingGrades', () => {
      mockExamsService.getMissingGrades.mockResolvedValue([]);
      completenessController.getMissingGrades(mockReq, {
        assessment_id: 'a-1',
        subject_id: 's-1',
        class_section_id: 'cs-1',
      } as any);
      expect(mockExamsService.getMissingGrades).toHaveBeenCalledWith(
        'tenant-1',
        { tenantWide: false, organizationIds: [] },
        'a-1',
        's-1',
        'cs-1',
      );
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id (refusal paths)
  // =========================================================================
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;

  describe('branch: createSession with no tenant_id', () => {
    it('should throw ForbiddenException and not delegate', () => {
      mockExamsService.createSession.mockResolvedValue({ id: 's1' });
      expect(() =>
        sessionsController.createSession({} as any, { user: {} } as any),
      ).toThrow(ForbiddenException);
      expect(mockExamsService.createSession).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAllSessions with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.findAllSessions.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          sessionsController.findAllSessions(
            noTenantReq(),
            new ExamSessionsQueryDto(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.findAllSessions).not.toHaveBeenCalled();
    });
  });

  describe('branch: findOneSession with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.findOneSession.mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() =>
          sessionsController.findOneSession('s1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.findOneSession).not.toHaveBeenCalled();
    });
  });

  describe('branch: updateSession with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.updateSession.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          sessionsController.updateSession(
            's1',
            new UpdateExamSessionDto(),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.updateSession).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStatistics with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getStatistics.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          sessionsController.getStatistics('s1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getStatistics).not.toHaveBeenCalled();
    });
  });

  describe('branch: createTimetableEntry with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.createTimetableEntry.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.createTimetableEntry(
            new CreateExamTimetableEntryDto(),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.createTimetableEntry).not.toHaveBeenCalled();
    });
  });

  describe('branch: getTimetable with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getTimetable.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getTimetable('s1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getTimetable).not.toHaveBeenCalled();
    });
  });

  describe('branch: getSeating with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getSeating.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getSeating('e1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getSeating).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStudentSeating with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getStudentSeating.mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() =>
          controller.getStudentSeating('st1', 'es1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getStudentSeating).not.toHaveBeenCalled();
    });
  });

  describe('branch: assignInvigilator with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.assignInvigilator.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          operationsController.assignInvigilator(
            Object.assign(new AssignInvigilatorDto(), { teacher_id: 't1' }),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.assignInvigilator).not.toHaveBeenCalled();
    });
  });

  describe('branch: getInvigilatorAssignments with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getInvigilatorAssignments.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          operationsController.getInvigilatorAssignments('e1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getInvigilatorAssignments).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStaffSchedule with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getStaffSchedule.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          operationsController.getStaffSchedule('st1', 'es1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getStaffSchedule).not.toHaveBeenCalled();
    });
  });

  describe('branch: getTerms with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getTerms.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getTerms(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getTerms).not.toHaveBeenCalled();
    });
  });

  describe('branch: getClasses with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getClasses.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getClasses(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getClasses).not.toHaveBeenCalled();
    });
  });

  describe('branch: getSubjects with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getSubjects.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getSubjects(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getSubjects).not.toHaveBeenCalled();
    });
  });

  describe('branch: getClassSections with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getClassSections.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getClassSections(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getClassSections).not.toHaveBeenCalled();
    });
  });

  describe('branch: getGradeCompleteness with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getGradeCompleteness.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          completenessController.getGradeCompleteness(
            noTenantReq(),
            Object.assign(new CompletenessQueryDto(), {
              term_id: 't1',
            }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getGradeCompleteness).not.toHaveBeenCalled();
    });
  });

  describe('branch: getMissingGrades with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getMissingGrades.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getMissingGrades(
            noTenantReq(),
            Object.assign(new MissingGradesQueryDto(), {
              assessment_id: 'a1',
              subject_id: 's1',
              class_section_id: 'cs1',
            }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getMissingGrades).not.toHaveBeenCalled();
    });
  });

  describe('branch: getExamReportStats with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.getExamReportStats.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          operationsController.getExamReportStats(
            noTenantReq(),
            Object.assign(new ExamReportStatsQueryDto(), {
              term_id: 't1',
              class_id: 'c1',
              subject_id: 's1',
            }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getExamReportStats).not.toHaveBeenCalled();
    });
  });

  describe('branch: generatePdfReport with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      mockExamsService.generatePdfReport.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          operationsController.generatePdfReport(
            noTenantReq(),
            Object.assign(new GeneratePdfReportDto(), {
              term_id: 't1',
              class_id: 'c1',
              course_id: 'co1',
            }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.generatePdfReport).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — req.user entirely undefined (?. chain)
  // =========================================================================
  describe('branch coverage — req.user undefined', () => {
    const reqNoUser = () => ({}) as any;

    it('createSession with undefined req.user throws ForbiddenException', () => {
      mockExamsService.createSession.mockResolvedValue({});
      expect(() =>
        sessionsController.createSession({} as any, reqNoUser()),
      ).toThrow(ForbiddenException);
      expect(mockExamsService.createSession).not.toHaveBeenCalled();
    });

    it('findAllSessions with undefined req.user', async () => {
      mockExamsService.findAllSessions.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          sessionsController.findAllSessions(
            reqNoUser(),
            new ExamSessionsQueryDto(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.findAllSessions).not.toHaveBeenCalled();
    });

    it('findOneSession with undefined req.user', async () => {
      mockExamsService.findOneSession.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          sessionsController.findOneSession('s1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.findOneSession).not.toHaveBeenCalled();
    });

    it('updateSession with undefined req.user', async () => {
      mockExamsService.updateSession.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          sessionsController.updateSession(
            's1',
            new UpdateExamSessionDto(),
            reqNoUser(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.updateSession).not.toHaveBeenCalled();
    });

    it('getStatistics with undefined req.user', async () => {
      mockExamsService.getStatistics.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          sessionsController.getStatistics('s1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getStatistics).not.toHaveBeenCalled();
    });

    it('createTimetableEntry with undefined req.user', async () => {
      mockExamsService.createTimetableEntry.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.createTimetableEntry(
            new CreateExamTimetableEntryDto(),
            reqNoUser(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.createTimetableEntry).not.toHaveBeenCalled();
    });

    it('getTimetable with undefined req.user', async () => {
      mockExamsService.getTimetable.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.getTimetable('s1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getTimetable).not.toHaveBeenCalled();
    });

    it('getSeating with undefined req.user', async () => {
      mockExamsService.getSeating.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.getSeating('tt1', reqNoUser())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getSeating).not.toHaveBeenCalled();
    });

    it('getStudentSeating with undefined req.user', async () => {
      mockExamsService.getStudentSeating.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.getStudentSeating('stu1', 'es1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getStudentSeating).not.toHaveBeenCalled();
    });

    it('assignInvigilator with undefined req.user', async () => {
      mockExamsService.assignInvigilator.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          operationsController.assignInvigilator(
            Object.assign(new AssignInvigilatorDto(), { staff_id: 's1' }),
            reqNoUser(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.assignInvigilator).not.toHaveBeenCalled();
    });

    it('getInvigilatorAssignments with undefined req.user', async () => {
      mockExamsService.getInvigilatorAssignments.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          operationsController.getInvigilatorAssignments('tt1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getInvigilatorAssignments).not.toHaveBeenCalled();
    });

    it('getStaffSchedule with undefined req.user', async () => {
      mockExamsService.getStaffSchedule.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          operationsController.getStaffSchedule('staff1', 'es1', reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getStaffSchedule).not.toHaveBeenCalled();
    });

    it('getTerms with undefined req.user', async () => {
      mockExamsService.getTerms.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getTerms(reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getTerms).not.toHaveBeenCalled();
    });

    it('getClasses with undefined req.user', async () => {
      mockExamsService.getClasses.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getClasses(reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getClasses).not.toHaveBeenCalled();
    });

    it('getSubjects with undefined req.user', async () => {
      mockExamsService.getSubjects.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getSubjects(reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getSubjects).not.toHaveBeenCalled();
    });

    it('getClassSections with undefined req.user', async () => {
      mockExamsService.getClassSections.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getClassSections(reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getClassSections).not.toHaveBeenCalled();
    });

    it('getGradeCompleteness with undefined req.user', async () => {
      mockExamsService.getGradeCompleteness.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          completenessController.getGradeCompleteness(
            reqNoUser(),
            Object.assign(new CompletenessQueryDto(), {
              term_id: 't1',
            }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getGradeCompleteness).not.toHaveBeenCalled();
    });

    it('getMissingGrades with undefined req.user', async () => {
      mockExamsService.getMissingGrades.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          completenessController.getMissingGrades(
            reqNoUser(),
            Object.assign(new MissingGradesQueryDto(), {
              assessment_id: 'a1',
              subject_id: 's1',
              class_section_id: 'cs1',
            }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getMissingGrades).not.toHaveBeenCalled();
    });

    it('getExamReportStats with undefined req.user', async () => {
      mockExamsService.getExamReportStats.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          operationsController.getExamReportStats(
            reqNoUser(),
            Object.assign(new ExamReportStatsQueryDto(), {
              term_id: 't1',
              class_id: 'c1',
              subject_id: 's1',
            }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.getExamReportStats).not.toHaveBeenCalled();
    });

    it('generatePdfReport with undefined req.user', async () => {
      mockExamsService.generatePdfReport.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          operationsController.generatePdfReport(
            reqNoUser(),
            Object.assign(new GeneratePdfReportDto(), {
              term_id: 't1',
              class_id: 'c1',
              course_id: 'co1',
            }),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExamsService.generatePdfReport).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — createSession sub ?? truthy path
  // =========================================================================
  describe('branch coverage — createSession with truthy sub', () => {
    it('should use req.user.sub when present', () => {
      mockExamsService.createSession.mockResolvedValue({});
      sessionsController.createSession({} as any, mockReq);
      expect(mockExamsService.createSession).toHaveBeenCalledWith(
        {},
        'tenant-1',
        'user-1',
      );
    });
  });

  // ========== MISSING / FALSY / EMPTY IDENTITY ==========
  // Every exams handler must refuse with 403 before any service call when the
  // claim set is absent, falsy or empty. (Replaces 82 generated try/catch
  // blocks that asserted nothing; their "null" and "user absent" variants were
  // the same input, so each handler now runs once per distinct shape.)
  describe('missing / falsy / empty identity is refused before any service call', () => {
    const ID = '00000000-0000-0000-0000-000000000001';
    const absent = (): RoleScopedRequest => {
      const req: RoleScopedRequest = { user: { sub: '' } };
      Reflect.deleteProperty(req, 'user');
      return req;
    };
    const falsy = (): RoleScopedRequest => ({
      user: { sub: '', tenant_id: '' },
    });
    const empty = (): RoleScopedRequest => {
      const req: RoleScopedRequest = { user: { sub: '' } };
      Reflect.deleteProperty(req.user, 'sub');
      return req;
    };
    const TENANT_CONTEXT = 'Tenant context required';
    const handlers: Array<
      [string, (req: RoleScopedRequest) => unknown, string]
    > = [
      [
        'createSession',
        (r) => sessionsController.createSession(new CreateExamSessionDto(), r),
        'Tenant ID is required',
      ],
      [
        'findAllSessions',
        (r) =>
          sessionsController.findAllSessions(r, new ExamSessionsQueryDto()),
        TENANT_CONTEXT,
      ],
      [
        'findOneSession',
        (r) => sessionsController.findOneSession(ID, r),
        TENANT_CONTEXT,
      ],
      [
        'updateSession',
        (r) =>
          sessionsController.updateSession(ID, new UpdateExamSessionDto(), r),
        TENANT_CONTEXT,
      ],
      [
        'getStatistics',
        (r) => sessionsController.getStatistics(ID, r),
        TENANT_CONTEXT,
      ],
      [
        'createTimetableEntry',
        (r) =>
          controller.createTimetableEntry(new CreateExamTimetableEntryDto(), r),
        TENANT_CONTEXT,
      ],
      ['getTimetable', (r) => controller.getTimetable(ID, r), TENANT_CONTEXT],
      [
        'generateSeating',
        (r) => controller.generateSeating(new GenerateSeatingDto(), r),
        TENANT_CONTEXT,
      ],
      ['getSeating', (r) => controller.getSeating(ID, r), TENANT_CONTEXT],
      [
        'getStudentSeating',
        (r) => controller.getStudentSeating(ID, undefined, r),
        TENANT_CONTEXT,
      ],
      [
        'assignInvigilator',
        (r) =>
          operationsController.assignInvigilator(new AssignInvigilatorDto(), r),
        TENANT_CONTEXT,
      ],
      [
        'getInvigilatorAssignments',
        (r) => operationsController.getInvigilatorAssignments(ID, r),
        TENANT_CONTEXT,
      ],
      [
        'getStaffSchedule',
        (r) => operationsController.getStaffSchedule(ID, ID, r),
        TENANT_CONTEXT,
      ],
      [
        'getExamReportStats',
        (r) =>
          operationsController.getExamReportStats(
            r,
            new ExamReportStatsQueryDto(),
          ),
        TENANT_CONTEXT,
      ],
      [
        'generatePdfReport',
        (r) =>
          operationsController.generatePdfReport(r, new GeneratePdfReportDto()),
        TENANT_CONTEXT,
      ],
      ['getTerms', (r) => completenessController.getTerms(r), TENANT_CONTEXT],
      [
        'getClasses',
        (r) => completenessController.getClasses(r),
        TENANT_CONTEXT,
      ],
      [
        'getSubjects',
        (r) => completenessController.getSubjects(r),
        TENANT_CONTEXT,
      ],
      [
        'getClassSections',
        (r) => completenessController.getClassSections(r),
        TENANT_CONTEXT,
      ],
      [
        'getGradeCompleteness',
        (r) =>
          completenessController.getGradeCompleteness(
            r,
            new CompletenessQueryDto(),
          ),
        TENANT_CONTEXT,
      ],
      [
        'getMissingGrades',
        (r) =>
          completenessController.getMissingGrades(
            r,
            new MissingGradesQueryDto(),
          ),
        TENANT_CONTEXT,
      ],
    ];
    const shapes: Array<[string, () => RoleScopedRequest]> = [
      ['user absent', absent],
      ['falsy tenant/sub', falsy],
      ['empty user object', empty],
    ];

    for (const [name, call, message] of handlers) {
      for (const [label, req] of shapes) {
        it(`${name} — ${label} → ForbiddenException, nothing reached`, async () => {
          let thrown: unknown;
          try {
            await call(req());
          } catch (e) {
            thrown = e;
          }
          expect(thrown).toBeInstanceOf(ForbiddenException);
          expect(thrown instanceof Error ? thrown.message : '').toBe(message);
          for (const [fn, mock] of [
            ...Object.entries(mockExamsService),
            ...Object.entries(mockSeatingService),
          ]) {
            expect([fn, mock.mock.calls.length]).toEqual([fn, 0]);
          }
        });
      }
    }
  });
});
