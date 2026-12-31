import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TvetController } from './tvet.controller';
import { TvetAssessmentsController } from './tvet-assessments.controller';
import { TvetAttachmentsController } from './tvet-attachments.controller';
import { TvetAttachmentTransitionsController } from './tvet-attachment-transitions.controller';
import { TvetLogbookController } from './tvet-logbook.controller';
import { TvetIndustryController } from './tvet-industry.controller';
import { TvetIndustryReportingController } from './tvet-industry-reporting.controller';
import { TvetStatsController } from './tvet-stats.controller';
import { TvetService } from './tvet.service';
import { TvetIndustryFacade } from './tvet-industry.facade';
import { isStudentOnlyCaller } from './tvet-attachments.helpers';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Request } from 'express';
import { expectRefusal, fixture } from '../auth/refusal-proof.spec-helper';
import { DomainException } from '../common/errors/domain.exception';

const APPROVE_DTO = {
  intent_id: 'intent-approve-01',
  base_version: 1,
  reason: 'Site and plan evidence reviewed',
};
const START_DTO = { intent_id: 'intent-start-01' };

describe('TvetController', () => {
  // FR-014 / FR-009 (feature-91): the legacy in-place unit and assessment
  // routes refuse synchronously before any read, staff lookup or service call.
  const refusalOf = (handler: () => unknown): unknown => {
    try {
      handler();
    } catch (error) {
      return error;
    }
    throw new Error('expected the legacy route to refuse');
  };
  const UNIT_REFUSED = {
    status: 409,
    code: 'COMPETENCY.UNIT_VERSION_CONFLICT',
  };
  const OUTCOME_REFUSED = { status: 409, code: 'COMPETENCY.OUTCOME_IMMUTABLE' };
  // Proxy-merged across 5 controllers (tvet + assessments + attachments +
  // logbook + industry) so existing tests that call methods moved to
  // sub-controllers still resolve.
  let controller: TvetController &
    TvetAssessmentsController &
    TvetAttachmentsController &
    TvetAttachmentTransitionsController &
    TvetLogbookController &
    TvetIndustryController &
    TvetIndustryReportingController &
    TvetStatsController;

  const mockTvetService = {
    createCompetencyUnit: jest.fn(),
    findAllCompetencyUnits: jest.fn(),
    findCompetencyUnitById: jest.fn(),
    updateCompetencyUnit: jest.fn(),
    deleteCompetencyUnit: jest.fn(),
    createCompetencyAssessment: jest.fn(),
    findCompetencyAssessments: jest.fn(),
    updateCompetencyAssessment: jest.fn(),
    deleteCompetencyAssessment: jest.fn(),
    createAttachment: jest.fn(),
    findAttachments: jest.fn(),
    findAttachmentById: jest.fn(),
    updateAttachment: jest.fn(),
    approveAttachment: jest.fn(),
    startAttachment: jest.fn(),
    completeAttachment: jest.fn(),
    gradeAttachment: jest.fn(),
    addLogbookEntry: jest.fn(),
    findLogbookEntries: jest.fn(),
    updateLogbookEntry: jest.fn(),
    approveLogbookEntry: jest.fn(),
    getStudentCompetencyProgress: jest.fn(),
  };

  // TvetIndustryFacade methods: trades, partners, stats, and reporting.
  // These were split out of TvetService (Q-10); the industry controller
  // and the stat/reporting endpoints on the base + logbook controllers now
  // delegate here.
  const mockIndustryFacade = {
    getTvetStats: jest.fn(),
    getPrincipalStats: jest.fn(),
    getLiaisonStats: jest.fn(),
    getHodStats: jest.fn(),
    getWorkshopStats: jest.fn(),
    getCompetencyPassRates: jest.fn(),
    getInstructorAssignedUnits: jest.fn(),
    getPendingAssessmentsCount: jest.fn(),
    getInstructorTraineeCount: jest.fn(),
    getPendingLogbooksCount: jest.fn(),
    getTrades: jest.fn(),
    getTradeById: jest.fn(),
    createTrade: jest.fn(),
    updateTrade: jest.fn(),
    deleteTrade: jest.fn(),
    getPartners: jest.fn(),
    getPartnerById: jest.fn(),
    createPartner: jest.fn(),
    updatePartner: jest.fn(),
    deletePartner: jest.fn(),
  };

  // competency_assessments.assessor_id FKs staff.id, so the assessments
  // controller resolves the caller's staff row from req.user.sub before write.
  const mockPrisma = {
    staff: { findFirst: jest.fn() },
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  const emptyOrganizationCaller = {
    organizationScope: { tenantWide: false, organizationIds: [] },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        TvetController,
        TvetAssessmentsController,
        TvetAttachmentsController,
        TvetAttachmentTransitionsController,
        TvetLogbookController,
        TvetIndustryController,
        TvetIndustryReportingController,
        TvetStatsController,
      ],
      providers: [
        { provide: TvetService, useValue: mockTvetService },
        { provide: TvetIndustryFacade, useValue: mockIndustryFacade },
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

    const base = module.get<TvetController>(TvetController);
    const assessments = module.get<TvetAssessmentsController>(
      TvetAssessmentsController,
    );
    const attachments = module.get<TvetAttachmentsController>(
      TvetAttachmentsController,
    );
    const attachmentTransitions =
      module.get<TvetAttachmentTransitionsController>(
        TvetAttachmentTransitionsController,
      );
    const logbook = module.get<TvetLogbookController>(TvetLogbookController);
    const industry = module.get<TvetIndustryController>(TvetIndustryController);
    const industryReporting = module.get<TvetIndustryReportingController>(
      TvetIndustryReportingController,
    );
    const stats = module.get<TvetStatsController>(TvetStatsController);
    controller = Object.assign(
      Object.create(null),
      base,
      assessments,
      attachments,
      attachmentTransitions,
      logbook,
      industry,
      industryReporting,
      stats,
    ) as any;
    for (const ctrl of [
      base,
      assessments,
      attachments,
      attachmentTransitions,
      logbook,
      industry,
      industryReporting,
      stats,
    ]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
    // Default: the caller has a live staff profile → assessor_id resolves to it.
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========== COMPETENCY UNITS ==========
  describe('createCompetencyUnit', () => {
    it('should call service with tenant_id merged', () => {
      const dto = { title: 'Unit 1', code: 'CU001' } as any;
      controller.createCompetencyUnit(dto, mockReq());
      expect(mockTvetService.createCompetencyUnit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Unit 1',
          code: 'CU001',
          tenant_id: 'tenant-1',
        }),
        { actorUserId: 'user-1', roles: undefined },
      );
    });

    it('should throw ForbiddenException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createCompetencyUnit({} as any, req)).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('findAllCompetencyUnits', () => {
    it('should call service with tenant_id and query', () => {
      const query = { programId: 'p1' } as any;
      controller.findAllCompetencyUnits(mockReq(), query);
      expect(mockTvetService.findAllCompetencyUnits).toHaveBeenCalledWith(
        'tenant-1',
        query,
        { actorUserId: 'user-1', roles: undefined },
      );
    });
  });

  describe('findCompetencyUnit', () => {
    it('should call service with id and tenant_id', () => {
      controller.findCompetencyUnit('cu1', mockReq());
      expect(mockTvetService.findCompetencyUnitById).toHaveBeenCalledWith(
        'cu1',
        'tenant-1',
        { actorUserId: 'user-1', roles: undefined },
      );
    });
  });

  describe('updateCompetencyUnit', () => {
    it('refuses in-place unit edits (409) without calling the service', () => {
      const dto = { title: 'Updated' } as never;
      expect(
        refusalOf(() => controller.updateCompetencyUnit('cu1', dto, mockReq())),
      ).toMatchObject(UNIT_REFUSED);
      expect(mockTvetService.updateCompetencyUnit).not.toHaveBeenCalled();
    });
  });

  describe('deleteCompetencyUnit', () => {
    it('refuses in-place unit deletes (409) without calling the service', () => {
      expect(
        refusalOf(() => controller.deleteCompetencyUnit('cu1', mockReq())),
      ).toMatchObject(UNIT_REFUSED);
      expect(mockTvetService.deleteCompetencyUnit).not.toHaveBeenCalled();
    });
  });

  // ========== COMPETENCY ASSESSMENTS ==========
  describe('createAssessment', () => {
    it('should resolve the caller staff.id and merge tenant_id + assessor_id', async () => {
      const dto = { student_id: 's1', unit_id: 'cu1' } as any;
      await controller.createAssessment(dto, mockReq());
      // assessor_id is the resolved staff.id (FK target), NOT req.user.sub.
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'user-1', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true },
      });
      expect(mockTvetService.createCompetencyAssessment).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 's1',
          tenant_id: 'tenant-1',
          assessor_id: 'staff-1',
        }),
        {
          userId: 'staff-1',
          actorUserId: 'user-1',
          roles: undefined,
        },
      );
    });

    it('should throw ForbiddenException when tenant_id is empty', async () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      await expect(controller.createAssessment({} as any, req)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw NotFoundException when the caller has no staff profile', async () => {
      mockPrisma.staff.findFirst.mockResolvedValueOnce(null);
      await expect(
        controller.createAssessment({ student_id: 's1' } as any, mockReq()),
      ).rejects.toThrow(NotFoundException);
      expect(mockTvetService.createCompetencyAssessment).not.toHaveBeenCalled();
    });
  });

  describe('findAssessments', () => {
    it('should call service with tenant_id and parsed date filters', async () => {
      const query = {
        studentId: 's1',
        fromDate: '2024-01-01',
        toDate: '2024-12-31',
      } as any;
      await controller.findAssessments(mockReq(), query);
      expect(mockTvetService.findCompetencyAssessments).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 's1',
          fromDate: new Date('2024-01-01'),
          toDate: new Date('2024-12-31'),
        },
        {
          userId: 'staff-1',
          actorUserId: 'user-1',
          roles: undefined,
        },
      );
    });

    it('should pass undefined dates when not provided', async () => {
      const query = {} as any;
      await controller.findAssessments(mockReq(), query);
      expect(mockTvetService.findCompetencyAssessments).toHaveBeenCalledWith(
        'tenant-1',
        {
          fromDate: undefined,
          toDate: undefined,
        },
        {
          userId: 'staff-1',
          actorUserId: 'user-1',
          roles: undefined,
        },
      );
    });
  });

  describe('updateAssessment', () => {
    it('refuses an in-place result edit (409) before resolving any staff row', () => {
      const dto = { theory_result: 'competent' } as never;
      expect(
        refusalOf(() => controller.updateAssessment('a1', dto, mockReq())),
      ).toMatchObject(OUTCOME_REFUSED);
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
      expect(mockTvetService.updateCompetencyAssessment).not.toHaveBeenCalled();
    });

    it('refuses a privileged caller with no staff row the same way', () => {
      expect(
        refusalOf(() =>
          controller.updateAssessment('a1', {} as never, mockReq()),
        ),
      ).toMatchObject(OUTCOME_REFUSED);
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
      expect(mockTvetService.updateCompetencyAssessment).not.toHaveBeenCalled();
    });
  });

  describe('deleteAssessment', () => {
    it('refuses an in-place delete (409) without calling the service', () => {
      expect(
        refusalOf(() => controller.deleteAssessment('a1', mockReq())),
      ).toMatchObject(OUTCOME_REFUSED);
      expect(mockTvetService.deleteCompetencyAssessment).not.toHaveBeenCalled();
    });
  });

  // ========== INDUSTRY ATTACHMENTS ==========
  describe('createAttachment', () => {
    it('should call service with tenant_id merged', () => {
      const dto = { student_id: 's1', partner_id: 'p1' } as any;
      controller.createAttachment(dto, mockReq());
      expect(mockTvetService.createAttachment).toHaveBeenCalledWith(
        expect.objectContaining({ student_id: 's1', tenant_id: 'tenant-1' }),
        emptyOrganizationCaller,
      );
    });

    it('should throw ForbiddenException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createAttachment({} as any, req)).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('findAttachments', () => {
    it('should call service with tenant_id and parsed boolean filters', () => {
      const query = { upcoming: 'true', ongoing: 'true' } as any;
      controller.findAttachments(mockReq(), query);
      expect(mockTvetService.findAttachments).toHaveBeenCalledWith(
        'tenant-1',
        { upcoming: true, ongoing: true },
        emptyOrganizationCaller,
      );
    });

    it('should parse false strings for boolean filters', () => {
      const query = { upcoming: 'false', ongoing: 'false' } as any;
      controller.findAttachments(mockReq(), query);
      expect(mockTvetService.findAttachments).toHaveBeenCalledWith(
        'tenant-1',
        { upcoming: false, ongoing: false },
        emptyOrganizationCaller,
      );
    });
  });

  describe('findAttachment', () => {
    it('should call service with id and tenant_id', () => {
      controller.findAttachment('att1', mockReq());
      expect(mockTvetService.findAttachmentById).toHaveBeenCalledWith(
        'att1',
        'tenant-1',
        emptyOrganizationCaller,
      );
    });
  });

  describe('updateAttachment', () => {
    it('should call service with id, tenant_id, and dto', () => {
      const dto = { supervisor_name: 'Dr. Smith' } as any;
      controller.updateAttachment('att1', dto, mockReq());
      expect(mockTvetService.updateAttachment).toHaveBeenCalledWith(
        'att1',
        'tenant-1',
        expect.anything(),
        emptyOrganizationCaller,
      );
    });
  });

  describe('approveAttachment', () => {
    it('should call service with id, tenant_id, and approver sub', () => {
      controller.approveAttachment('att1', APPROVE_DTO, mockReq());
      expect(mockTvetService.approveAttachment).toHaveBeenCalledWith(
        'att1',
        'tenant-1',
        'user-1',
        APPROVE_DTO,
        emptyOrganizationCaller,
      );
    });
  });

  describe('startAttachment', () => {
    it('should call service with id and tenant_id', () => {
      controller.startAttachment('att1', START_DTO, mockReq());
      expect(mockTvetService.startAttachment).toHaveBeenCalledWith(
        'att1',
        'tenant-1',
        'user-1',
        START_DTO,
        emptyOrganizationCaller,
      );
    });
  });

  describe('completeAttachment', () => {
    it('FR-012 delegates to the retired-route refusal without passing a score', () => {
      const dto = { evaluationScore: 85 } as any;
      controller.completeAttachment('att1', dto, mockReq());
      expect(mockTvetService.completeAttachment).toHaveBeenCalledWith();
    });
  });

  describe('gradeAttachment', () => {
    it('FR-011 delegates to the retired-route refusal without passing a score body', () => {
      const dto = { supervisorScore: 80, assessorScore: 90 } as any;
      controller.gradeAttachment('att1', dto, mockReq());
      expect(mockTvetService.gradeAttachment).toHaveBeenCalledWith();
    });
  });

  // ========== LOGBOOK ==========
  describe('addLogbookEntry', () => {
    it('should call service with attachment_id, tenant_id, and owner context', () => {
      const dto = {
        entry_date: '2024-06-01',
        activities_description: 'Welding practice',
      } as any;
      controller.addLogbookEntry('att1', dto, mockReq());
      // R62: the caller's ownership context (sub + roles + tenant) is forwarded
      // so the service can enforce student self-ownership of the attachment.
      expect(mockTvetService.addLogbookEntry).toHaveBeenCalledWith(
        expect.objectContaining({
          attachment_id: 'att1',
          tenant_id: 'tenant-1',
        }),
        { userId: 'user-1', userRoles: [], tenantId: 'tenant-1' },
      );
    });

    it('should throw ForbiddenException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.addLogbookEntry('att1', {} as any, req)).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('findLogbookEntries', () => {
    it('should scope the read by the caller tenant_id (R4-04 IDOR)', () => {
      controller.findLogbookEntries('att1', mockReq());
      // The facade forwards the tenant to TvetLogbookService.findLogbookEntries,
      // which always filters by tenant_id (no unscoped read).
      expect(mockTvetService.findLogbookEntries).toHaveBeenCalledWith('att1', {
        userId: 'user-1',
        userRoles: [],
        tenantId: 'tenant-1',
      });
    });

    it('should throw ForbiddenException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.findLogbookEntries('att1', req)).toThrow(
        ForbiddenException,
      );
      expect(mockTvetService.findLogbookEntries).not.toHaveBeenCalled();
    });
  });

  describe('updateLogbookEntry', () => {
    it('should call service with id, dto, and owner context', () => {
      const dto = { activities_description: 'Updated activities' } as any;
      controller.updateLogbookEntry('lb1', dto, mockReq());
      // R62: ownership context carries the caller sub + roles + tenant for the
      // student self-ownership check on the parent attachment.
      expect(mockTvetService.updateLogbookEntry).toHaveBeenCalledWith(
        'lb1',
        expect.anything(),
        { userId: 'user-1', userRoles: [], tenantId: 'tenant-1' },
      );
    });
  });

  // The self-ownership context must be built from the roles that AUTHORIZED
  // this route, not from every role the caller happens to hold. The service
  // side decides "is this a student writing their own logbook?" with
  // isStudentOnlyCaller, which reads the whole set as staff the moment one
  // staff-tier role appears — so passing req.userRoles let any trainee who also
  // holds an unrelated staff role waive the check entirely.
  describe('logbook self-ownership scope (multi-role caller)', () => {
    // A trainee who also works the library counter. `librarian` is staff-tier
    // (hierarchy 50) and has nothing to do with industrial attachments.
    const traineeLibrarian = (authorizedRoles: string[]) =>
      ({
        user: { tenant_id: 'tenant-1', sub: 'trainee-u' },
        userRoles: ['student', 'librarian'],
        authorizedRoles,
      }) as unknown as Request;

    it('addLogbookEntry keeps a STUDENT+LIBRARIAN caller student-scoped', () => {
      controller.addLogbookEntry(
        'classmate-att',
        {} as any,
        traineeLibrarian(['student']),
      );

      const ctx = mockTvetService.addLogbookEntry.mock.calls[0][1];
      // The consequence that matters: the service-side self-check must still
      // see a student-only caller, or the trainee can post logbook entries onto
      // a classmate's attachment.
      expect(isStudentOnlyCaller(ctx.userRoles)).toBe(true);
      expect(ctx.userRoles).toEqual(['student']);
    });

    it('updateLogbookEntry keeps a STUDENT+LIBRARIAN caller student-scoped', () => {
      controller.updateLogbookEntry(
        'lb1',
        {} as any,
        traineeLibrarian(['student']),
      );

      const ctx = mockTvetService.updateLogbookEntry.mock.calls[0][2];
      expect(isStudentOnlyCaller(ctx.userRoles)).toBe(true);
      expect(ctx.userRoles).toEqual(['student']);
    });

    it('still grants staff access when TEACHER authorized the route', () => {
      controller.addLogbookEntry(
        'any-att',
        {} as any,
        {
          user: { tenant_id: 'tenant-1', sub: 'teacher-u' },
          userRoles: ['student', 'teacher'],
          authorizedRoles: ['student', 'teacher'],
        } as unknown as Request,
      );

      const ctx = mockTvetService.addLogbookEntry.mock.calls[0][1];
      expect(ctx.userRoles).toEqual(['student', 'teacher']);
      expect(isStudentOnlyCaller(ctx.userRoles)).toBe(false);
    });

    it('falls back to the assigned set when RolesGuard attached none', () => {
      controller.updateLogbookEntry(
        'lb1',
        {} as any,
        {
          user: { tenant_id: 'tenant-1', sub: 'u-1' },
          userRoles: ['student'],
        } as unknown as Request,
      );

      const ctx = mockTvetService.updateLogbookEntry.mock.calls[0][2];
      expect(ctx.userRoles).toEqual(['student']);
    });
  });

  describe('approveLogbookEntry', () => {
    it('should call service with id, approver sub, and tenant_id', () => {
      controller.approveLogbookEntry('lb1', mockReq());
      expect(mockTvetService.approveLogbookEntry).toHaveBeenCalledWith(
        'lb1',
        'user-1',
        { userId: 'user-1', userRoles: [], tenantId: 'tenant-1' },
      );
    });
  });

  // ========== STUDENT PROGRESS ==========
  describe('getStudentProgress', () => {
    it('should call service with studentId, tenant_id, and programId', () => {
      const req = mockReq();
      (req as any).query = { programId: 'prog1' };
      controller.getStudentProgress('s1', 'prog1', req);
      expect(mockTvetService.getStudentCompetencyProgress).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        'prog1',
        'user-1',
      );
    });
  });

  // R-IDOR: GET /tvet/students/:studentId/progress is role-gated to STUDENT.
  // Without ParentChildGuard a STUDENT JWT could iterate studentId and read any
  // same-tenant student's competency progress (Prisma role bypasses RLS, only
  // tenant_id scoped the query). Lock the guard at the handler level.
  describe('ParentChildGuard wired on getStudentProgress (cross-family IDOR)', () => {
    it('guards GET students/:studentId/progress', () => {
      const guards =
        (Reflect.getMetadata(
          '__guards__',
          TvetAssessmentsController.prototype.getStudentProgress,
        ) as unknown[] | undefined) ?? [];
      expect(guards).toContain(ParentChildGuard);
    });
  });

  // ========== STATS ==========
  describe('getStats', () => {
    it('should call service with tenant_id', () => {
      controller.getStats(mockReq());
      expect(mockIndustryFacade.getTvetStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('getPrincipalStats', () => {
    it('should call service with tenant_id', () => {
      controller.getPrincipalStats(mockReq());
      expect(mockIndustryFacade.getPrincipalStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('getLiaisonStats', () => {
    it('should call service with tenant_id', () => {
      controller.getLiaisonStats(mockReq());
      expect(mockIndustryFacade.getLiaisonStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('getHodStats', () => {
    it('should call service with tenant_id', () => {
      controller.getHodStats(mockReq());
      expect(mockIndustryFacade.getHodStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('getWorkshopStats', () => {
    it('should call service with tenant_id', () => {
      controller.getWorkshopStats(mockReq());
      expect(mockIndustryFacade.getWorkshopStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('getPassRates', () => {
    it('should call service with tenant_id', () => {
      controller.getPassRates(mockReq());
      expect(mockIndustryFacade.getCompetencyPassRates).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });
  });

  // ========== INSTRUCTOR ==========
  describe('getInstructorUnits', () => {
    it('should call service with tenant_id and user sub', () => {
      controller.getInstructorUnits(mockReq());
      expect(
        mockIndustryFacade.getInstructorAssignedUnits,
      ).toHaveBeenCalledWith('tenant-1', 'user-1');
    });
  });

  describe('getPendingAssessmentsCount', () => {
    it('should call service with tenant_id and user sub', () => {
      controller.getPendingAssessmentsCount(mockReq());
      expect(
        mockIndustryFacade.getPendingAssessmentsCount,
      ).toHaveBeenCalledWith('tenant-1', 'user-1');
    });
  });

  describe('getInstructorTraineeCount', () => {
    it('should call service with tenant_id and user sub', () => {
      controller.getInstructorTraineeCount(mockReq());
      expect(mockIndustryFacade.getInstructorTraineeCount).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('getPendingLogbooksCount', () => {
    it('should call service with tenant_id', () => {
      controller.getPendingLogbooksCount(
        Object.assign(mockReq(), { authorizedRoles: ['admin'] }),
      );
      expect(mockIndustryFacade.getPendingLogbooksCount).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });
  });

  // ========== TRADES ==========
  describe('getTrades', () => {
    it('should call service with tenant_id', () => {
      controller.getTrades(mockReq());
      expect(mockIndustryFacade.getTrades).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });
  });

  describe('getTradeById', () => {
    it('should call service with id and tenant_id', () => {
      controller.getTradeById('t1', mockReq());
      expect(mockIndustryFacade.getTradeById).toHaveBeenCalledWith(
        't1',
        'tenant-1',
      );
    });
  });

  describe('createTrade', () => {
    it('should call service with tenant_id and dto', () => {
      const dto = { name: 'Welding', code: 'WLD' } as any;
      controller.createTrade(mockReq(), dto);
      expect(mockIndustryFacade.createTrade).toHaveBeenCalledWith(
        'tenant-1',
        dto,
      );
    });
  });

  describe('updateTrade', () => {
    it('should call service with id, tenant_id, and dto', () => {
      const dto = { name: 'Updated Trade' } as any;
      controller.updateTrade('t1', mockReq(), dto);
      expect(mockIndustryFacade.updateTrade).toHaveBeenCalledWith(
        't1',
        'tenant-1',
        dto,
      );
    });
  });

  describe('deleteTrade', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteTrade('t1', mockReq());
      expect(mockIndustryFacade.deleteTrade).toHaveBeenCalledWith(
        't1',
        'tenant-1',
      );
    });
  });

  // ========== INDUSTRY PARTNERS ==========
  describe('getPartners', () => {
    it('should call service with tenant_id', () => {
      controller.getPartners(mockReq());
      expect(mockIndustryFacade.getPartners).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });
  });

  describe('getPartnerById', () => {
    it('should call service with id and tenant_id', () => {
      controller.getPartnerById('p1', mockReq());
      expect(mockIndustryFacade.getPartnerById).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
      );
    });
  });

  describe('createPartner', () => {
    it('should call service with tenant_id and dto', () => {
      const dto = { name: 'Acme Corp', contact_email: 'info@acme.com' } as any;
      controller.createPartner(mockReq(), dto);
      expect(mockIndustryFacade.createPartner).toHaveBeenCalledWith(
        'tenant-1',
        dto,
      );
    });
  });

  describe('updatePartner', () => {
    it('should call service with id, tenant_id, and dto', () => {
      const dto = { name: 'Updated Partner' } as any;
      controller.updatePartner('p1', mockReq(), dto);
      expect(mockIndustryFacade.updatePartner).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
        dto,
      );
    });
  });

  describe('deletePartner', () => {
    it('should call service with id and tenant_id', () => {
      controller.deletePartner('p1', mockReq());
      expect(mockIndustryFacade.deletePartner).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
      );
    });
  });

  // ========== Error propagation (sync) ==========
  describe('error propagation', () => {
    it('should propagate errors from findCompetencyUnitById', () => {
      const err = new Error('Not found');
      mockTvetService.findCompetencyUnitById.mockImplementationOnce(() => {
        throw err;
      });
      expect(() => controller.findCompetencyUnit('bad-id', mockReq())).toThrow(
        err,
      );
    });

    it('should propagate errors from deleteTrade', () => {
      const err = new Error('Has units');
      mockIndustryFacade.deleteTrade.mockImplementationOnce(() => {
        throw err;
      });
      expect(() => controller.deleteTrade('t1', mockReq())).toThrow(err);
    });
  });

  // ========== Branch coverage: ?? falsy paths (missing tenant_id / sub) ==========
  describe('branch coverage — missing tenant_id triggers ?? falsy path', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;
    const reqNoSub = () =>
      ({ user: { tenant_id: 't1' } }) as unknown as Request;
    const reqEmpty = () => ({ user: {} }) as unknown as Request;

    // createCompetencyUnit — missing tenant_id is refused → throws ForbiddenException
    it('createCompetencyUnit with missing tenant_id should throw', () => {
      expect(() =>
        controller.createCompetencyUnit({ name: 'U' } as any, reqNoTenant()),
      ).toThrow(ForbiddenException);
    });

    // findAllCompetencyUnits — missing tenant_id is refused → throws ForbiddenException
    it('findAllCompetencyUnits with missing tenant_id', async () => {
      await expect(async () =>
        controller.findAllCompetencyUnits(reqNoTenant(), {}),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.findAllCompetencyUnits).not.toHaveBeenCalled();
    });

    // findCompetencyUnit — missing tenant_id is refused
    it('findCompetencyUnit with missing tenant_id', async () => {
      await expect(async () =>
        controller.findCompetencyUnit('id1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.findCompetencyUnitById).not.toHaveBeenCalled();
    });

    // updateCompetencyUnit — missing tenant_id is refused
    it('updateCompetencyUnit with missing tenant_id', async () => {
      // Refused before the tenant is even read: nothing can run either way.
      expect(
        refusalOf(() =>
          controller.updateCompetencyUnit('id1', {}, reqNoTenant()),
        ),
      ).toMatchObject(UNIT_REFUSED);
      expect(mockTvetService.updateCompetencyUnit).not.toHaveBeenCalled();
    });

    // deleteCompetencyUnit — missing tenant_id is refused
    it('deleteCompetencyUnit with missing tenant_id', async () => {
      // Refused before the tenant is even read: nothing can run either way.
      expect(
        refusalOf(() => controller.deleteCompetencyUnit('id1', reqNoTenant())),
      ).toMatchObject(UNIT_REFUSED);
      expect(mockTvetService.deleteCompetencyUnit).not.toHaveBeenCalled();
    });

    // createAssessment — missing tenant_id is refused → throws ForbiddenException
    it('createAssessment with missing tenant_id should throw', async () => {
      await expect(
        controller.createAssessment({} as any, reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
    });

    // createAssessment — no sub is refused before staff resolution.
    it('createAssessment with missing sub', async () => {
      mockTvetService.createCompetencyAssessment.mockReturnValue({});
      await expect(async () =>
        controller.createAssessment({}, reqNoSub()),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
      expect(mockTvetService.createCompetencyAssessment).not.toHaveBeenCalled();
    });

    // findAssessments — missing tenant_id is refused + ternaries on fromDate/toDate
    it('findAssessments with missing tenant_id', async () => {
      await expect(async () =>
        controller.findAssessments(reqNoTenant(), {}),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.findCompetencyAssessments).not.toHaveBeenCalled();
    });

    it('findAssessments with fromDate and toDate set', async () => {
      await controller.findAssessments(mockReq(), {
        fromDate: '2024-01-01',
        toDate: '2024-12-31',
      } as any);
      expect(mockTvetService.findCompetencyAssessments).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
        { userId: 'staff-1', actorUserId: 'user-1', roles: undefined },
      );
    });

    // updateAssessment — missing tenant_id is refused (staff resolves to the default row)
    it('updateAssessment with missing tenant_id', async () => {
      // Refused before the tenant is even read: nothing can run either way.
      expect(
        refusalOf(() => controller.updateAssessment('id1', {}, reqNoTenant())),
      ).toMatchObject(OUTCOME_REFUSED);
      expect(mockTvetService.updateCompetencyAssessment).not.toHaveBeenCalled();
    });

    // deleteAssessment — missing tenant_id is refused
    it('deleteAssessment with missing tenant_id', async () => {
      // Refused before the tenant is even read: nothing can run either way.
      expect(
        refusalOf(() => controller.deleteAssessment('id1', reqNoTenant())),
      ).toMatchObject(OUTCOME_REFUSED);
      expect(mockTvetService.deleteCompetencyAssessment).not.toHaveBeenCalled();
    });

    // createAttachment — missing tenant_id is refused → throws
    it('createAttachment with missing tenant_id should throw', () => {
      expect(() =>
        controller.createAttachment({} as any, reqNoTenant()),
      ).toThrow(ForbiddenException);
    });

    // findAttachments — missing tenant_id is refused + ternaries on upcoming/ongoing
    it('findAttachments with missing tenant_id', async () => {
      await expect(async () =>
        controller.findAttachments(reqNoTenant(), {}),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.findAttachments).not.toHaveBeenCalled();
    });

    it('findAttachments with upcoming=true and ongoing=true', () => {
      controller.findAttachments(mockReq(), {
        upcoming: 'true',
        ongoing: 'true',
      } as any);
      expect(mockTvetService.findAttachments).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ upcoming: true, ongoing: true }),
        emptyOrganizationCaller,
      );
    });

    // findAttachment — missing tenant_id is refused
    it('findAttachment with missing tenant_id', async () => {
      await expect(async () =>
        controller.findAttachment('id1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.findAttachmentById).not.toHaveBeenCalled();
    });

    // updateAttachment — missing tenant_id is refused
    it('updateAttachment with missing tenant_id', async () => {
      await expect(async () =>
        controller.updateAttachment('id1', {}, reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.updateAttachment).not.toHaveBeenCalled();
    });

    // approveAttachment — missing tenant_id is refused AND missing sub is refused
    it('approveAttachment with missing tenant_id and sub', async () => {
      await expect(async () =>
        controller.approveAttachment('id1', APPROVE_DTO, reqEmpty()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.approveAttachment).not.toHaveBeenCalled();
    });

    // startAttachment — missing tenant_id is refused
    it('startAttachment with missing tenant_id', async () => {
      await expect(async () =>
        controller.startAttachment('id1', START_DTO, reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.startAttachment).not.toHaveBeenCalled();
    });

    // completeAttachment — missing tenant_id is refused
    it('completeAttachment with missing tenant_id', async () => {
      await expect(async () =>
        controller.completeAttachment(
          'id1',
          { evaluationScore: 80 },
          reqNoTenant(),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.completeAttachment).not.toHaveBeenCalled();
    });

    // gradeAttachment (retired, FR-011) — missing tenant_id is refused before the retired-route refusal
    it('gradeAttachment with missing tenant_id', async () => {
      const dto = { supervisorScore: 70, assessorScore: 75 } as any;
      await expect(async () =>
        controller.gradeAttachment('id1', dto, reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.gradeAttachment).not.toHaveBeenCalled();
    });

    // addLogbookEntry — missing tenant_id is refused → throws
    it('addLogbookEntry with missing tenant_id should throw', () => {
      expect(() =>
        controller.addLogbookEntry('att1', {} as any, reqNoTenant()),
      ).toThrow(ForbiddenException);
    });

    // updateLogbookEntry — missing tenant_id is refused (owner context carries empty tenant)
    it('updateLogbookEntry with missing tenant_id', async () => {
      await expect(async () =>
        controller.updateLogbookEntry('id1', {}, reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockTvetService.updateLogbookEntry).not.toHaveBeenCalled();
    });

    // approveLogbookEntry — missing sub is refused AND missing tenant_id is refused
    it('approveLogbookEntry with missing sub and tenant_id', async () => {
      await expect(async () =>
        controller.approveLogbookEntry('id1', reqEmpty()),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockTvetService.approveLogbookEntry).not.toHaveBeenCalled();
    });

    // getStudentProgress — missing tenant_id is refused
    it('getStudentProgress with missing tenant_id', async () => {
      await expect(async () =>
        controller.getStudentProgress('s1', 'p1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockTvetService.getStudentCompetencyProgress,
      ).not.toHaveBeenCalled();
    });

    // Stats endpoints — missing tenant_id is refused
    it('getStats with missing tenant_id', async () => {
      await expect(async () =>
        controller.getStats(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getTvetStats).not.toHaveBeenCalled();
    });

    it('getPrincipalStats with missing tenant_id', async () => {
      await expect(async () =>
        controller.getPrincipalStats(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getPrincipalStats).not.toHaveBeenCalled();
    });

    it('getLiaisonStats with missing tenant_id', async () => {
      await expect(async () =>
        controller.getLiaisonStats(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getLiaisonStats).not.toHaveBeenCalled();
    });

    it('getHodStats with missing tenant_id', async () => {
      await expect(async () =>
        controller.getHodStats(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getHodStats).not.toHaveBeenCalled();
    });

    it('getWorkshopStats with missing tenant_id', async () => {
      await expect(async () =>
        controller.getWorkshopStats(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getWorkshopStats).not.toHaveBeenCalled();
    });

    it('getPassRates with missing tenant_id', async () => {
      await expect(async () =>
        controller.getPassRates(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getCompetencyPassRates).not.toHaveBeenCalled();
    });

    // Instructor endpoints — missing tenant_id is refused AND missing sub is refused
    it('getInstructorUnits with missing tenant_id and sub', async () => {
      await expect(async () =>
        controller.getInstructorUnits(reqEmpty()),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockIndustryFacade.getInstructorAssignedUnits,
      ).not.toHaveBeenCalled();
    });

    it('getPendingAssessmentsCount with missing tenant_id and sub', async () => {
      await expect(async () =>
        controller.getPendingAssessmentsCount(reqEmpty()),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockIndustryFacade.getPendingAssessmentsCount,
      ).not.toHaveBeenCalled();
    });

    it('getInstructorTraineeCount with missing tenant_id and sub', async () => {
      await expect(async () =>
        controller.getInstructorTraineeCount(reqEmpty()),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockIndustryFacade.getInstructorTraineeCount,
      ).not.toHaveBeenCalled();
    });

    it('getPendingLogbooksCount with missing tenant_id', async () => {
      await expect(async () =>
        controller.getPendingLogbooksCount(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getPendingLogbooksCount).not.toHaveBeenCalled();
    });

    // Trades — missing tenant_id is refused
    it('getTrades with missing tenant_id', async () => {
      await expect(async () =>
        controller.getTrades(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getTrades).not.toHaveBeenCalled();
    });

    it('getTradeById with missing tenant_id', async () => {
      await expect(async () =>
        controller.getTradeById('t1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getTradeById).not.toHaveBeenCalled();
    });

    it('createTrade with missing tenant_id', async () => {
      await expect(async () =>
        controller.createTrade(reqNoTenant(), {}),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.createTrade).not.toHaveBeenCalled();
    });

    it('updateTrade with missing tenant_id', async () => {
      await expect(async () =>
        controller.updateTrade('t1', reqNoTenant(), {}),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.updateTrade).not.toHaveBeenCalled();
    });

    it('deleteTrade with missing tenant_id', async () => {
      await expect(async () =>
        controller.deleteTrade('t1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.deleteTrade).not.toHaveBeenCalled();
    });

    // Partners — missing tenant_id is refused
    it('getPartners with missing tenant_id', async () => {
      await expect(async () =>
        controller.getPartners(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getPartners).not.toHaveBeenCalled();
    });

    it('getPartnerById with missing tenant_id', async () => {
      await expect(async () =>
        controller.getPartnerById('p1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.getPartnerById).not.toHaveBeenCalled();
    });

    it('createPartner with missing tenant_id', async () => {
      await expect(async () =>
        controller.createPartner(reqNoTenant(), {}),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.createPartner).not.toHaveBeenCalled();
    });

    it('updatePartner with missing tenant_id', async () => {
      await expect(async () =>
        controller.updatePartner('p1', reqNoTenant(), {}),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.updatePartner).not.toHaveBeenCalled();
    });

    it('deletePartner with missing tenant_id', async () => {
      await expect(async () =>
        controller.deletePartner('p1', reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(mockIndustryFacade.deletePartner).not.toHaveBeenCalled();
    });
  });

  // ========== BOTH-BRANCH COVERAGE ==========
  describe('both-branch coverage for ?? and ?: operators', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;
    const reqNoSub = () =>
      ({ user: { tenant_id: 't1' } }) as unknown as Request;

    // ── createAssessment: sub present (truthy path of ?? for sub) ──
    it('createAssessment resolves staff.id when sub present', async () => {
      const req = mockReq();
      await controller.createAssessment({} as any, req);
      expect(mockTvetService.createCompetencyAssessment).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          assessor_id: 'staff-1',
        }),
        {
          userId: 'staff-1',
          actorUserId: 'user-1',
          roles: undefined,
        },
      );
    });

    // ── findAssessments: both fromDate/toDate present (truthy ternary) ──
    it('findAssessments with fromDate and toDate provided converts to Date', async () => {
      await controller.findAssessments(mockReq(), {
        fromDate: '2026-01-01',
        toDate: '2026-12-31',
      } as any);
      expect(mockTvetService.findCompetencyAssessments).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
        { userId: 'staff-1', actorUserId: 'user-1', roles: undefined },
      );
    });

    // ── findAssessments: fromDate/toDate absent (falsy ternary) ──
    it('findAssessments without fromDate and toDate passes undefined', async () => {
      await controller.findAssessments(mockReq(), {} as any);
      expect(mockTvetService.findCompetencyAssessments).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: undefined,
          toDate: undefined,
        }),
        { userId: 'staff-1', actorUserId: 'user-1', roles: undefined },
      );
    });

    // ── findAssessments: only fromDate present ──
    it('findAssessments with only fromDate', async () => {
      await controller.findAssessments(mockReq(), {
        fromDate: '2026-06-01',
      } as any);
      expect(mockTvetService.findCompetencyAssessments).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: undefined,
        }),
        { userId: 'staff-1', actorUserId: 'user-1', roles: undefined },
      );
    });

    // ── findAssessments: only toDate present ──
    it('findAssessments with only toDate', async () => {
      await controller.findAssessments(mockReq(), {
        toDate: '2026-06-01',
      } as any);
      expect(mockTvetService.findCompetencyAssessments).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: undefined,
          toDate: expect.any(Date),
        }),
        { userId: 'staff-1', actorUserId: 'user-1', roles: undefined },
      );
    });

    // ── findAttachments: upcoming/ongoing truthy vs falsy ──
    it('findAttachments with upcoming=true and ongoing=true', () => {
      controller.findAttachments(mockReq(), {
        upcoming: 'true',
        ongoing: 'true',
      } as any);
      expect(mockTvetService.findAttachments).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          upcoming: true,
          ongoing: true,
        }),
        emptyOrganizationCaller,
      );
    });

    it('findAttachments with upcoming=false and ongoing=false', () => {
      controller.findAttachments(mockReq(), {
        upcoming: 'false',
        ongoing: 'false',
      } as any);
      expect(mockTvetService.findAttachments).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          upcoming: false,
          ongoing: false,
        }),
        emptyOrganizationCaller,
      );
    });

    it('findAttachments with no upcoming/ongoing query params', () => {
      controller.findAttachments(mockReq(), {} as any);
      expect(mockTvetService.findAttachments).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          upcoming: false,
          ongoing: false,
        }),
        emptyOrganizationCaller,
      );
    });

    // ── approveAttachment: both tenant_id and sub present ──
    it('approveAttachment with tenant_id and sub present', () => {
      controller.approveAttachment('a1', APPROVE_DTO, mockReq());
      expect(mockTvetService.approveAttachment).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        'user-1',
        APPROVE_DTO,
        emptyOrganizationCaller,
      );
    });

    // ── approveAttachment: sub missing ──
    it('approveAttachment with missing sub', async () => {
      await expect(async () =>
        controller.approveAttachment('a1', APPROVE_DTO, reqNoSub()),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockTvetService.approveAttachment).not.toHaveBeenCalled();
    });

    // ── approveLogbookEntry: sub and tenant present ──
    it('approveLogbookEntry with sub and tenant present', () => {
      controller.approveLogbookEntry('lb1', mockReq());
      expect(mockTvetService.approveLogbookEntry).toHaveBeenCalledWith(
        'lb1',
        'user-1',
        { userId: 'user-1', userRoles: [], tenantId: 'tenant-1' },
      );
    });

    // ── approveLogbookEntry: sub missing ──
    it('approveLogbookEntry with missing sub', async () => {
      await expect(async () =>
        controller.approveLogbookEntry('lb1', reqNoSub()),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockTvetService.approveLogbookEntry).not.toHaveBeenCalled();
    });

    // ── getInstructorUnits: both present ──
    it('getInstructorUnits with tenant and sub present', () => {
      controller.getInstructorUnits(mockReq());
      expect(
        mockIndustryFacade.getInstructorAssignedUnits,
      ).toHaveBeenCalledWith('tenant-1', 'user-1');
    });

    // ── getInstructorUnits: tenant missing, sub present ──
    it('getInstructorUnits with missing tenant', async () => {
      await expect(async () =>
        controller.getInstructorUnits(reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockIndustryFacade.getInstructorAssignedUnits,
      ).not.toHaveBeenCalled();
    });

    // ── getInstructorUnits: both tenant and sub missing ──
    it('getInstructorUnits with both missing', async () => {
      const reqEmpty = () => ({ user: {} }) as unknown as Request;
      await expect(async () =>
        controller.getInstructorUnits(reqEmpty()),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockIndustryFacade.getInstructorAssignedUnits,
      ).not.toHaveBeenCalled();
    });

    // ── getPendingAssessmentsCount: both present ──
    it('getPendingAssessmentsCount with tenant and sub present', () => {
      controller.getPendingAssessmentsCount(mockReq());
      expect(
        mockIndustryFacade.getPendingAssessmentsCount,
      ).toHaveBeenCalledWith('tenant-1', 'user-1');
    });

    // ── getInstructorTraineeCount: both present ──
    it('getInstructorTraineeCount with tenant and sub present', () => {
      controller.getInstructorTraineeCount(mockReq());
      expect(mockIndustryFacade.getInstructorTraineeCount).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    // ── getStudentProgress: tenant present ──
    it('getStudentProgress with tenant present', () => {
      controller.getStudentProgress('s1', 'prog1', mockReq());
      expect(mockTvetService.getStudentCompetencyProgress).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        'prog1',
        'user-1',
      );
    });

    // ── completeAttachment: tenant present ──
    it('completeAttachment with tenant present passes no score to the retired route', () => {
      controller.completeAttachment(
        'a1',
        { evaluationScore: 85 } as any,
        mockReq(),
      );
      expect(mockTvetService.completeAttachment).toHaveBeenCalledWith();
    });

    // ── gradeAttachment: tenant present ──
    it('gradeAttachment with tenant present passes no score to the retired route', () => {
      const dto = { supervisorScore: 80 } as any;
      controller.gradeAttachment('a1', dto, mockReq());
      expect(mockTvetService.gradeAttachment).toHaveBeenCalledWith();
    });

    // ── startAttachment: tenant present ──
    it('startAttachment with tenant present', () => {
      controller.startAttachment('a1', START_DTO, mockReq());
      expect(mockTvetService.startAttachment).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        'user-1',
        START_DTO,
        emptyOrganizationCaller,
      );
    });

    // ── updateLogbookEntry: tenant present ──
    it('updateLogbookEntry with tenant present', () => {
      controller.updateLogbookEntry('lb1', {} as any, mockReq());
      expect(mockTvetService.updateLogbookEntry).toHaveBeenCalledWith(
        'lb1',
        expect.anything(),
        { userId: 'user-1', userRoles: [], tenantId: 'tenant-1' },
      );
    });

    // ── updateAssessment: tenant present ──
    it('updateAssessment with tenant present is refused (FR-009)', () => {
      expect(
        refusalOf(() =>
          controller.updateAssessment('a1', {} as never, mockReq()),
        ),
      ).toMatchObject(OUTCOME_REFUSED);
      expect(mockTvetService.updateCompetencyAssessment).not.toHaveBeenCalled();
    });

    // ── deleteAssessment: tenant present ──
    it('deleteAssessment with tenant present is refused (FR-009)', () => {
      expect(
        refusalOf(() => controller.deleteAssessment('a1', mockReq())),
      ).toMatchObject(OUTCOME_REFUSED);
      expect(mockTvetService.deleteCompetencyAssessment).not.toHaveBeenCalled();
    });

    // ── stats endpoints: tenant present ──
    it('getStats with tenant present', () => {
      controller.getStats(mockReq());
      expect(mockIndustryFacade.getTvetStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('getPrincipalStats with tenant present', () => {
      controller.getPrincipalStats(mockReq());
      expect(mockIndustryFacade.getPrincipalStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('getLiaisonStats with tenant present', () => {
      controller.getLiaisonStats(mockReq());
      expect(mockIndustryFacade.getLiaisonStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('getHodStats with tenant present', () => {
      controller.getHodStats(mockReq());
      expect(mockIndustryFacade.getHodStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('getWorkshopStats with tenant present', () => {
      controller.getWorkshopStats(mockReq());
      expect(mockIndustryFacade.getWorkshopStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('getPassRates with tenant present', () => {
      controller.getPassRates(mockReq());
      expect(mockIndustryFacade.getCompetencyPassRates).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('getPendingLogbooksCount with tenant present', () => {
      controller.getPendingLogbooksCount(
        Object.assign(mockReq(), { authorizedRoles: ['admin'] }),
      );
      expect(mockIndustryFacade.getPendingLogbooksCount).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });

    // ── trades and partners: tenant present ──
    it('getTrades with tenant present', () => {
      controller.getTrades(mockReq());
      expect(mockIndustryFacade.getTrades).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });

    it('getTradeById with tenant present', () => {
      controller.getTradeById('t1', mockReq());
      expect(mockIndustryFacade.getTradeById).toHaveBeenCalledWith(
        't1',
        'tenant-1',
      );
    });

    it('createTrade with tenant present', () => {
      controller.createTrade(mockReq(), {} as any);
      expect(mockIndustryFacade.createTrade).toHaveBeenCalledWith(
        'tenant-1',
        {},
      );
    });

    it('updateTrade with tenant present', () => {
      controller.updateTrade('t1', mockReq(), {} as any);
      expect(mockIndustryFacade.updateTrade).toHaveBeenCalledWith(
        't1',
        'tenant-1',
        {},
      );
    });

    it('deleteTrade with tenant present', () => {
      controller.deleteTrade('t1', mockReq());
      expect(mockIndustryFacade.deleteTrade).toHaveBeenCalledWith(
        't1',
        'tenant-1',
      );
    });

    it('getPartners with tenant present', () => {
      controller.getPartners(mockReq());
      expect(mockIndustryFacade.getPartners).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });

    it('getPartnerById with tenant present', () => {
      controller.getPartnerById('p1', mockReq());
      expect(mockIndustryFacade.getPartnerById).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
      );
    });

    it('createPartner with tenant present', () => {
      controller.createPartner(mockReq(), {} as any);
      expect(mockIndustryFacade.createPartner).toHaveBeenCalledWith(
        'tenant-1',
        {},
      );
    });

    it('updatePartner with tenant present', () => {
      controller.updatePartner('p1', mockReq(), {} as any);
      expect(mockIndustryFacade.updatePartner).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
        {},
      );
    });

    it('deletePartner with tenant present', () => {
      controller.deletePartner('p1', mockReq());
      expect(mockIndustryFacade.deletePartner).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
      );
    });

    // ── createCompetencyUnit: tenant present (happy path) ──
    it('createCompetencyUnit with tenant present succeeds', () => {
      controller.createCompetencyUnit({ name: 'Unit1' } as any, mockReq());
      expect(mockTvetService.createCompetencyUnit).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Unit1', tenant_id: 'tenant-1' }),
        { actorUserId: 'user-1', roles: undefined },
      );
    });

    // ── createAttachment: tenant present ──
    it('createAttachment with tenant present succeeds', () => {
      controller.createAttachment({ student_id: 's1' } as any, mockReq());
      expect(mockTvetService.createAttachment).toHaveBeenCalledWith(
        expect.objectContaining({ student_id: 's1', tenant_id: 'tenant-1' }),
        emptyOrganizationCaller,
      );
    });

    // ── addLogbookEntry: tenant present ──
    it('addLogbookEntry with tenant present succeeds', () => {
      controller.addLogbookEntry(
        'att1',
        { description: 'work' } as any,
        mockReq(),
      );
      expect(mockTvetService.addLogbookEntry).toHaveBeenCalledWith(
        expect.objectContaining({
          attachment_id: 'att1',
          tenant_id: 'tenant-1',
        }),
        { userId: 'user-1', userRoles: [], tenantId: 'tenant-1' },
      );
    });

    // ── findAllCompetencyUnits: tenant present ──
    it('findAllCompetencyUnits with tenant present', () => {
      const query = { programId: 'p1' } as any;
      controller.findAllCompetencyUnits(mockReq(), query);
      expect(mockTvetService.findAllCompetencyUnits).toHaveBeenCalledWith(
        'tenant-1',
        query,
        { actorUserId: 'user-1', roles: undefined },
      );
    });

    // ── findCompetencyUnit: tenant present ──
    it('findCompetencyUnit with tenant present', () => {
      controller.findCompetencyUnit('cu1', mockReq());
      expect(mockTvetService.findCompetencyUnitById).toHaveBeenCalledWith(
        'cu1',
        'tenant-1',
        { actorUserId: 'user-1', roles: undefined },
      );
    });

    // ── updateCompetencyUnit: tenant present ──
    it('updateCompetencyUnit with tenant present is refused (FR-014)', () => {
      expect(
        refusalOf(() =>
          controller.updateCompetencyUnit('cu1', {} as never, mockReq()),
        ),
      ).toMatchObject(UNIT_REFUSED);
      expect(mockTvetService.updateCompetencyUnit).not.toHaveBeenCalled();
    });

    // ── deleteCompetencyUnit: tenant present ──
    it('deleteCompetencyUnit with tenant present is refused (FR-014)', () => {
      expect(
        refusalOf(() => controller.deleteCompetencyUnit('cu1', mockReq())),
      ).toMatchObject(UNIT_REFUSED);
      expect(mockTvetService.deleteCompetencyUnit).not.toHaveBeenCalled();
    });

    // ── findAttachment: tenant present ──
    it('findAttachment with tenant present', () => {
      controller.findAttachment('a1', mockReq());
      expect(mockTvetService.findAttachmentById).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        emptyOrganizationCaller,
      );
    });

    // ── updateAttachment: tenant present ──
    it('updateAttachment with tenant present', () => {
      controller.updateAttachment('a1', {} as any, mockReq());
      expect(mockTvetService.updateAttachment).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        expect.anything(),
        emptyOrganizationCaller,
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('createCompetencyUnit — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.createCompetencyUnit(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createCompetencyUnit — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.createCompetencyUnit(
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAllCompetencyUnits — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.findAllCompetencyUnits(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAllCompetencyUnits — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.findAllCompetencyUnits(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findCompetencyUnit — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.findCompetencyUnit(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findCompetencyUnit — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.findCompetencyUnit(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateCompetencyUnit — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateCompetencyUnit(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      DomainException,
      'Competency units are never edited or deleted in place; create a superseding unit version instead',
    );
  });

  it('updateCompetencyUnit — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateCompetencyUnit(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      DomainException,
      'Competency units are never edited or deleted in place; create a superseding unit version instead',
    );
  });

  it('deleteCompetencyUnit — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.deleteCompetencyUnit(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      DomainException,
      'Competency units are never edited or deleted in place; create a superseding unit version instead',
    );
  });

  it('deleteCompetencyUnit — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.deleteCompetencyUnit(
          '00000000-0000-0000-0000-000000000001',
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      DomainException,
      'Competency units are never edited or deleted in place; create a superseding unit version instead',
    );
  });

  it('createAssessment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.createAssessment(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createAssessment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.createAssessment(
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAssessments — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.findAssessments(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAssessments — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.findAssessments(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateAssessment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateAssessment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      DomainException,
      'Competency assessments are never edited or deleted in place; record a new attempt component outcome instead',
    );
  });

  it('updateAssessment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateAssessment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      DomainException,
      'Competency assessments are never edited or deleted in place; record a new attempt component outcome instead',
    );
  });

  it('deleteAssessment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.deleteAssessment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      DomainException,
      'Competency assessments are never edited or deleted in place; record a new attempt component outcome instead',
    );
  });

  it('deleteAssessment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.deleteAssessment(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      DomainException,
      'Competency assessments are never edited or deleted in place; record a new attempt component outcome instead',
    );
  });

  it('createAttachment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.createAttachment(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createAttachment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.createAttachment(
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAttachments — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.findAttachments(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAttachments — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.findAttachments(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAttachment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.findAttachment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAttachment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.findAttachment(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateAttachment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateAttachment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateAttachment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateAttachment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('approveAttachment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.approveAttachment(
          '00000000-0000-0000-0000-000000000001',
          APPROVE_DTO,
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('approveAttachment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.approveAttachment(
          '00000000-0000-0000-0000-000000000001',
          APPROVE_DTO,
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('startAttachment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.startAttachment(
          '00000000-0000-0000-0000-000000000001',
          START_DTO,
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('startAttachment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.startAttachment(
          '00000000-0000-0000-0000-000000000001',
          START_DTO,
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('completeAttachment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.completeAttachment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('completeAttachment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.completeAttachment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('gradeAttachment — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.gradeAttachment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('gradeAttachment — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.gradeAttachment(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('addLogbookEntry — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.addLogbookEntry(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('addLogbookEntry — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.addLogbookEntry(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateLogbookEntry — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateLogbookEntry(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  it('updateLogbookEntry — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateLogbookEntry(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  it('approveLogbookEntry — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.approveLogbookEntry(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  it('approveLogbookEntry — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.approveLogbookEntry(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      UnauthorizedException,
      'Authenticated actor required',
    );
  });

  it('getStudentProgress — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getStudentProgress(
          '00000000-0000-0000-0000-000000000001',
          undefined,
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStudentProgress — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getStudentProgress(
          '00000000-0000-0000-0000-000000000001',
          undefined,
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStats — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getStats(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStats — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getStats(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPrincipalStats — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getPrincipalStats(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPrincipalStats — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getPrincipalStats(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getLiaisonStats — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getLiaisonStats(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getLiaisonStats — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getLiaisonStats(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getHodStats — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getHodStats(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getHodStats — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getHodStats(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getWorkshopStats — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getWorkshopStats(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getWorkshopStats — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getWorkshopStats(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPassRates — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getPassRates(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPassRates — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getPassRates(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getInstructorUnits — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getInstructorUnits(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getInstructorUnits — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getInstructorUnits(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPendingAssessmentsCount — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getPendingAssessmentsCount(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPendingAssessmentsCount — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getPendingAssessmentsCount(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getInstructorTraineeCount — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getInstructorTraineeCount(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getInstructorTraineeCount — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getInstructorTraineeCount(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPendingLogbooksCount — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getPendingLogbooksCount(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPendingLogbooksCount — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getPendingLogbooksCount(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTrades — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getTrades(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTrades — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getTrades(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTradeById — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getTradeById(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getTradeById — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getTradeById(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createTrade — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.createTrade(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createTrade — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.createTrade(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateTrade — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateTrade(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateTrade — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updateTrade(
          '00000000-0000-0000-0000-000000000001',
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('deleteTrade — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.deleteTrade(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('deleteTrade — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.deleteTrade(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPartners — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.getPartners(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPartners — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getPartners(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPartnerById — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getPartnerById(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getPartnerById — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.getPartnerById(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createPartner — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () => controller.createPartner(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createPartner — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.createPartner(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updatePartner — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updatePartner(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updatePartner — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.updatePartner(
          '00000000-0000-0000-0000-000000000001',
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('deletePartner — user absent', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.deletePartner(
          '00000000-0000-0000-0000-000000000001',
          fixture({}),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('deletePartner — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockTvetService, mockIndustryFacade, mockPrisma },
      () =>
        controller.deletePartner(
          '00000000-0000-0000-0000-000000000001',
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  // ========== NULL-USER BRANCH COVERAGE ==========
  // Tests with {} as any hit req.user?.x where user is undefined (?. falsy arm)
  // Tests with an empty user hit requireActorId/requireTenantId with undefined identity (refused)
  describe('null-user branch coverage — ?. and ?? falsy arms', () => {
    it('createCompetencyUnit with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.createCompetencyUnit(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createCompetencyUnit with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.createCompetencyUnit(fixture({}), fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findAllCompetencyUnits with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findAllCompetencyUnits(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findAllCompetencyUnits with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.findAllCompetencyUnits(fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findCompetencyUnit with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findCompetencyUnit('id', fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findCompetencyUnit with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findCompetencyUnit('id', fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('updateCompetencyUnit with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.updateCompetencyUnit('id', fixture({}), fixture({})),
        DomainException,
        'Competency units are never edited or deleted in place; create a superseding unit version instead',
      );
    });
    it('updateCompetencyUnit with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.updateCompetencyUnit(
            'id',
            fixture({}),
            fixture({ user: {} }),
          ),
        DomainException,
        'Competency units are never edited or deleted in place; create a superseding unit version instead',
      );
    });
    it('deleteCompetencyUnit with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.deleteCompetencyUnit('id', fixture({})),
        DomainException,
        'Competency units are never edited or deleted in place; create a superseding unit version instead',
      );
    });
    it('deleteCompetencyUnit with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.deleteCompetencyUnit('id', fixture({ user: {} })),
        DomainException,
        'Competency units are never edited or deleted in place; create a superseding unit version instead',
      );
    });
    it('createAssessment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.createAssessment(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createAssessment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.createAssessment(fixture({}), fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findAssessments with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findAssessments(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findAssessments with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findAssessments(fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('updateAssessment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.updateAssessment('id', fixture({}), fixture({})),
        DomainException,
        'Competency assessments are never edited or deleted in place; record a new attempt component outcome instead',
      );
    });
    it('updateAssessment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.updateAssessment('id', fixture({}), fixture({ user: {} })),
        DomainException,
        'Competency assessments are never edited or deleted in place; record a new attempt component outcome instead',
      );
    });
    it('deleteAssessment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.deleteAssessment('id', fixture({})),
        DomainException,
        'Competency assessments are never edited or deleted in place; record a new attempt component outcome instead',
      );
    });
    it('deleteAssessment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.deleteAssessment('id', fixture({ user: {} })),
        DomainException,
        'Competency assessments are never edited or deleted in place; record a new attempt component outcome instead',
      );
    });
    it('createAttachment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.createAttachment(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createAttachment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.createAttachment(fixture({}), fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findAttachments with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findAttachments(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findAttachments with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findAttachments(fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findAttachment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findAttachment('id', fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findAttachment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findAttachment('id', fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('updateAttachment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.updateAttachment('id', fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('updateAttachment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.updateAttachment('id', fixture({}), fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('approveAttachment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.approveAttachment('id', APPROVE_DTO, fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('approveAttachment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.approveAttachment(
            'id',
            APPROVE_DTO,
            fixture({ user: {} }),
          ),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('startAttachment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.startAttachment('id', START_DTO, fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('startAttachment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.startAttachment('id', START_DTO, fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('completeAttachment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.completeAttachment('id', fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('completeAttachment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.completeAttachment(
            'id',
            fixture({}),
            fixture({ user: {} }),
          ),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('gradeAttachment with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.gradeAttachment('id', fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('gradeAttachment with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.gradeAttachment('id', fixture({}), fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('addLogbookEntry with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.addLogbookEntry('id', fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('addLogbookEntry with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.addLogbookEntry('id', fixture({}), fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('findLogbookEntries with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.findLogbookEntries('id', fixture({})),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });
    it('updateLogbookEntry with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.updateLogbookEntry('id', fixture({}), fixture({})),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });
    it('updateLogbookEntry with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.updateLogbookEntry(
            'id',
            fixture({}),
            fixture({ user: {} }),
          ),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });
    it('approveLogbookEntry with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.approveLogbookEntry('id', fixture({})),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });
    it('approveLogbookEntry with user but no tenant_id or sub', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.approveLogbookEntry('id', fixture({ user: {} })),
        UnauthorizedException,
        'Authenticated actor required',
      );
    });
    it('getStudentProgress with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getStudentProgress('sid', 'pid', fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getStudentProgress with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.getStudentProgress('sid', 'pid', fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getStats with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getStats(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getStats with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getStats(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPrincipalStats with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPrincipalStats(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPrincipalStats with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPrincipalStats(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getLiaisonStats with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getLiaisonStats(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getLiaisonStats with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getLiaisonStats(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getHodStats with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getHodStats(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getHodStats with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getHodStats(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getWorkshopStats with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getWorkshopStats(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getWorkshopStats with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getWorkshopStats(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPassRates with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPassRates(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPassRates with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPassRates(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getInstructorUnits with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getInstructorUnits(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getInstructorUnits with user but no tenant_id or sub', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getInstructorUnits(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPendingAssessmentsCount with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPendingAssessmentsCount(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPendingAssessmentsCount with user but no tenant_id or sub', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPendingAssessmentsCount(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getInstructorTraineeCount with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getInstructorTraineeCount(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getInstructorTraineeCount with user but no tenant_id or sub', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getInstructorTraineeCount(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPendingLogbooksCount with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPendingLogbooksCount(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPendingLogbooksCount with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPendingLogbooksCount(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTrades with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getTrades(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTrades with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getTrades(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTradeById with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getTradeById('id', fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getTradeById with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getTradeById('id', fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createTrade with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.createTrade(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createTrade with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.createTrade(fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('updateTrade with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.updateTrade('id', fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('updateTrade with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.updateTrade('id', fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('deleteTrade with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.deleteTrade('id', fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('deleteTrade with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.deleteTrade('id', fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPartners with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPartners(fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPartners with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPartners(fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPartnerById with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPartnerById('id', fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('getPartnerById with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.getPartnerById('id', fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createPartner with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.createPartner(fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('createPartner with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.createPartner(fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('updatePartner with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.updatePartner('id', fixture({}), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('updatePartner with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () =>
          controller.updatePartner('id', fixture({ user: {} }), fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('deletePartner with no user', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.deletePartner('id', fixture({})),
        ForbiddenException,
        'Tenant context required',
      );
    });
    it('deletePartner with user but no tenant_id', async () => {
      await expectRefusal(
        { mockTvetService, mockIndustryFacade, mockPrisma },
        () => controller.deletePartner('id', fixture({ user: {} })),
        ForbiddenException,
        'Tenant context required',
      );
    });
  });
});
