import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { GradesWorkflowController } from './grades-workflow.controller';
import { GradesReportsController } from './grades-reports.controller';
import { GradesVerificationController } from './grades-verification.controller';
import { GradesService } from './grades.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesAssessmentDetailService } from './grades-assessment-detail.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { DomainException } from '../common/errors/domain.exception';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('GradesWorkflowController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: GradesWorkflowController &
    GradesReportsController &
    GradesVerificationController;

  const mockGradesService = {
    publish: jest.fn(),
    publishBulk: jest.fn(),
    publishByAssessments: jest.fn(),
    setupGradingSystems: jest.fn(),
    generateReportCard: jest.fn(),
    generateTranscript: jest.fn(),
    getGradeStatistics: jest.fn(),
    verifyAssessmentAsHOD: jest.fn(),
    verifyAssessmentAsExamOfficer: jest.fn(),
    releaseGrades: jest.fn(),
    rejectAssessment: jest.fn(),
    importGrades: jest.fn(),
  };

  const mockAssessmentDetailService = {
    getAssessmentDetailWithStats: jest.fn(),
  };

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    authorizedRoles: [APP_ROLES.ADMIN],
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as any;
  const mockPrisma = {
    student_enrollments: { findFirst: jest.fn() },
    terms: {
      findFirst: jest.fn().mockResolvedValue({ academic_year_id: 'year-1' }),
    },
    students: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    guardians: { findFirst: jest.fn() },
    class_sections: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    timetable_entries: { findFirst: jest.fn() },
    class_subjects: { findFirst: jest.fn() },
    subject_assignments: { findFirst: jest.fn() },
  };
  staffedAt(mockPrisma, 'org-1', 'school-a');

  beforeEach(async () => {
    mockPrisma.students.findFirst.mockResolvedValue({
      id: 's-1',
      profile_id: 'student-user-1',
      organization_id: 'org-1',
    });
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: APP_ROLES.ADMIN, organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        GradesWorkflowController,
        GradesReportsController,
        GradesVerificationController,
      ],
      providers: [
        { provide: GradesService, useValue: mockGradesService },
        {
          provide: GradesOwnershipService,
          useValue: {
            assertCanPublish: jest.fn(),
            assertCanMutate: jest.fn(),
            assertCanMutateMany: jest.fn(),
          },
        },
        {
          provide: GradesAssessmentDetailService,
          useValue: mockAssessmentDetailService,
        },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<GradesWorkflowController>(GradesWorkflowController);
    const reports = module.get<GradesReportsController>(
      GradesReportsController,
    );
    const verification = module.get<GradesVerificationController>(
      GradesVerificationController,
    );
    controller = Object.assign(
      Object.create(null),
      base,
      reports,
      verification,
    ) as any;
    for (const ctrl of [base, reports, verification]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => jest.clearAllMocks());

  it('publish should call service', async () => {
    mockGradesService.publish.mockReturnValue({ published: true });
    await controller.publish('g-1', mockReq);
    expect(mockGradesService.publish).toHaveBeenCalledWith(
      'g-1',
      'tenant-1',
      'user-1',
    );
  });

  it('publishBulk should call service', async () => {
    mockGradesService.publishBulk.mockReturnValue({ published: 3 });
    await controller.publishBulk({ ids: ['g-1', 'g-2'] } as any, mockReq);
    expect(mockGradesService.publishBulk).toHaveBeenCalledWith(
      ['g-1', 'g-2'],
      'tenant-1',
      'user-1',
    );
  });

  it('publishByAssessments forwards the admitted roles for object authorization', () => {
    const req = {
      ...mockReq,
      userRoles: ['principal'],
      authorizedRoles: ['exam_officer'],
    } as any;
    controller.publishByAssessments(
      { assessmentIds: ['assessment-tag'] } as any,
      req,
    );
    expect(mockGradesService.publishByAssessments).toHaveBeenCalledWith(
      ['assessment-tag'],
      'tenant-1',
      'user-1',
      ['exam_officer'],
    );
  });

  it('does not admit a plain HOD to the bulk-release route', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      GradesWorkflowController.prototype.publishByAssessments,
    ) as string[];
    expect(roles).not.toHaveLength(0);
    expect(roles).not.toContain('hod');
    expect(roles).toEqual(
      expect.arrayContaining([
        'admin',
        'school_admin',
        'principal',
        'exam_officer',
        'deputy_academics',
      ]),
    );
  });

  it('setupGradingSystems should call service', () => {
    mockGradesService.setupGradingSystems.mockReturnValue({ success: true });
    controller.setupGradingSystems({ systems: [] } as any, mockReq);
    expect(mockGradesService.setupGradingSystems).toHaveBeenCalledWith(
      { systems: [] },
      'tenant-1',
      'user-1',
    );
  });

  it('setupGradingSystems denies school-scoped authority over tenant-global configuration', () => {
    const scoped = {
      ...mockReq,
      organizationScope: {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    } as any;

    expect(() =>
      controller.setupGradingSystems({ systems: [] } as any, scoped),
    ).toThrow(ForbiddenException);
    expect(mockGradesService.setupGradingSystems).not.toHaveBeenCalled();
  });

  it('getReportCard should call service', async () => {
    mockGradesService.generateReportCard.mockReturnValue({});
    await controller.getReportCard('s-1', 'term-1', mockReq);
    expect(mockGradesService.generateReportCard).toHaveBeenCalledWith(
      's-1',
      'term-1',
      'tenant-1',
    );
  });

  it('getReportCard should throw when termId is missing', async () => {
    await expect(controller.getReportCard('s-1', '', mockReq)).rejects.toThrow(
      DomainException,
    );
  });

  it('getReportCard denies an unrelated teacher before reading grades', async () => {
    mockPrisma.students.findFirst.mockResolvedValue({
      id: 'student-foreign',
      profile_id: 'student-user-foreign',
      organization_id: 'org-1',
    });
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: APP_ROLES.TEACHER, organization_id: 'org-1' },
    ]);
    mockPrisma.student_enrollments.findFirst.mockResolvedValue({
      class_section_id: 'foreign-section',
    });
    mockPrisma.class_sections.findFirst.mockResolvedValue({
      id: 'foreign-section',
      class_id: 'foreign-class',
      class_teacher_id: null,
      classes: { organization_id: 'org-1' },
      programs: null,
    });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.classes.findFirst.mockResolvedValue({ class_teacher_id: null });
    mockPrisma.timetable_entries.findFirst.mockResolvedValue(null);
    mockPrisma.class_subjects.findFirst.mockResolvedValue(null);

    await expect(
      controller.getReportCard('student-foreign', 'term-1', {
        user: { sub: 'teacher-1', tenant_id: 'tenant-1' },
        authorizedRoles: [APP_ROLES.TEACHER],
      } as any),
    ).rejects.toThrow(/classes you teach/);
    expect(mockGradesService.generateReportCard).not.toHaveBeenCalled();
  });

  it('getTranscript should call service', () => {
    mockGradesService.generateTranscript.mockReturnValue({});
    controller.getTranscript('s-1', mockReq);
    expect(mockGradesService.generateTranscript).toHaveBeenCalledWith(
      's-1',
      'tenant-1',
      { userId: 'user-1', roles: [APP_ROLES.ADMIN] },
    );
  });

  it('getGradeStatistics should call service', () => {
    mockGradesService.getGradeStatistics.mockReturnValue({});
    controller.getGradeStatistics(
      { classId: 'c-1', subjectId: 'sub-1', assessmentId: 'a-1' } as any,
      mockReq,
    );
    expect(mockGradesService.getGradeStatistics).toHaveBeenCalledWith(
      'tenant-1',
      'c-1',
      'sub-1',
      'a-1',
      { userId: 'user-1', roles: [APP_ROLES.ADMIN] },
    );
  });

  it('verifyAsHOD should call service', () => {
    mockGradesService.verifyAssessmentAsHOD.mockReturnValue({});
    controller.verifyAsHOD(
      'a-1',
      { approved: true, notes: 'OK' } as any,
      mockReq,
    );
    expect(mockGradesService.verifyAssessmentAsHOD).toHaveBeenCalledWith(
      'a-1',
      true,
      'OK',
      'user-1',
      'tenant-1',
      mockReq.authorizedRoles,
    );
  });

  it('verifyAsExamOfficer should call service', () => {
    mockGradesService.verifyAssessmentAsExamOfficer.mockReturnValue({});
    controller.verifyAsExamOfficer('a-1', { approved: true } as any, mockReq);
    expect(
      mockGradesService.verifyAssessmentAsExamOfficer,
    ).toHaveBeenCalledWith(
      'a-1',
      true,
      '',
      'user-1',
      'tenant-1',
      mockReq.authorizedRoles,
    );
  });

  it('verifyAsExamOfficer grants the exam_officer role its own endpoint', () => {
    // The portal renders an "Exam Verify" button for hasRole("exam_officer");
    // the endpoint must accept that actor role or the button 403s (dead-UI).
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      GradesVerificationController.prototype.verifyAsExamOfficer,
    );
    expect(roles).toContain('exam_officer');
    expect(roles).toContain('admin');
    expect(roles).toContain('principal');
  });

  it('releaseGrades should call service', () => {
    mockGradesService.releaseGrades.mockReturnValue({});
    controller.releaseGrades('a-1', mockReq);
    expect(mockGradesService.releaseGrades).toHaveBeenCalledWith(
      'a-1',
      'tenant-1',
      'user-1',
      mockReq.authorizedRoles,
    );
  });

  it('rejectAssessment should call service', () => {
    mockGradesService.rejectAssessment.mockReturnValue({});
    controller.rejectAssessment('a-1', { reason: 'Errors' } as any, mockReq);
    expect(mockGradesService.rejectAssessment).toHaveBeenCalledWith(
      'a-1',
      'Errors',
      'tenant-1',
      'user-1',
      mockReq.authorizedRoles,
    );
  });

  it('importGrades should call service', () => {
    mockGradesService.importGrades.mockReturnValue({});
    controller.importGrades('a-1', { grades: [] } as any, mockReq);
    expect(mockGradesService.importGrades).toHaveBeenCalledWith(
      'a-1',
      [],
      'tenant-1',
      'user-1',
      mockReq.authorizedRoles,
    );
  });

  it('getAssessmentDetail should call the detail service', () => {
    mockAssessmentDetailService.getAssessmentDetailWithStats.mockReturnValue(
      {},
    );
    controller.getAssessmentDetail('a-1', mockReq);
    expect(
      mockAssessmentDetailService.getAssessmentDetailWithStats,
    ).toHaveBeenCalledWith('a-1', 'tenant-1', {
      userId: 'user-1',
      roles: mockReq.authorizedRoles,
    });
  });
});
