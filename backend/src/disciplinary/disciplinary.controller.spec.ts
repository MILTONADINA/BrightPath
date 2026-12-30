import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DisciplinaryController } from './disciplinary.controller';
import { DisciplinaryActionsController } from './disciplinary-actions.controller';
import { DisciplinaryHearingsController } from './disciplinary-hearings.controller';
import { DisciplinarySanctionsController } from './disciplinary-sanctions.controller';
import { DisciplinaryCounselingController } from './disciplinary-counseling.controller';
import { DisciplinaryService } from './disciplinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  COUNSELING_OPERATION_KEY,
  CounselingProfileGuard,
} from '../counseling/counseling-profile.guard';
import {
  COUNSELING_CAPABILITY_KEY,
  CounselingCapabilityGuard,
} from '../counseling/counseling-capability.guard';
import { DISCIPLINE_MANAGE_ROLES } from './disciplinary-access';
import { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CreateActionDto,
  CreateHearingDto,
  CreateCounselingSessionDto,
  CreateSanctionDto,
  UpdateIncidentDto,
  CompleteSanctionDto,
  RecordHearingOutcomeDto,
} from './dto/disciplinary.dto';
import { ConductCaseListController } from './conduct/conduct-case-list.controller';
import { ConductCaseListService } from './conduct/conduct-case-list.service';
import { ConductWitnessStatementController } from './conduct/conduct-witness-statement.controller';
import { ConductWitnessStatementService } from './conduct/conduct-witness-statement.service';
import { ConductKeysetQueryDto } from './dto/conduct-case-list.dto';
import { ConductAppealController } from './conduct/conduct-appeal.controller';
import { ConductAppealService } from './conduct/conduct-appeal.service';
import { ConductAppealDecisionService } from './conduct/conduct-appeal-decision.service';
import {
  ConductFileAppealDto,
  DecideAppealDto,
} from './dto/conduct-appeal.dto';
import { ConductHearingReceiptController } from './conduct/conduct-hearing-receipt.controller';
import { ConductHearingReceiptService } from './conduct/conduct-hearing-receipt.service';
import { ConductAllegationDecisionController } from './conduct/conduct-allegation-decision.controller';
import { ConductAllegationDecisionService } from './conduct/conduct-allegation-decision.service';
import { ConductPolicyVersionService } from './conduct/conduct-policy-version.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { CreateHearingReceiptDto } from './dto/conduct-hearing-receipt.dto';
import { RecordAllegationDecisionDto } from './dto/conduct-allegation-decision.dto';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { ConductIntakeController } from './conduct/conduct-intake.controller';
import { ConductIntakeService } from './conduct/conduct-intake.service';
import { ConductInvestigationController } from './conduct/conduct-investigation.controller';
import { ConductInvestigationService } from './conduct/conduct-investigation.service';
import { ConductProtectiveMeasureController } from './conduct/conduct-protective-measure.controller';
import { ConductProtectiveMeasureService } from './conduct/conduct-protective-measure.service';
import {
  ACTOR as D4_ACTOR,
  ConductShapeDb,
  conductWorld as d4ConductWorld,
  INCIDENT as D4_INCIDENT,
  SCHOOL as D4_SCHOOL,
  seedClearConflictCheck as d4SeedClearConflictCheck,
  seedConductPolicy as d4SeedConductPolicy,
  shapeUuid as d4Uuid,
  STUDENT as D4_STUDENT,
  TENANT as D4_TENANT,
} from './conduct/conduct-shape-db.spec-helper';
import { CreateConductAllegationDto } from './dto/conduct-allegation.dto';
import { AssignInvestigatorDto } from './dto/conduct-investigation.dto';
import { CreateProtectiveMeasureDto } from './dto/conduct-protective-measure.dto';

describe('DisciplinaryController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: DisciplinaryController &
    DisciplinaryActionsController &
    DisciplinaryHearingsController &
    DisciplinarySanctionsController &
    DisciplinaryCounselingController;

  const mockDisciplinaryService = {
    createIncident: jest.fn(),
    findAllIncidents: jest.fn(),
    findIncidentById: jest.fn(),
    updateIncident: jest.fn(),
    deleteIncident: jest.fn(),
    createAction: jest.fn(),
    updateAction: jest.fn(),
    completeAction: jest.fn(),
    scheduleHearing: jest.fn(),
    findHearings: jest.fn(),
    updateHearing: jest.fn(),
    recordHearingOutcome: jest.fn(),
    createSanction: jest.fn(),
    findSanctions: jest.fn(),
    updateSanction: jest.fn(),
    completeSanction: jest.fn(),
    createCounselingSession: jest.fn(),
    findCounselingSessions: jest.fn(),
    updateCounselingSession: jest.fn(),
    getStudentBehaviorSummary: jest.fn(),
    getDisciplinaryStats: jest.fn(),
  };

  const mockPrisma = {
    staff: { findFirst: jest.fn() },
  };
  const mockAudit = { log: jest.fn() };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        DisciplinaryController,
        DisciplinaryActionsController,
        DisciplinaryHearingsController,
        DisciplinarySanctionsController,
        DisciplinaryCounselingController,
      ],
      providers: [
        { provide: DisciplinaryService, useValue: mockDisciplinaryService },
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CounselingProfileGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CounselingCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<DisciplinaryController>(DisciplinaryController);
    const actions = module.get<DisciplinaryActionsController>(
      DisciplinaryActionsController,
    );
    const hearings = module.get<DisciplinaryHearingsController>(
      DisciplinaryHearingsController,
    );
    const sanctions = module.get<DisciplinarySanctionsController>(
      DisciplinarySanctionsController,
    );
    const counseling = module.get<DisciplinaryCounselingController>(
      DisciplinaryCounselingController,
    );
    controller = Object.assign(
      Object.create(null),
      base,
      actions,
      hearings,
      sanctions,
      counseling,
    ) as any;
    // Bind methods from each sub-controller to their own instance for correct `this`
    for (const ctrl of [base, actions, hearings, sanctions, counseling]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========== COUNSELING PII GATE (R77, feature 10 FR-007) ==========
  // counseling_sessions hold welfare PII. The disciplinary counseling routes
  // guard the SAME table exactly as the counseling module does: the release
  // profile guard, one declared counseling capability and the caller's own
  // counselor assignment (service). No role list authorizes them any more, so
  // neither blanket TEACHER nor COUNSELOR/SENIOR_MASTER labels grant access.
  describe('counseling routes are gated by capability, not a role list (FR-007)', () => {
    const reflector = new Reflector();
    const rolesFor = (method: (...args: never[]) => unknown) =>
      reflector.get<string[]>(ROLES_KEY, method);
    const guardsFor = (method: (...args: never[]) => unknown) =>
      (Reflect.getMetadata(GUARDS_METADATA, method) ?? []) as unknown[];

    const counselingHandlers: Array<[string, (...args: never[]) => unknown]> = [
      [
        'createCounselingSession',
        DisciplinaryCounselingController.prototype.createCounselingSession,
      ],
      [
        'findCounselingSessions',
        DisciplinaryCounselingController.prototype.findCounselingSessions,
      ],
      [
        'updateCounselingSession',
        DisciplinaryCounselingController.prototype.updateCounselingSession,
      ],
      [
        'getStudentBehaviorSummary',
        DisciplinaryCounselingController.prototype.getStudentBehaviorSummary,
      ],
    ];

    it.each(counselingHandlers)(
      '%s carries no role list and runs the profile then capability guard',
      (_name, handler) => {
        expect(rolesFor(handler)).toBeUndefined();
        expect(guardsFor(handler)).toEqual([
          CounselingProfileGuard,
          CounselingCapabilityGuard,
        ]);
      },
    );

    it.each(counselingHandlers)(
      '%s declares a counseling session capability and operation, so COUNSELOR and SENIOR_MASTER labels grant nothing',
      (_name, handler) => {
        expect(reflector.get(COUNSELING_CAPABILITY_KEY, handler)).toMatch(
          /^counseling\.session\.(read|write)$/,
        );
        expect(reflector.get(COUNSELING_OPERATION_KEY, handler)).toMatch(
          /^counseling\.(sessions|queries)$/,
        );
        expect(rolesFor(handler) ?? []).not.toContain(UserRole.COUNSELOR);
        expect(rolesFor(handler) ?? []).not.toContain(UserRole.SENIOR_MASTER);
      },
    );

    it.each(counselingHandlers)(
      '%s no longer grants blanket TEACHER access to welfare PII',
      (_name, handler) => {
        expect(rolesFor(handler) ?? []).not.toContain(UserRole.TEACHER);
        expect(guardsFor(handler)).not.toContain(RolesGuard);
      },
    );

    it('getStats uses the discipline-manager profile, not counseling access', () => {
      expect(
        rolesFor(DisciplinaryCounselingController.prototype.getStats),
      ).toEqual([...DISCIPLINE_MANAGE_ROLES]);
      expect(
        guardsFor(DisciplinaryCounselingController.prototype.getStats),
      ).toEqual([RolesGuard]);
    });
  });

  // FR-020 (feature 60): every handler forwards the server-derived actor
  // (tenant + principal from the verified token) and the validated DTO, never a
  // merged pass-through body, so the client sets neither tenant_id, assigner,
  // executor nor status.
  const ACTOR = { tenantId: 'tenant-1', actorId: 'user-1' };
  // Feature 10 FR-007: counseling handlers forward the actor with the school
  // scope CounselingCapabilityGuard set (none on these guard-less requests).
  const CALLER = { actor: ACTOR, scope: undefined };

  // ========== INCIDENTS ==========
  describe('createIncident (FR-020 retired)', () => {
    it('refuses with the registered conduct code and never reaches the service', () => {
      let caught: unknown;
      try {
        controller.createIncident();
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DomainException);
      expect((caught as DomainException).code).toBe(
        ErrorCode.CONDUCT_INTAKE_LEGACY_RETIRED,
      );
      expect(mockDisciplinaryService.createIncident).not.toHaveBeenCalled();
    });

    it('refuses even a caller with no tenant (no identity-dependent oracle)', () => {
      expect(() => controller.createIncident()).toThrow(DomainException);
    });
  });

  describe('findAllIncidents', () => {
    it('should call service with the actor and filters', () => {
      mockDisciplinaryService.findAllIncidents.mockResolvedValue([]);
      controller.findAllIncidents(mockReq(), {
        studentId: 's1',
        severity: 'high',
        incidentType: 'fighting',
        fromDate: '2024-01-01',
        toDate: '2024-12-31',
      });
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        ACTOR,
        {
          studentId: 's1',
          severity: 'high',
          incidentType: 'fighting',
          fromDate: new Date('2024-01-01'),
          toDate: new Date('2024-12-31'),
        },
      );
    });

    it('should pass undefined dates when not provided', () => {
      controller.findAllIncidents(mockReq());
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        ACTOR,
        {
          studentId: undefined,
          severity: undefined,
          incidentType: undefined,
          fromDate: undefined,
          toDate: undefined,
        },
      );
    });
  });

  describe('findIncident', () => {
    it('should call service with id and the actor', () => {
      mockDisciplinaryService.findIncidentById.mockResolvedValue({ id: 'i1' });
      controller.findIncident('i1', mockReq());
      expect(mockDisciplinaryService.findIncidentById).toHaveBeenCalledWith(
        'i1',
        ACTOR,
      );
    });
  });

  describe('updateIncident', () => {
    it('should call service with id, the actor, and data', () => {
      const data = { description: 'Updated' };
      controller.updateIncident('i1', data, mockReq());
      expect(mockDisciplinaryService.updateIncident).toHaveBeenCalledWith(
        'i1',
        ACTOR,
        data,
      );
    });

    // Regression: "Mark parent notified" (parent_notified/notification_date) must
    // flow through — the DTO whitelists them + the columns exist.
    it('forwards parent_notified + notification_date to the service', () => {
      const data = {
        parent_notified: true,
        notification_date: '2026-07-03T10:00:00.000Z',
      };
      controller.updateIncident('i1', data, mockReq());
      expect(mockDisciplinaryService.updateIncident).toHaveBeenCalledWith(
        'i1',
        ACTOR,
        data,
      );
    });

    // FR-003: a resolution (status/resolution_date/resolution_notes) mixes a
    // finding into notes and is no longer an UpdateIncidentDto field; the
    // whitelist pipe rejects it before the handler (disciplinary.dto.spec).
    it('UpdateIncidentDto carries no status or resolution fields', () => {
      const dto = new UpdateIncidentDto();
      for (const field of ['status', 'resolution_date', 'resolution_notes']) {
        expect(Object.keys(dto)).not.toContain(field);
      }
    });
  });

  describe('deleteIncident (FR-020 retired)', () => {
    it('no legacy controller exposes an incident delete handler', () => {
      expect(Reflect.get(controller, 'deleteIncident')).toBeUndefined();
    });
  });

  // ========== ACTIONS ==========
  describe('createAction', () => {
    it('should call service with the actor (server-derived assigner) and the dto', () => {
      const data = {
        incident_id: 'i1',
        action_type: 'detention',
        action_date: '2026-03-02',
      };
      controller.createAction(data, mockReq());
      expect(mockDisciplinaryService.createAction).toHaveBeenCalledWith(
        ACTOR,
        data,
      );
    });

    it('should throw ForbiddenException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createAction(new CreateActionDto(), req)).toThrow(
        ForbiddenException,
      );
      expect(mockDisciplinaryService.createAction).not.toHaveBeenCalled();
    });
  });

  describe('updateAction', () => {
    it('should call service with id, the actor, and data', () => {
      const data = { notes: 'Updated' };
      controller.updateAction('a1', data, mockReq());
      expect(mockDisciplinaryService.updateAction).toHaveBeenCalledWith(
        'a1',
        ACTOR,
        data,
      );
    });
  });

  describe('completeAction', () => {
    it('should call service with id, the actor, and notes from dto', () => {
      controller.completeAction(
        'a1',
        { notes: 'Completed successfully' },
        mockReq(),
      );
      expect(mockDisciplinaryService.completeAction).toHaveBeenCalledWith(
        'a1',
        ACTOR,
        'Completed successfully',
      );
    });
  });

  // ========== HEARINGS ==========
  describe('scheduleHearing', () => {
    it('should call service with the actor and the dto', () => {
      const data = {
        incident_id: 'i1',
        hearing_date: '2024-06-01',
        panel_members: ['Principal'],
      };
      controller.scheduleHearing(data, mockReq());
      expect(mockDisciplinaryService.scheduleHearing).toHaveBeenCalledWith(
        ACTOR,
        data,
      );
    });

    it('should throw ForbiddenException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() =>
        controller.scheduleHearing(new CreateHearingDto(), req),
      ).toThrow(ForbiddenException);
      expect(mockDisciplinaryService.scheduleHearing).not.toHaveBeenCalled();
    });
  });

  describe('findHearings', () => {
    it('should call service with the actor and filters', () => {
      controller.findHearings(mockReq(), {
        incidentId: 'i1',
        studentId: 's1',
        upcoming: true,
      });
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(ACTOR, {
        incidentId: 'i1',
        studentId: 's1',
        upcoming: true,
      });
    });

    it('should set upcoming to false when not "true"', () => {
      controller.findHearings(mockReq(), { upcoming: false });
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(ACTOR, {
        incidentId: undefined,
        studentId: undefined,
        upcoming: false,
      });
    });
  });

  describe('updateHearing', () => {
    it('should call service with id, the actor, and data', () => {
      const data = { venue: 'Room 101' };
      controller.updateHearing('h1', data, mockReq());
      expect(mockDisciplinaryService.updateHearing).toHaveBeenCalledWith(
        'h1',
        ACTOR,
        data,
      );
    });
  });

  describe('recordHearingOutcome', () => {
    it('should call service with id, the actor, and data', () => {
      const data = { decision: 'substantiated', notes: 'Severe case' };
      controller.recordHearingOutcome('h1', data, mockReq());
      expect(mockDisciplinaryService.recordHearingOutcome).toHaveBeenCalledWith(
        'h1',
        ACTOR,
        data,
      );
    });
  });

  // ========== SANCTIONS ==========
  describe('createSanction', () => {
    it('should call service with the actor, the sanction fields and the named approval', () => {
      const data = {
        incident_id: 'i1',
        student_id: 's1',
        sanction_type: 'suspension',
        start_date: '2026-03-02',
        approval_reference: 'approval-1',
        approver_user_id: 'user-2',
      };
      controller.createSanction(data, mockReq());
      expect(mockDisciplinaryService.createSanction).toHaveBeenCalledWith(
        ACTOR,
        {
          incident_id: 'i1',
          student_id: 's1',
          sanction_type: 'suspension',
          start_date: '2026-03-02',
        },
        { approvalReference: 'approval-1', approverId: 'user-2' },
      );
    });

    it('should throw ForbiddenException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() =>
        controller.createSanction(new CreateSanctionDto(), req),
      ).toThrow(ForbiddenException);
      expect(mockDisciplinaryService.createSanction).not.toHaveBeenCalled();
    });
  });

  describe('findSanctions', () => {
    it('should call service with the actor and all filters', () => {
      controller.findSanctions(mockReq(), {
        studentId: 's1',
        incidentId: 'i1',
        type: 'suspension',
        active: true,
      });
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        ACTOR,
        {
          studentId: 's1',
          incidentId: 'i1',
          type: 'suspension',
          active: true,
        },
      );
    });

    it('should set active to false when not "true"', () => {
      controller.findSanctions(mockReq(), { active: false });
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        ACTOR,
        {
          studentId: undefined,
          incidentId: undefined,
          type: undefined,
          active: false,
        },
      );
    });
  });

  describe('updateSanction', () => {
    it('should call service with id, the actor, and data', () => {
      const data = { notes: 'Extended' };
      controller.updateSanction('s1', data, mockReq());
      expect(mockDisciplinaryService.updateSanction).toHaveBeenCalledWith(
        's1',
        ACTOR,
        data,
      );
    });
  });

  describe('completeSanction', () => {
    it('should call service with id, the actor (the executor), and notes', () => {
      controller.completeSanction(
        's1',
        { notes: 'Sanction completed' },
        mockReq(),
      );
      expect(mockDisciplinaryService.completeSanction).toHaveBeenCalledWith(
        's1',
        ACTOR,
        'Sanction completed',
      );
    });
  });

  // ========== COUNSELING ==========
  describe('createCounselingSession', () => {
    const data = {
      student_id: 's1',
      reason: 'Follow-up',
      session_date: '2026-03-02',
      session_type: 'individual',
    };

    it('forwards the actor and the dto; the counselor staff row is server-resolved', async () => {
      await controller.createCounselingSession(data, mockReq());
      expect(
        mockDisciplinaryService.createCounselingSession,
      ).toHaveBeenCalledWith(CALLER, data);
      // counselor_id is never taken from the body; the service resolves it
      // from the actor (disciplinary-counseling.service.spec).
      expect(
        mockDisciplinaryService.createCounselingSession.mock.calls[0][1],
      ).not.toHaveProperty('counselor_id');
    });

    it('audits the CREATE before forwarding', async () => {
      await controller.createCounselingSession(data, mockReq());
      expect(mockAudit.log).toHaveBeenCalledTimes(1);
    });

    it('should throw ForbiddenException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createCounselingSession(data, req)).toThrow(
        ForbiddenException,
      );
      expect(
        mockDisciplinaryService.createCounselingSession,
      ).not.toHaveBeenCalled();
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('findCounselingSessions', () => {
    it('should call service with the actor and filters', () => {
      controller.findCounselingSessions(
        mockReq(),
        's1',
        'c1',
        'individual',
        '2024-01-01',
        '2024-12-31',
      );
      expect(
        mockDisciplinaryService.findCounselingSessions,
      ).toHaveBeenCalledWith(CALLER, {
        studentId: 's1',
        counselorId: 'c1',
        type: 'individual',
        fromDate: new Date('2024-01-01'),
        toDate: new Date('2024-12-31'),
      });
    });

    it('should pass undefined dates when not provided', () => {
      controller.findCounselingSessions(mockReq());
      expect(
        mockDisciplinaryService.findCounselingSessions,
      ).toHaveBeenCalledWith(CALLER, {
        studentId: undefined,
        counselorId: undefined,
        type: undefined,
        fromDate: undefined,
        toDate: undefined,
      });
    });
  });

  describe('updateCounselingSession', () => {
    it('should call service with id, the actor, and data', () => {
      const data = { notes: 'Follow-up needed' };
      controller.updateCounselingSession('cs1', data, mockReq());
      expect(
        mockDisciplinaryService.updateCounselingSession,
      ).toHaveBeenCalledWith('cs1', CALLER, data);
    });
  });

  // ========== SUMMARIES & STATS ==========
  describe('getStudentBehaviorSummary', () => {
    it('should call service with studentId and the actor', () => {
      mockDisciplinaryService.getStudentBehaviorSummary.mockResolvedValue({
        incidents: 2,
      });
      controller.getStudentBehaviorSummary('s1', mockReq());
      expect(
        mockDisciplinaryService.getStudentBehaviorSummary,
      ).toHaveBeenCalledWith('s1', CALLER);
    });
  });

  describe('getStats', () => {
    it('should call service with the actor and date range', () => {
      controller.getStats(mockReq(), '2024-01-01', '2024-12-31');
      expect(mockDisciplinaryService.getDisciplinaryStats).toHaveBeenCalledWith(
        ACTOR,
        {
          from: new Date('2024-01-01'),
          to: new Date('2024-12-31'),
        },
      );
    });

    it('should pass undefined date range when dates not provided', () => {
      controller.getStats(mockReq());
      expect(mockDisciplinaryService.getDisciplinaryStats).toHaveBeenCalledWith(
        ACTOR,
        undefined,
      );
    });

    it('rejects an incomplete date range', () => {
      expect(() => controller.getStats(mockReq(), '2024-01-01')).toThrow(
        BadRequestException,
      );
      expect(
        mockDisciplinaryService.getDisciplinaryStats,
      ).not.toHaveBeenCalled();
    });
  });

  // ========== Error propagation (sync) ==========
  describe('error propagation', () => {
    it('should propagate errors from findIncidentById', () => {
      const err = new Error('Not found');
      mockDisciplinaryService.findIncidentById.mockImplementationOnce(() => {
        throw err;
      });
      expect(() => controller.findIncident('bad-id', mockReq())).toThrow(err);
    });

    it('should propagate errors from updateSanction', () => {
      const err = new Error('Forbidden');
      mockDisciplinaryService.updateSanction.mockImplementationOnce(() => {
        throw err;
      });
      expect(() =>
        controller.updateSanction('s1', {} as any, mockReq()),
      ).toThrow(err);
    });
  });

  // ========== Branch coverage: ?? falsy paths and ternary coverage ==========
  describe('branch coverage — missing tenant_id / sub triggers ?? falsy path', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;
    const _reqEmpty = () => ({ user: {} }) as unknown as Request;

    // createIncident — FR-020 retired: refused for every caller, before any
    // identity read, so the refusal is no tenant/actor oracle.
    it('createIncident is refused (retired) whatever the identity', () => {
      expect(() => controller.createIncident()).toThrow(DomainException);
      expect(mockDisciplinaryService.createIncident).not.toHaveBeenCalled();
    });

    // findAllIncidents — missing tenant_id is refused + ternaries on fromDate/toDate
    it('findAllIncidents with missing tenant_id and no dates', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.findAllIncidents(reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.findAllIncidents).not.toHaveBeenCalled();
    });

    it('findAllIncidents with fromDate and toDate', () => {
      controller.findAllIncidents(mockReq(), {
        fromDate: '2024-01-01',
        toDate: '2024-12-31',
      });
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
      );
    });

    // findIncident — missing tenant_id is refused
    it('findIncident with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.findIncident('i1', reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.findIncidentById).not.toHaveBeenCalled();
    });

    // updateIncident — missing tenant_id is refused
    it('updateIncident with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.updateIncident('i1', {}, reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.updateIncident).not.toHaveBeenCalled();
    });

    // deleteIncident — FR-020 retired: no handler remains to call.
    it('deleteIncident has no handler', () => {
      expect(Reflect.get(controller, 'deleteIncident')).toBeUndefined();
      expect(mockDisciplinaryService.deleteIncident).not.toHaveBeenCalled();
    });

    // createAction — missing tenant_id is refused AND missing sub is refused → throws
    it('createAction with missing tenant_id should throw', () => {
      expect(() => controller.createAction({} as any, reqNoTenant())).toThrow(
        ForbiddenException,
      );
    });

    // updateAction — missing tenant_id is refused
    it('updateAction with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.updateAction('a1', {}, reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.updateAction).not.toHaveBeenCalled();
    });

    // completeAction — missing tenant_id is refused
    it('completeAction with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.completeAction('a1', { notes: 'done' }, reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.completeAction).not.toHaveBeenCalled();
    });

    // scheduleHearing — missing tenant_id is refused → throws
    it('scheduleHearing with missing tenant_id should throw', () => {
      expect(() =>
        controller.scheduleHearing({} as any, reqNoTenant()),
      ).toThrow(ForbiddenException);
    });

    // findHearings — missing tenant_id is refused + ternary on upcoming
    it('findHearings with missing tenant_id and upcoming not set', async () => {
      await expect(
        Promise.resolve().then(() => controller.findHearings(reqNoTenant())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.findHearings).not.toHaveBeenCalled();
    });

    it('findHearings with upcoming=true', () => {
      controller.findHearings(mockReq(), { upcoming: true });
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({ upcoming: true }),
      );
    });

    // updateHearing — missing tenant_id is refused
    it('updateHearing with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.updateHearing('h1', {}, reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.updateHearing).not.toHaveBeenCalled();
    });

    // recordHearingOutcome — missing tenant_id is refused
    it('recordHearingOutcome with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.recordHearingOutcome('h1', {}, reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockDisciplinaryService.recordHearingOutcome,
      ).not.toHaveBeenCalled();
    });

    // createSanction — missing tenant_id is refused AND missing sub is refused → throws
    it('createSanction with missing tenant_id should throw', () => {
      expect(() => controller.createSanction({} as any, reqNoTenant())).toThrow(
        ForbiddenException,
      );
    });

    // findSanctions — missing tenant_id is refused + ternary on active
    it('findSanctions with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() => controller.findSanctions(reqNoTenant())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.findSanctions).not.toHaveBeenCalled();
    });

    it('findSanctions with active=true', () => {
      controller.findSanctions(mockReq(), { active: true });
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({ active: true }),
      );
    });

    // updateSanction — missing tenant_id is refused
    it('updateSanction with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.updateSanction('s1', {}, reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.updateSanction).not.toHaveBeenCalled();
    });

    // completeSanction — missing tenant_id is refused
    it('completeSanction with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.completeSanction('s1', { notes: 'done' }, reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDisciplinaryService.completeSanction).not.toHaveBeenCalled();
    });

    // createCounselingSession — missing tenant_id is refused → throws before any staff lookup
    it('createCounselingSession with missing tenant_id should throw', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.createCounselingSession(
            new CreateCounselingSessionDto(),
            reqNoTenant(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockDisciplinaryService.createCounselingSession,
      ).not.toHaveBeenCalled();
    });

    // findCounselingSessions — missing tenant_id is refused + ternaries on fromDate/toDate
    it('findCounselingSessions with missing tenant_id and no dates', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.findCounselingSessions(reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockDisciplinaryService.findCounselingSessions,
      ).not.toHaveBeenCalled();
    });

    it('findCounselingSessions with dates', () => {
      controller.findCounselingSessions(
        mockReq(),
        undefined,
        undefined,
        undefined,
        '2024-01-01',
        '2024-12-31',
      );
      expect(
        mockDisciplinaryService.findCounselingSessions,
      ).toHaveBeenCalledWith(
        CALLER,
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
      );
    });

    // updateCounselingSession — missing tenant_id is refused
    it('updateCounselingSession with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.updateCounselingSession('c1', {}, reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockDisciplinaryService.updateCounselingSession,
      ).not.toHaveBeenCalled();
    });

    // getStudentBehaviorSummary — missing tenant_id is refused
    it('getStudentBehaviorSummary with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() =>
          controller.getStudentBehaviorSummary('s1', reqNoTenant()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockDisciplinaryService.getStudentBehaviorSummary,
      ).not.toHaveBeenCalled();
    });

    // getStats — missing tenant_id is refused + ternary on date range
    it('getStats with missing tenant_id', async () => {
      await expect(
        Promise.resolve().then(() => controller.getStats(reqNoTenant())),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockDisciplinaryService.getDisciplinaryStats,
      ).not.toHaveBeenCalled();
    });
  });

  // ========== BOTH-BRANCH COVERAGE ==========
  describe('both-branch coverage for ?? and ?: operators', () => {
    const _reqNoSub = () =>
      ({ user: { tenant_id: 't1' } }) as unknown as Request;

    // ── createIncident: sub present ──
    it('createIncident (retired) never forwards a reporter or tenant', () => {
      expect(() => controller.createIncident()).toThrow(DomainException);
      expect(mockDisciplinaryService.createIncident).not.toHaveBeenCalled();
    });

    // ── createAction: sub present ──
    it('createAction uses sub when present', () => {
      controller.createAction({} as any, mockReq());
      // FR-020: the assigner is the actor, never a body field.
      expect(mockDisciplinaryService.createAction).toHaveBeenCalledWith(
        ACTOR,
        {},
      );
    });

    // ── createAction: sub missing ──
    it('createAction with missing sub is refused with a 401', () => {
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      expect(() => controller.createAction({}, req)).toThrow(
        UnauthorizedException,
      );
      expect(mockDisciplinaryService.createAction).not.toHaveBeenCalled();
    });

    // ── createSanction: sub present ──
    it('createSanction uses sub when present', () => {
      controller.createSanction(
        { approval_reference: 'approval-1', approver_user_id: 'user-2' } as any,
        mockReq(),
      );
      // FR-020: the executor is the actor; the approval travels separately.
      expect(mockDisciplinaryService.createSanction).toHaveBeenCalledWith(
        ACTOR,
        {},
        { approvalReference: 'approval-1', approverId: 'user-2' },
      );
    });

    // ── createSanction: sub missing ──
    it('createSanction with missing sub is refused with a 401', () => {
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      expect(() => controller.createSanction({}, req)).toThrow(
        UnauthorizedException,
      );
      expect(mockDisciplinaryService.createSanction).not.toHaveBeenCalled();
    });

    // ── createCounselingSession: staff resolved from sub ──
    it('createCounselingSession forwards the actor for server-side staff resolution', async () => {
      const dto = new CreateCounselingSessionDto();
      await controller.createCounselingSession(dto, mockReq());
      // The service resolves the counselor staff row from the actor
      // (disciplinary-counseling.service.spec); the controller stamps nothing.
      expect(
        mockDisciplinaryService.createCounselingSession,
      ).toHaveBeenCalledWith(CALLER, dto);
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
    });

    // ── createCounselingSession: sub missing → 401 before any staff lookup ──
    it('createCounselingSession with missing sub is refused with a 401 before any staff lookup', async () => {
      mockPrisma.staff.findFirst.mockClear();
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      await expect(
        Promise.resolve().then(() =>
          controller.createCounselingSession(
            new CreateCounselingSessionDto(),
            req,
          ),
        ),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
      expect(
        mockDisciplinaryService.createCounselingSession,
      ).not.toHaveBeenCalled();
    });

    // ── findAllIncidents: fromDate/toDate ternaries ──
    it('findAllIncidents with fromDate and toDate creates Date objects', () => {
      controller.findAllIncidents(mockReq(), {
        fromDate: '2026-01-01',
        toDate: '2026-12-31',
      });
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
      );
    });

    it('findAllIncidents without dates passes undefined', () => {
      controller.findAllIncidents(mockReq());
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({
          fromDate: undefined,
          toDate: undefined,
        }),
      );
    });

    it('findAllIncidents with only fromDate', () => {
      controller.findAllIncidents(mockReq(), { fromDate: '2026-06-01' });
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: undefined,
        }),
      );
    });

    // ── findAllIncidents: optional filters present and absent ──
    it('findAllIncidents with all optional filters', () => {
      controller.findAllIncidents(mockReq(), {
        studentId: 'stu-1',
        severity: 'high',
        status: 'open',
        incidentType: 'fighting',
        fromDate: '2026-01-01',
        toDate: '2026-12-31',
      });
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({
          studentId: 'stu-1',
          severity: 'high',
          status: 'open',
          incidentType: 'fighting',
        }),
      );
    });

    // ── findHearings: upcoming === 'true' vs other ──
    it('findHearings with upcoming=true', () => {
      controller.findHearings(mockReq(), { upcoming: true });
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({ upcoming: true }),
      );
    });

    it('findHearings with upcoming=false (string)', () => {
      controller.findHearings(mockReq(), { upcoming: false });
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({ upcoming: false }),
      );
    });

    it('findHearings without upcoming param', () => {
      controller.findHearings(mockReq());
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({ upcoming: false }),
      );
    });

    it('findHearings with all optional params', () => {
      controller.findHearings(mockReq(), {
        incidentId: 'inc-1',
        studentId: 'stu-1',
        status: 'scheduled',
        upcoming: true,
      });
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(ACTOR, {
        incidentId: 'inc-1',
        studentId: 'stu-1',
        status: 'scheduled',
        upcoming: true,
      });
    });

    // ── findSanctions: active === 'true' vs other ──
    it('findSanctions with active=true', () => {
      controller.findSanctions(mockReq(), { active: true });
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({ active: true }),
      );
    });

    it('findSanctions with active=false', () => {
      controller.findSanctions(mockReq(), { active: false });
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({ active: false }),
      );
    });

    it('findSanctions without active', () => {
      controller.findSanctions(mockReq());
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        ACTOR,
        expect.objectContaining({ active: false }),
      );
    });

    it('findSanctions with all optional filters', () => {
      controller.findSanctions(mockReq(), {
        studentId: 'stu-1',
        incidentId: 'inc-1',
        type: 'suspension',
        status: 'active',
        active: true,
      });
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        ACTOR,
        {
          studentId: 'stu-1',
          incidentId: 'inc-1',
          type: 'suspension',
          status: 'active',
          active: true,
        },
      );
    });

    // ── findCounselingSessions: fromDate/toDate ternaries ──
    it('findCounselingSessions without dates passes undefined', () => {
      controller.findCounselingSessions(mockReq());
      expect(
        mockDisciplinaryService.findCounselingSessions,
      ).toHaveBeenCalledWith(
        CALLER,
        expect.objectContaining({
          fromDate: undefined,
          toDate: undefined,
        }),
      );
    });

    it('findCounselingSessions with only fromDate', () => {
      controller.findCounselingSessions(
        mockReq(),
        undefined,
        undefined,
        undefined,
        '2026-01-01',
      );
      expect(
        mockDisciplinaryService.findCounselingSessions,
      ).toHaveBeenCalledWith(
        CALLER,
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: undefined,
        }),
      );
    });

    it('findCounselingSessions with all optional filters', () => {
      controller.findCounselingSessions(
        mockReq(),
        'stu-1',
        'coun-1',
        'behavioral',
        '2026-01-01',
        '2026-12-31',
      );
      expect(
        mockDisciplinaryService.findCounselingSessions,
      ).toHaveBeenCalledWith(CALLER, {
        studentId: 'stu-1',
        counselorId: 'coun-1',
        type: 'behavioral',
        fromDate: expect.any(Date),
        toDate: expect.any(Date),
      });
    });

    // ── getStats: date range ternary — fromDate && toDate ? {...} : undefined ──
    it('getStats with both fromDate and toDate creates date range', () => {
      controller.getStats(mockReq(), '2026-01-01', '2026-12-31');
      expect(mockDisciplinaryService.getDisciplinaryStats).toHaveBeenCalledWith(
        ACTOR,
        {
          from: expect.any(Date),
          to: expect.any(Date),
        },
      );
    });

    it('getStats with only fromDate rejects the incomplete range', () => {
      expect(() => controller.getStats(mockReq(), '2026-01-01')).toThrow(
        BadRequestException,
      );
    });

    it('getStats with only toDate rejects the incomplete range', () => {
      expect(() =>
        controller.getStats(mockReq(), undefined, '2026-12-31'),
      ).toThrow(BadRequestException);
      expect(
        mockDisciplinaryService.getDisciplinaryStats,
      ).not.toHaveBeenCalled();
    });

    it('audits duplicate counseling CREATE, READ, and UPDATE routes', () => {
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      const req = mockReq({ tenant_id: 'tenant-audit-tag', sub: 'actor-tag' });
      controller.createCounselingSession({} as any, req);
      controller.findCounselingSessions(req);
      controller.updateCounselingSession(
        '11111111-1111-4111-8111-111111111111',
        {} as any,
        req,
      );
      expect(mockAudit.log).toHaveBeenCalledTimes(3);
      expect(mockAudit.log.mock.calls).toEqual([
        [
          expect.objectContaining({
            tenantId: 'tenant-audit-tag',
            userId: 'actor-tag',
            action: 'CREATE',
            resourceType: 'CounselingSession',
          }),
        ],
        [
          expect.objectContaining({
            action: 'READ',
            // Purpose-tagged welfare read (no payload echoed).
            changes: {
              scope: 'list',
              category: 'session',
              purpose: 'counseling.session.read',
            },
          }),
        ],
        [
          expect.objectContaining({
            action: 'UPDATE',
            resourceId: '11111111-1111-4111-8111-111111111111',
          }),
        ],
      ]);
    });

    it('getStats with no dates passes undefined for range', () => {
      controller.getStats(mockReq());
      expect(mockDisciplinaryService.getDisciplinaryStats).toHaveBeenCalledWith(
        ACTOR,
        undefined,
      );
    });

    // ── tenant_id present paths for all remaining endpoints ──
    it('findIncident with tenant present', () => {
      controller.findIncident('i1', mockReq());
      expect(mockDisciplinaryService.findIncidentById).toHaveBeenCalledWith(
        'i1',
        ACTOR,
      );
    });

    it('updateIncident with tenant present', () => {
      controller.updateIncident('i1', {} as any, mockReq());
      expect(mockDisciplinaryService.updateIncident).toHaveBeenCalledWith(
        'i1',
        ACTOR,
        {},
      );
    });

    it('deleteIncident is retired even with a tenant present (FR-020)', () => {
      expect(Reflect.get(controller, 'deleteIncident')).toBeUndefined();
      expect(mockDisciplinaryService.deleteIncident).not.toHaveBeenCalled();
    });

    it('updateAction with tenant present', () => {
      controller.updateAction('a1', {} as any, mockReq());
      expect(mockDisciplinaryService.updateAction).toHaveBeenCalledWith(
        'a1',
        ACTOR,
        {},
      );
    });

    it('completeAction with tenant present', () => {
      controller.completeAction('a1', { notes: 'done' } as any, mockReq());
      expect(mockDisciplinaryService.completeAction).toHaveBeenCalledWith(
        'a1',
        ACTOR,
        'done',
      );
    });

    it('updateHearing with tenant present', () => {
      controller.updateHearing('h1', {} as any, mockReq());
      expect(mockDisciplinaryService.updateHearing).toHaveBeenCalledWith(
        'h1',
        ACTOR,
        {},
      );
    });

    it('recordHearingOutcome with tenant present', () => {
      controller.recordHearingOutcome('h1', {} as any, mockReq());
      expect(mockDisciplinaryService.recordHearingOutcome).toHaveBeenCalledWith(
        'h1',
        ACTOR,
        {},
      );
    });

    it('updateSanction with tenant present', () => {
      controller.updateSanction('s1', {} as any, mockReq());
      expect(mockDisciplinaryService.updateSanction).toHaveBeenCalledWith(
        's1',
        ACTOR,
        {},
      );
    });

    it('completeSanction with tenant present', () => {
      controller.completeSanction('s1', { notes: 'served' } as any, mockReq());
      // FR-012: the executor is the actor itself, not a separate argument.
      expect(mockDisciplinaryService.completeSanction).toHaveBeenCalledWith(
        's1',
        ACTOR,
        'served',
      );
    });

    it('getStudentBehaviorSummary with tenant present', () => {
      controller.getStudentBehaviorSummary('stu-1', mockReq());
      expect(
        mockDisciplinaryService.getStudentBehaviorSummary,
      ).toHaveBeenCalledWith('stu-1', CALLER);
    });
  });

  // ========== MISSING / FALSY / EMPTY IDENTITY ==========

  /** The named refusal, and nothing read, written or audited before it. */
  const expectRefusal = async (
    call: () => unknown,
    refusal: abstract new (...args: never[]) => Error,
    message: string,
  ) => {
    let thrown: unknown;
    try {
      await call();
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(refusal);
    expect(thrown instanceof Error ? thrown.message : '').toContain(message);
    for (const [name, fn] of Object.entries(mockDisciplinaryService))
      expect([name, fn.mock.calls.length]).toEqual([name, 0]);
    for (const [name, fn] of Object.entries(mockPrisma.staff))
      expect([name, fn.mock.calls.length]).toEqual([name, 0]);
    expect(mockAudit.log).not.toHaveBeenCalled();
  };

  it('createIncident — user absent → DomainException, nothing reached', async () => {
    await expectRefusal(
      () => controller.createIncident({}, {}),
      DomainException,
      'Legacy incident intake is retired; record a cond',
    );
  });

  it('createIncident — falsy tenant/sub → DomainException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.createIncident(
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      DomainException,
      'Legacy incident intake is retired; record a cond',
    );
  });

  it('findAllIncidents — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.findAllIncidents({}, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findAllIncidents — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.findAllIncidents(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findIncident — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.findIncident('00000000-0000-0000-0000-000000000001', {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findIncident — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.findIncident('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        }),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateIncident — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateIncident(
          '00000000-0000-0000-0000-000000000001',
          {},
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateIncident — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateIncident(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createAction — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.createAction({}, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createAction — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.createAction(
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateAction — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateAction('00000000-0000-0000-0000-000000000001', {}, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateAction — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateAction(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('completeAction — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.completeAction(
          '00000000-0000-0000-0000-000000000001',
          {},
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('completeAction — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.completeAction(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('scheduleHearing — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.scheduleHearing({}, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('scheduleHearing — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.scheduleHearing(
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findHearings — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.findHearings({}, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findHearings — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.findHearings(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateHearing — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateHearing(
          '00000000-0000-0000-0000-000000000001',
          {},
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateHearing — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateHearing(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('recordHearingOutcome — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.recordHearingOutcome(
          '00000000-0000-0000-0000-000000000001',
          {},
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('recordHearingOutcome — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.recordHearingOutcome(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createSanction — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.createSanction({}, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createSanction — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.createSanction(
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findSanctions — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.findSanctions({}, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findSanctions — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.findSanctions(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateSanction — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateSanction(
          '00000000-0000-0000-0000-000000000001',
          {},
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateSanction — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateSanction(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('completeSanction — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.completeSanction(
          '00000000-0000-0000-0000-000000000001',
          {},
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('completeSanction — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.completeSanction(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createCounselingSession — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.createCounselingSession({}, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createCounselingSession — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.createCounselingSession(
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findCounselingSessions — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.findCounselingSessions(
          {},
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findCounselingSessions — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.findCounselingSessions(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateCounselingSession — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateCounselingSession(
          '00000000-0000-0000-0000-000000000001',
          {},
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateCounselingSession — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateCounselingSession(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStudentBehaviorSummary — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.getStudentBehaviorSummary(
          '00000000-0000-0000-0000-000000000001',
          {},
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStudentBehaviorSummary — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.getStudentBehaviorSummary(
          '00000000-0000-0000-0000-000000000001',
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStats — user absent → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.getStats({}, undefined, undefined),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStats — falsy tenant/sub → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.getStats(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
          undefined,
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  // ========== EMPTY USER OBJECT ==========

  it('createIncident — empty user object → DomainException, nothing reached', async () => {
    await expectRefusal(
      () => controller.createIncident({}, { user: {} }),
      DomainException,
      'Legacy incident intake is retired; record a cond',
    );
  });

  it('findAllIncidents — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.findAllIncidents({ user: {} }, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findIncident — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.findIncident('00000000-0000-0000-0000-000000000001', {
          user: {},
        }),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateIncident — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateIncident(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: {} },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createAction — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.createAction({}, { user: {} }),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateAction — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateAction(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: {} },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('completeAction — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.completeAction(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: {} },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('scheduleHearing — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.scheduleHearing({}, { user: {} }),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findHearings — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.findHearings({ user: {} }, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateHearing — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateHearing(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: {} },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('recordHearingOutcome — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.recordHearingOutcome(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: {} },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createSanction — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.createSanction({}, { user: {} }),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findSanctions — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.findSanctions({ user: {} }, {}),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateSanction — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateSanction(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: {} },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('completeSanction — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.completeSanction(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: {} },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('createCounselingSession — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.createCounselingSession({}, { user: {} }),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('findCounselingSessions — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.findCounselingSessions(
          { user: {} },
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('updateCounselingSession — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.updateCounselingSession(
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: {} },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStudentBehaviorSummary — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () =>
        controller.getStudentBehaviorSummary(
          '00000000-0000-0000-0000-000000000001',
          { user: {} },
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  it('getStats — empty user object → ForbiddenException, nothing reached', async () => {
    await expectRefusal(
      () => controller.getStats({ user: {} }, undefined, undefined),
      ForbiddenException,
      'Tenant context required',
    );
  });
});

/**
 * Feature 60 PRODUCT-D4: joined journeys. Each body runs through the global
 * BrightPathValidationPipe, the real conduct controller and the real service,
 * against the in-memory ConductShapeDb (conduct-shape-db.spec-helper.ts).
 */
const d4Pipe = new BrightPathValidationPipe();
const d4Body = <T>(metatype: new () => T, raw: object): Promise<T> =>
  d4Pipe.transform(raw, { type: 'body', metatype }) as Promise<T>;
const d4Req = (sub: string = D4_ACTOR, tenant = D4_TENANT) =>
  ({ user: { tenant_id: tenant, sub } }) as never;
const d4AllowAllBudget = { check: async () => ({ allowed: true }) };

const d4IntakeRaw = (n: number, over: Record<string, unknown> = {}) => ({
  intent_id: d4Uuid(n),
  student_id: D4_STUDENT,
  incident_type: 'fighting',
  severity: 'major',
  narrative: 'Learner pushed a peer during the break.',
  occurred_at: '2026-11-09T13:15:00+02:00',
  reported_at: '2026-11-09T15:00:00Z',
  school_time_zone: 'Africa/Nairobi',
  vocabulary_version: 'vocab-2026.1',
  policy_version: 'conduct-policy-7',
  reporter_contact_permitted: true,
  immediate_danger: false,
  ...over,
});

function d4IntakeController(db: ConductShapeDb) {
  const client = db.client();
  return new ConductIntakeController(
    new ConductIntakeService(client),
    client,
    d4AllowAllBudget as never,
  );
}

describe('BP-BLUEPRINT-0734-001', () => {
  it('BP-BLUEPRINT-0734-AC-001: Intake leaves the learner status at allegation', async () => {
    const db = d4ConductWorld();
    const controller = d4IntakeController(db);
    const before = db.rows('behavior_incidents').length;

    const dto = await d4Body(CreateConductAllegationDto, d4IntakeRaw(1));
    const result = await controller.recordAllegation(dto, d4Req(), {} as never);

    // Then the learner-facing status is "allegation".
    expect(result.learner_status).toBe('allegation');
    expect(result.replayed).toBe(false);
    const [stored] = db.rows('conduct_allegations');
    expect(stored.learner_status).toBe('allegation');
    const incident = db.rows('behavior_incidents')[before];
    expect(incident.status).toBe('allegation');
    // And no guilt, sanction or broad disclosure is implied by intake.
    expect(db.rows('disciplinary_sanctions')).toHaveLength(0);
    expect(db.rows('conduct_allegation_decisions')).toHaveLength(0);
    for (const forbidden of ['finding', 'sanction', 'guilt', 'decision']) {
      expect(stored).not.toHaveProperty(forbidden);
      expect(incident).not.toHaveProperty(forbidden);
    }
    expect(Object.keys(result).sort()).toEqual([
      'allegation_id',
      'learner_status',
      'manual_response_required',
      'replayed',
      'triage_status',
    ]);
    expect(JSON.stringify(result)).not.toContain('pushed a peer');
    // A client cannot smuggle a finding or status in through the body.
    await expect(
      d4Body(CreateConductAllegationDto, {
        ...d4IntakeRaw(2),
        learner_status: 'responsible',
      }),
    ).rejects.toThrow();
  });
});

describe('BP-BLUEPRINT-0742-001', () => {
  it('BP-BLUEPRINT-0742-AC-001: Replayed reports yield one intake and triage precedes investigation', async () => {
    const db = d4ConductWorld();
    d4SeedConductPolicy(db);
    const investigator = d4Uuid(70);
    db.seed('profiles', {
      id: investigator,
      tenant_id: D4_TENANT,
      organization_id: D4_SCHOOL,
      status: 'active',
    });
    const investigations = new ConductInvestigationController(
      new ConductInvestigationService(db.client()),
    );
    const assignBody = () =>
      d4Body(AssignInvestigatorDto, {
        intent_id: d4Uuid(71),
        investigator_user_id: investigator,
      });

    // The investigator is rushed onto the case before any triage exists.
    await expect(
      investigations.assign(D4_INCIDENT, await assignBody(), d4Req()),
    ).rejects.toMatchObject({
      code: 'CONDUCT.INVESTIGATION.TRIAGE_REQUIRED',
    });

    // The report is submitted with an intent identity and replayed.
    const intake = d4IntakeController(db);
    const raw = d4IntakeRaw(5, { immediate_danger: true });
    const first = await intake.recordAllegation(
      await d4Body(CreateConductAllegationDto, raw),
      d4Req(),
      {} as never,
    );
    const replay = await intake.recordAllegation(
      await d4Body(CreateConductAllegationDto, raw),
      d4Req(),
      {} as never,
    );
    // Then one intake and minimum safety triage exist.
    expect(replay).toEqual({ ...first, replayed: true });
    expect(db.rows('conduct_allegations')).toHaveLength(1);
    expect(first.triage_status).toBe('emergency_escalation');
    // Manual/emergency escalation is available and the status stays allegation.
    expect(first.manual_response_required).toBe(true);
    expect(first.learner_status).toBe('allegation');
    // A different body under the same intent is a conflict, not a second intake.
    await expect(
      intake.recordAllegation(
        await d4Body(CreateConductAllegationDto, {
          ...raw,
          narrative: 'Different narrative',
        }),
        d4Req(),
        {} as never,
      ),
    ).rejects.toThrow('intent_id was already used');
    expect(db.rows('conduct_allegations')).toHaveLength(1);

    // Triage now exists but the investigator's conflict is undeclared.
    const allegation = db.rows('conduct_allegations')[0];
    allegation.behavior_incident_id = D4_INCIDENT;
    await expect(
      investigations.assign(D4_INCIDENT, await assignBody(), d4Req()),
    ).rejects.toMatchObject({
      response: { code: 'CONFLICT_UNDECLARED' },
    });
    expect(db.rows('conduct_investigations')).toHaveLength(0);

    // A current conflict-checked assignment bound to the policy version.
    const policy = db.rows('conduct_policy_versions')[0];
    d4SeedClearConflictCheck(db, investigator, 'investigator');
    const assigned = await investigations.assign(
      D4_INCIDENT,
      await assignBody(),
      d4Req(),
    );
    expect(assigned.replayed).toBe(false);
    const [row] = db.rows('conduct_investigations');
    expect(row).toMatchObject({
      investigator_user_id: investigator,
      policy_version_id: policy.id,
      organization_id: D4_SCHOOL,
    });
    // The allegation status is untouched by the emergency path.
    expect(db.rows('conduct_allegations')[0].learner_status).toBe('allegation');
  });
});

const d4Hours = (base: number, h: number) =>
  new Date(base + h * 3600_000).toISOString();

describe('BP-BLUEPRINT-0735-001', () => {
  afterEach(() => jest.useRealTimers());

  it('BP-BLUEPRINT-0735-AC-001: An emergency measure expires or escalates and is never a sanction', async () => {
    const t0 = Date.parse('2026-11-10T08:00:00Z');
    jest.useFakeTimers({ now: t0, doNotFake: ['nextTick', 'setImmediate'] });
    const db = d4ConductWorld();
    db.seed('conduct_safety_assignments', {
      tenant_id: D4_TENANT,
      user_id: D4_ACTOR,
      organization_id: D4_SCHOOL,
      capability: 'conduct_safety_authority',
      revoked_at: null,
    });
    const controller = new ConductProtectiveMeasureController(
      new ConductProtectiveMeasureService(db.client()),
    );
    const raw = {
      intent_id: d4Uuid(80),
      action: 'supervised_contact',
      reason_code: 'safety_interim',
      review_by: d4Hours(t0, 24),
      expires_at: d4Hours(t0, 48),
    };

    // A measure without an expiry is refused at the boundary.
    const { expires_at: _omit, ...noExpiry } = raw;
    await expect(
      d4Body(CreateProtectiveMeasureDto, noExpiry),
    ).rejects.toThrow();
    // A punitive action cannot be recorded as a protective measure.
    await expect(
      d4Body(CreateProtectiveMeasureDto, { ...raw, action: 'suspension' }),
    ).rejects.toThrow();

    const created = await controller.record(
      D4_INCIDENT,
      await d4Body(CreateProtectiveMeasureDto, raw),
      d4Req(),
    );
    // Then it has an expiry and a review-by time.
    expect(created).toMatchObject({
      status: 'active',
      safety_authority_id: D4_ACTOR,
      review_by: raw.review_by,
      expires_at: raw.expires_at,
    });
    expect(await controller.escalations(d4Req())).toEqual([]);

    // Overdue for review: it escalates for independent review.
    jest.setSystemTime(t0 + 30 * 3600_000);
    const overdue = await controller.escalations(d4Req());
    expect(overdue.map((m) => [m.id, m.status])).toEqual([
      [created.id, 'review_overdue'],
    ]);
    // Past the expiry it still escalates, now as expired.
    jest.setSystemTime(t0 + 50 * 3600_000);
    const expired = await controller.escalations(d4Req());
    expect(expired.map((m) => [m.id, m.status])).toEqual([
      [created.id, 'expired'],
    ]);
    // And it cannot appear as a finding or sanction.
    expect(db.rows('conduct_protective_measures')).toHaveLength(1);
    expect(db.rows('disciplinary_sanctions')).toHaveLength(0);
    expect(db.rows('conduct_allegation_decisions')).toHaveLength(0);
    expect(db.rows('disciplinary_actions')).toHaveLength(0);
  });
});

// ---- US-60.4 hearing journeys: receipts, per-allegation decisions, finalize.
const D4_HEARING = d4Uuid(90);
const D4_ALLEGATION = d4Uuid(91);
const D4_HEARING_DAY = '2026-11-12';

function d4HearingWorld() {
  const db = d4ConductWorld();
  d4SeedConductPolicy(db);
  db.seed('disciplinary_hearings', {
    id: D4_HEARING,
    tenant_id: D4_TENANT,
    incident_id: D4_INCIDENT,
    hearing_date: new Date(`${D4_HEARING_DAY}T00:00:00Z`),
    is_final: false,
    decision: null,
  });
  db.seed('conduct_allegations', {
    id: D4_ALLEGATION,
    tenant_id: D4_TENANT,
    organization_id: D4_SCHOOL,
    behavior_incident_id: D4_INCIDENT,
    student_id: D4_STUDENT,
    learner_status: 'allegation',
    triage_status: 'screened',
  });
  const client = db.client();
  const receipts = new ConductHearingReceiptController(
    new ConductHearingReceiptService(client),
  );
  const decisions = new ConductAllegationDecisionController(
    new ConductAllegationDecisionService(
      client,
      new ConductPolicyVersionService(client),
    ),
  );
  const hearings = new DisciplinaryHearingsController(
    new DisciplinaryService(
      {} as never,
      new DisciplinaryHearingsService(client),
      {} as never,
      {} as never,
    ),
  );
  let n = 100;
  const receipt = async (raw: Record<string, unknown>) =>
    receipts.recordReceipt(
      D4_HEARING,
      await d4Body(CreateHearingReceiptDto, { intent_id: d4Uuid(n++), ...raw }),
      d4Req(),
    );
  const decide = async (raw: Record<string, unknown>) =>
    decisions.recordAllegationDecision(
      D4_HEARING,
      await d4Body(RecordAllegationDecisionDto, {
        intent_id: d4Uuid(n++),
        allegation_id: D4_ALLEGATION,
        ...raw,
      }),
      d4Req(),
    );
  const finalize = async (raw: Record<string, unknown> = {}) =>
    hearings.recordHearingOutcome(
      D4_HEARING,
      await d4Body(RecordHearingOutcomeDto, {
        decision: 'substantiated',
        notes: 'Reasoned per-allegation findings recorded',
        ...raw,
      }),
      d4Req(),
    );
  const hearingRow = () => db.rows('disciplinary_hearings')[0];
  return { db, receipt, decide, finalize, hearingRow };
}

const d4Notice = {
  receipt_kind: 'notice_delivered',
  accessible: true,
  delivered_on: '2026-11-10',
};
const d4Present = (party_role: string) => ({
  receipt_kind: 'participant_present',
  party_role,
});
const d4Gate = (code: string) => ({ response: { code } });

describe('BP-BLUEPRINT-0739-001', () => {
  it('BP-BLUEPRINT-0739-AC-001: A hearing cannot be finalized by inferring waiver', async () => {
    const w = d4HearingWorld();

    // Conflicted panel: the decision maker declared a conflict on this case.
    w.db.seed('conduct_conflict_checks', {
      tenant_id: D4_TENANT,
      organization_id: D4_SCHOOL,
      behavior_incident_id: D4_INCIDENT,
      person_user_id: D4_ACTOR,
      role: 'decision_maker',
      conflict_declared: true,
      checked_at: new Date('2026-11-01T00:00:00Z'),
    });
    await w.receipt(d4Notice);
    await w.receipt(d4Present('advocate'));
    // Absent learner with nothing recorded: absence is not a waiver.
    await expect(w.finalize()).rejects.toMatchObject(d4Gate('NOTICE_MISSING'));
    // Missing accommodation.
    await w.receipt({ receipt_kind: 'accommodation_required' });
    await w.receipt({
      receipt_kind: 'absence_recorded',
      party_role: 'learner',
    });
    await expect(w.finalize()).rejects.toMatchObject(
      d4Gate('ACCOMMODATION_MISSING'),
    );
    await w.receipt({ receipt_kind: 'accommodation_provided' });
    // Receipts now bind, but no reasoned finding exists and the conflicted
    // decision maker cannot make one.
    await expect(
      w.decide({
        decision: 'substantiated',
        reasons: 'Two witnesses agree',
        proof_standard_met: true,
      }),
    ).rejects.toMatchObject(d4Gate('CONFLICT_DECLARED'));
    await expect(w.finalize()).rejects.toThrow();
    expect(w.hearingRow().is_final).toBe(false);

    // An impartial current decision maker applies the proof standard per
    // allegation with reasons and dissent.
    d4SeedClearConflictCheck(w.db, D4_ACTOR, 'decision_maker').checked_at =
      new Date('2026-11-11T00:00:00Z');
    await w.decide({
      decision: 'substantiated',
      reasons: 'Two witnesses agree',
      proof_standard_met: true,
      dissent: 'One member found the video inconclusive',
    });
    const [decision] = w.db.rows('conduct_hearing_allegation_decisions');
    expect(decision).toMatchObject({
      hearing_id: D4_HEARING,
      allegation_id: D4_ALLEGATION,
      reasons: 'Two witnesses agree',
      dissent: 'One member found the video inconclusive',
      decided_by: D4_ACTOR,
      policy_version_id: w.db.rows('conduct_policy_versions')[0].id,
    });
    const finalized = await w.finalize();
    expect(finalized).toMatchObject({ is_final: true });
    // Notice, accommodation and participation receipts are bound to the hearing.
    expect(
      w.db
        .rows('conduct_hearing_receipts')
        .map((r) => [r.hearing_id, r.receipt_kind, r.party_role ?? null]),
    ).toEqual([
      [D4_HEARING, 'notice_delivered', null],
      [D4_HEARING, 'participant_present', 'advocate'],
      [D4_HEARING, 'accommodation_required', null],
      [D4_HEARING, 'absence_recorded', 'learner'],
      [D4_HEARING, 'accommodation_provided', null],
    ]);
  });
});

describe('BP-BLUEPRINT-0743-001', () => {
  it('BP-BLUEPRINT-0743-AC-001: A finding is refused without notice or an advocate', async () => {
    // Accessible notice has not been given (inaccessible, then late).
    const noNotice = d4HearingWorld();
    await noNotice.receipt({ ...d4Notice, accessible: false });
    await noNotice.receipt(d4Present('learner'));
    await noNotice.receipt(d4Present('advocate'));
    await expect(noNotice.finalize()).rejects.toMatchObject(
      d4Gate('NOTICE_MISSING'),
    );
    await noNotice.receipt({ ...d4Notice, delivered_on: '2026-11-13' });
    await expect(noNotice.finalize()).rejects.toMatchObject(
      d4Gate('NOTICE_MISSING'),
    );
    expect(noNotice.hearingRow().is_final).toBe(false);

    // The authorized advocate is unavailable.
    const noAdvocate = d4HearingWorld();
    await noAdvocate.receipt(d4Notice);
    await noAdvocate.receipt(d4Present('learner'));
    await noAdvocate.receipt({
      receipt_kind: 'absence_recorded',
      party_role: 'advocate',
    });
    await expect(noAdvocate.finalize()).rejects.toMatchObject(
      d4Gate('ADVOCATE_UNAVAILABLE'),
    );
    expect(noAdvocate.hearingRow()).toMatchObject({
      is_final: false,
      decision: null,
    });

    // Once the fair-process condition is evidenced, finalization proceeds.
    await noAdvocate.receipt(d4Present('advocate'));
    d4SeedClearConflictCheck(noAdvocate.db, D4_ACTOR, 'decision_maker');
    await noAdvocate.decide({
      decision: 'substantiated',
      reasons: 'Admitted at hearing',
      proof_standard_met: true,
    });
    await expect(noAdvocate.finalize()).resolves.toMatchObject({
      is_final: true,
    });
  });
});

describe('BP-BLUEPRINT-0743-FINDING-001', () => {
  it('BP-BLUEPRINT-0743-FINDING-AC-001: A fully evidenced fair process yields a reasoned decision', async () => {
    const evidenced = d4HearingWorld();
    await evidenced.receipt(d4Notice);
    await evidenced.receipt(d4Present('learner'));
    await evidenced.receipt(d4Present('advocate'));
    d4SeedClearConflictCheck(evidenced.db, D4_ACTOR, 'decision_maker');
    await evidenced.decide({
      decision: 'substantiated',
      reasons: 'Video and two witnesses agree on the shove',
      proof_standard_met: true,
    });
    const decided = await evidenced.finalize();
    // The evidenced fixture gets a reasoned decision.
    expect(decided).toMatchObject({
      is_final: true,
      decision: 'substantiated',
    });
    expect(evidenced.db.rows('conduct_hearing_allegation_decisions')).toEqual([
      expect.objectContaining({
        decision: 'substantiated',
        reasons: 'Video and two witnesses agree on the shove',
        proof_standard_met: true,
      }),
    ]);

    // Conflicted decision maker: no guilt can be recorded.
    const conflicted = d4HearingWorld();
    await conflicted.receipt(d4Notice);
    await conflicted.receipt(d4Present('learner'));
    await conflicted.receipt(d4Present('advocate'));
    await expect(
      conflicted.decide({
        decision: 'substantiated',
        reasons: 'x',
        proof_standard_met: true,
      }),
    ).rejects.toMatchObject(d4Gate('CONFLICT_UNDECLARED'));
    // Unsupported allegation: substantiated without the proof standard met.
    d4SeedClearConflictCheck(conflicted.db, D4_ACTOR, 'decision_maker');
    await expect(
      conflicted.decide({
        decision: 'substantiated',
        reasons: 'Only rumour',
        proof_standard_met: false,
      }),
    ).rejects.toMatchObject(d4Gate('PROOF_NOT_MET'));
    expect(conflicted.db.rows('conduct_hearing_allegation_decisions')).toEqual(
      [],
    );
    await expect(conflicted.finalize()).rejects.toThrow();
    expect(conflicted.hearingRow().is_final).toBe(false);

    // Missing notice or advocate: no guilt either.
    const unfair = d4HearingWorld();
    await expect(unfair.finalize()).rejects.toMatchObject(
      d4Gate('NOTICE_MISSING'),
    );

    // An allegation is dismissed: a reasoned record, no guilt, no sanction.
    d4SeedClearConflictCheck(conflicted.db, D4_ACTOR, 'decision_maker');
    await conflicted.decide({
      decision: 'dismissed',
      reasons: 'Account not corroborated',
      proof_standard_met: false,
    });
    await conflicted.finalize({ decision: 'dismissed' });
    expect(conflicted.db.rows('conduct_hearing_allegation_decisions')).toEqual([
      expect.objectContaining({
        decision: 'dismissed',
        reasons: 'Account not corroborated',
      }),
    ]);
    expect(conflicted.db.rows('disciplinary_sanctions')).toHaveLength(0);
    // Audit history is retained and the allegation record is untouched.
    expect(
      conflicted.db
        .rows('audit_logs')
        .map((a) => a.action)
        .filter((a) => a === 'conduct.allegation.decided'),
    ).toHaveLength(1);
    expect(conflicted.db.rows('conduct_allegations')[0].learner_status).toBe(
      'allegation',
    );
  });
});

// ---- US-60.5 outcome approval and execution through the sanctions routes.
/**
 * ConductShapeDb models neither relation filters/selects nor `findUnique` and
 * `count`. This patch resolves the to-one relations the discipline services
 * filter and select through (`students`, `behavior_incidents`,
 * `disciplinary_hearings`) from the rows' foreign keys, so a cross-school
 * predicate really filters and a nested `select` really projects.
 */
type D4Row = Record<string, unknown>;
const D4_RELATIONS: Record<string, string[]> = {
  students: ['student_id'],
  behavior_incidents: ['incident_id', 'behavior_incident_id'],
  disciplinary_hearings: ['hearing_id'],
};

function d4Related(db: ConductShapeDb, row: D4Row, relation: string) {
  const fk = D4_RELATIONS[relation].find((f) => row[f] !== undefined);
  return fk ? db.rows(relation).find((r) => r.id === row[fk]) : undefined;
}

function d4CondHolds(db: ConductShapeDb, row: D4Row, where: object): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND')
      return (cond as object[]).every((w) => d4CondHolds(db, row, w));
    if (key === 'OR')
      return (cond as object[]).some((w) => d4CondHolds(db, row, w));
    if (key in D4_RELATIONS && cond && typeof cond === 'object') {
      if (!D4_RELATIONS[key].some((f) => row[f] !== undefined)) return true;
      const target = d4Related(db, row, key);
      return target !== undefined && d4CondHolds(db, target, cond);
    }
    const value = row[key];
    if (cond === null) return value === null || value === undefined;
    if (cond instanceof Date || typeof cond !== 'object') {
      const v = value instanceof Date ? value.getTime() : value;
      return v === (cond instanceof Date ? cond.getTime() : cond);
    }
    const c = cond as Record<string, unknown>;
    if ('in' in c) return (c.in as unknown[]).includes(value);
    if ('not' in c && typeof c.not !== 'object') return value !== c.not;
    return true; // range and relation-list filters: left to ConductShapeDb
  });
}

function d4WithRelations(db: ConductShapeDb): ConductShapeDb {
  type Delegate = Record<string, (a?: never) => Promise<unknown>>;
  const self = db as unknown as { delegate: (table: string) => Delegate };
  const base = self.delegate.bind(db);
  self.delegate = (table: string) => {
    const d = base(table);
    const attach = (row: D4Row) => {
      const out = { ...row };
      for (const rel of Object.keys(D4_RELATIONS)) {
        const target = d4Related(db, row, rel);
        if (target) out[rel] = { ...target };
      }
      return out;
    };
    const findMany = async (a: { where?: object } = {}) =>
      ((await d.findMany(a as never)) as D4Row[])
        .filter((r) => d4CondHolds(db, r, a.where ?? {}))
        .map(attach);
    const findFirst = async (a: { where?: object } = {}) =>
      (await findMany(a))[0] ?? null;
    return {
      ...d,
      findMany,
      findFirst,
      findUnique: findFirst,
      count: async (a: { where?: object } = {}) => (await findMany(a)).length,
      updateMany: async (a: { where?: object; data: D4Row }) => {
        const ids = (await findMany({ where: a.where })).map((r) => r.id);
        return d.updateMany({
          where: { id: { in: ids } },
          data: a.data,
        } as never);
      },
    } as Delegate;
  };
  return db;
}

const D4_APPROVER = d4Uuid(200);
const D4_DECIDER = d4Uuid(201);

function d4ExecutionWorld() {
  const w = d4HearingWorld();
  d4WithRelations(w.db);
  w.db.seed('tenants', { id: D4_TENANT, timezone: 'Africa/Nairobi' });
  Object.assign(w.hearingRow(), { is_final: true, decision: 'substantiated' });
  w.db.seed('conduct_hearing_allegation_decisions', {
    tenant_id: D4_TENANT,
    hearing_id: D4_HEARING,
    allegation_id: D4_ALLEGATION,
    decision: 'substantiated',
    reasons: 'Two witnesses agree',
    decided_by: D4_DECIDER,
  });
  w.db.seed('profiles', {
    id: D4_APPROVER,
    tenant_id: D4_TENANT,
    organization_id: D4_SCHOOL,
    status: 'active',
  });
  d4SeedClearConflictCheck(w.db, D4_ACTOR, 'executor');
  const sanctions = new DisciplinarySanctionsController(
    new DisciplinaryService(
      {} as never,
      new DisciplinaryHearingsService(w.db.client()),
      {} as never,
      {} as never,
    ),
  );
  const approve = async (raw: Record<string, unknown> = {}) =>
    sanctions.createSanction(
      await d4Body(CreateSanctionDto, {
        incident_id: D4_INCIDENT,
        student_id: D4_STUDENT,
        hearing_id: D4_HEARING,
        sanction_type: 'warning',
        start_date: '2026-11-20',
        duration_days: 1,
        conditions: 'Written apology',
        approval_reference: 'approval-7',
        approver_user_id: D4_APPROVER,
        ...raw,
      }),
      d4Req(),
    );
  const execute = async (id: string, sub: string = D4_ACTOR) =>
    sanctions.completeSanction(
      id,
      await d4Body(CompleteSanctionDto, { notes: 'Executed' }),
      d4Req(sub),
    );
  const sanctionRows = () => w.db.rows('disciplinary_sanctions');
  return { ...w, approve, execute, sanctionRows };
}

describe('BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001', () => {
  it('BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001: Execution applies only the approved outcome of a current valid finding', async () => {
    // Valid case: fair-process finding and a separate, cleared executor.
    const valid = d4ExecutionWorld();
    const approved = (await valid.approve()) as { id: string };
    // No sanction policy is invented: an unlisted type is refused.
    await expect(
      valid.approve({ sanction_type: 'suspension' }),
    ).rejects.toMatchObject(d4Gate('OUTCOME_NOT_PERMITTED'));
    const done = await valid.execute(approved.id);
    expect(done).toMatchObject({
      id: approved.id,
      status: 'completed',
      sanction_type: 'warning',
      conditions: 'Written apology',
      approval_reference: 'approval-7',
      approved_by: D4_APPROVER,
      imposed_by: D4_ACTOR,
    });
    expect(valid.sanctionRows()).toHaveLength(1);

    // Missing permission: the executor holds no conflict-cleared assignment.
    const noPermission = d4ExecutionWorld();
    const p = (await noPermission.approve()) as { id: string };
    noPermission.db.tables.conduct_conflict_checks = [];
    await expect(noPermission.execute(p.id)).rejects.toMatchObject(
      d4Gate('CONFLICT_UNDECLARED'),
    );
    expect(noPermission.sanctionRows()[0].status).not.toBe('completed');

    // Active stay: an appeal on the finding is undecided.
    const stayed = d4ExecutionWorld();
    const s = (await stayed.approve()) as { id: string };
    stayed.db.seed('conduct_appeals', {
      tenant_id: D4_TENANT,
      hearing_id: D4_HEARING,
    });
    await expect(stayed.execute(s.id)).rejects.toMatchObject(
      d4Gate('STAY_ACTIVE'),
    );
    expect(stayed.sanctionRows()[0].status).not.toBe('completed');

    // Overturned finding.
    const overturned = d4ExecutionWorld();
    const o = (await overturned.approve()) as { id: string };
    const appeal = overturned.db.seed('conduct_appeals', {
      tenant_id: D4_TENANT,
      hearing_id: D4_HEARING,
    });
    overturned.db.seed('conduct_appeal_decisions', {
      tenant_id: D4_TENANT,
      appeal_id: appeal.id,
      outcome: 'overturned',
    });
    await expect(overturned.execute(o.id)).rejects.toMatchObject(
      d4Gate('FINDING_OVERTURNED'),
    );
    expect(overturned.sanctionRows()[0].status).not.toBe('completed');

    // Protected-rights conflict: an unanswered safeguarding escalation.
    const rights = d4ExecutionWorld();
    const r = (await rights.approve()) as { id: string };
    rights.db.seed('conduct_allegations', {
      tenant_id: D4_TENANT,
      organization_id: D4_SCHOOL,
      behavior_incident_id: D4_INCIDENT,
      triage_status: 'emergency_escalation',
      learner_status: 'allegation',
    });
    await expect(rights.execute(r.id)).rejects.toMatchObject(
      d4Gate('RIGHTS_CONFLICT'),
    );
    expect(rights.sanctionRows()[0].status).not.toBe('completed');

    // Every denied case left no completion audit; history is retained.
    for (const world of [noPermission, stayed, overturned, rights]) {
      expect(
        world.db
          .rows('audit_logs')
          .filter((a) => a.action === 'discipline.sanction.completed'),
      ).toHaveLength(0);
      expect(
        world.db.rows('conduct_hearing_allegation_decisions'),
      ).toHaveLength(1);
    }
  });
});

// ---- US-60.6 appeal and correction through the appeal routes.
const D4_REVIEWER = d4Uuid(210);

describe('BP-BLUEPRINT-0743-APPEAL-001', () => {
  it('BP-BLUEPRINT-0743-APPEAL-AC-001: An overturned finding corrects projections without changing protected history', async () => {
    const w = d4ExecutionWorld();
    Object.assign(w.hearingRow(), {
      finalized_at: new Date(Date.now() - 2 * 86_400_000),
      updated_at: new Date(),
      presided_by: d4Uuid(211),
    });
    const sanction = (await w.approve()) as { id: string };
    w.db.seed('organizations', { id: D4_SCHOOL, tenant_id: D4_TENANT });
    w.db.seed('user_roles', {
      user_id: D4_REVIEWER,
      tenant_id: D4_TENANT,
      role: 'principal',
      organization_id: D4_SCHOOL,
    });
    const client = w.db.client();
    const appeals = new ConductAppealController(
      new ConductAppealService(client, new ConductPolicyVersionService(client)),
      new ConductAppealDecisionService(client),
      new ConductPolicyVersionService(client),
    );
    const file = async (n: number, raw: Record<string, unknown>) =>
      appeals.fileAppeal(
        D4_HEARING,
        await d4Body(ConductFileAppealDto, { intent_id: d4Uuid(n), ...raw }),
        d4Req(),
      );
    const decide = async (n: number, appealId: string) =>
      appeals.decideAppeal(
        appealId,
        await d4Body(DecideAppealDto, {
          intent_id: d4Uuid(n),
          outcome: 'overturned',
          reasons: 'New video evidence contradicts the account',
        }),
        d4Req(D4_REVIEWER),
      );

    // The channel is unavailable: refused without an approved exception...
    await expect(file(220, { channel_available: false })).rejects.toMatchObject(
      d4Gate('CHANNEL_UNAVAILABLE'),
    );
    expect(w.db.rows('conduct_appeals')).toHaveLength(0);
    // ...and the approved outage exception applies.
    const filed = (await file(221, {
      channel_available: false,
      channel_exception_id: 'outage-exception-3',
    })) as { id: string };
    expect(w.db.rows('conduct_appeals')).toHaveLength(1);

    // A stale reviewer (no longer a current user of the tenant) is denied.
    d4SeedClearConflictCheck(w.db, D4_REVIEWER, 'appeal_reviewer');
    await expect(decide(222, filed.id)).rejects.toMatchObject(
      d4Gate('REVIEWER_CONFLICT'),
    );
    w.db.seed('public_users', { id: D4_REVIEWER, tenant_id: D4_TENANT });
    // A conflicted reviewer is denied.
    w.db.seed('conduct_conflict_checks', {
      tenant_id: D4_TENANT,
      organization_id: D4_SCHOOL,
      behavior_incident_id: D4_INCIDENT,
      person_user_id: D4_REVIEWER,
      role: 'appeal_reviewer',
      conflict_declared: true,
      checked_at: new Date('2026-03-01T00:00:00Z'),
    });
    await expect(decide(223, filed.id)).rejects.toMatchObject(
      d4Gate('REVIEWER_CONFLICT'),
    );
    expect(w.db.rows('conduct_appeal_decisions')).toHaveLength(0);

    // A current, cleared reviewer overturns the finding.
    d4SeedClearConflictCheck(w.db, D4_REVIEWER, 'appeal_reviewer').checked_at =
      new Date('2026-04-01T00:00:00Z');
    await decide(224, filed.id);
    const projection = await appeals.appealProjection(filed.id, d4Req());
    // The learner projection reflects the corrected decision...
    expect(projection).toMatchObject({
      decided: true,
      findingStatus: 'overturned',
      correctedByAppealId: filed.id,
      historyDecisionIds: [D4_HEARING, filed.id],
    });
    // ...the separately authorized service outcome cannot run on it...
    await expect(w.execute(sanction.id)).rejects.toMatchObject(
      d4Gate('FINDING_OVERTURNED'),
    );
    // ...and lawful and protected history is not changed implicitly.
    expect(w.hearingRow()).toMatchObject({
      is_final: true,
      decision: 'substantiated',
    });
    expect(w.db.rows('conduct_hearing_allegation_decisions')).toEqual([
      expect.objectContaining({ decision: 'substantiated' }),
    ]);
    expect(w.sanctionRows()).toEqual([
      expect.objectContaining({ id: sanction.id, sanction_type: 'warning' }),
    ]);
    expect(w.sanctionRows()[0].status).not.toBe('completed');
  });
});

// ---- US-60.7 conduct policy versions, rights and no automation.
function d4AppealController(db: ConductShapeDb) {
  const client = db.client();
  return new ConductAppealController(
    new ConductAppealService(client, new ConductPolicyVersionService(client)),
    new ConductAppealDecisionService(client),
    new ConductPolicyVersionService(client),
  );
}

describe('BP-BLUEPRINT-0744-001', () => {
  it('BP-BLUEPRINT-0744-AC-001: Expired or incomplete conduct policy refuses only the dependent decision', async () => {
    const w = d4ExecutionWorld();
    Object.assign(w.hearingRow(), {
      finalized_at: new Date(Date.now() - 86_400_000),
      presided_by: d4Uuid(211),
    });
    w.db.seed('organizations', { id: D4_SCHOOL, tenant_id: D4_TENANT });
    // A conduct policy past its effective approval.
    const expired = w.db.rows('conduct_policy_versions')[0];
    expired.effective_until = new Date('2026-06-01T00:00:00Z');
    await expect(w.approve()).rejects.toMatchObject({
      response: {
        code: 'POLICY_MISSING',
        message: expect.stringContaining('allowedOutcomeTypes'),
      },
    });
    expect(w.sanctionRows()).toHaveLength(0);

    // The next version names its outcomes but lacks the proof standard and
    // the appeal window.
    w.db.seed('conduct_policy_versions', {
      tenant_id: D4_TENANT,
      organization_id: D4_SCHOOL,
      jurisdiction: 'KE',
      effective_from: new Date('2026-07-01T00:00:00Z'),
      effective_until: null,
      appeal_window_days: null,
      proof_standard: null,
      aggregate_min_cell_size: 2,
      allowed_outcome_types: ['warning'],
    });
    // An outcome decision relying on the exact current rule proceeds.
    await expect(w.approve()).resolves.toMatchObject({
      sanction_type: 'warning',
    });
    // A decision relying on the missing appeal window refuses and names it.
    const appeals = d4AppealController(w.db);
    await expect(
      appeals.fileAppeal(
        D4_HEARING,
        await d4Body(ConductFileAppealDto, {
          intent_id: d4Uuid(230),
          channel_available: true,
        }),
        d4Req(),
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'POLICY_MISSING',
        message: expect.stringContaining('appeal window'),
      },
    });
    expect(w.db.rows('conduct_appeals')).toHaveLength(0);
    // A decision relying on the missing proof standard refuses and names it.
    const second = d4Uuid(96);
    w.db.seed('disciplinary_hearings', {
      id: second,
      tenant_id: D4_TENANT,
      incident_id: D4_INCIDENT,
      hearing_date: new Date('2026-11-20T00:00:00Z'),
      is_final: false,
    });
    d4SeedClearConflictCheck(w.db, D4_ACTOR, 'decision_maker');
    const client = w.db.client();
    const decisions = new ConductAllegationDecisionController(
      new ConductAllegationDecisionService(
        client,
        new ConductPolicyVersionService(client),
      ),
    );
    await expect(
      decisions.recordAllegationDecision(
        second,
        await d4Body(RecordAllegationDecisionDto, {
          intent_id: d4Uuid(231),
          allegation_id: D4_ALLEGATION,
          decision: 'substantiated',
          reasons: 'Admitted',
          proof_standard_met: true,
        }),
        d4Req(),
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'POLICY_MISSING',
        message: expect.stringContaining('proof standard'),
      },
    });
    // No example or automatic sanction is applied: only the one approved.
    expect(w.sanctionRows()).toEqual([
      expect.objectContaining({
        sanction_type: 'warning',
        approval_reference: 'approval-7',
      }),
    ]);
    expect(w.db.rows('conduct_hearing_allegation_decisions')).toHaveLength(1);
  });
});

describe('BP-BLUEPRINT-0746-001', () => {
  it('BP-BLUEPRINT-0746-AC-001: Local custom cannot bypass rights or force restorative practice', async () => {
    const w = d4HearingWorld();
    await w.receipt(d4Notice);
    await w.receipt(d4Present('learner'));
    await w.receipt(d4Present('advocate'));
    d4SeedClearConflictCheck(w.db, D4_ACTOR, 'decision_maker');
    await w.decide({
      decision: 'substantiated',
      reasons: 'Admitted',
      proof_standard_met: true,
    });
    // Safeguarding escalation recorded at intake and no safety response:
    // finalizing under local custom would bypass it.
    w.db.rows('conduct_allegations')[0].triage_status = 'emergency_escalation';
    const bypass = { code: 'CONDUCT.RIGHTS.LOCAL_CUSTOM_BYPASS' };
    await expect(w.finalize()).rejects.toMatchObject(bypass);
    // With the safety response recorded, but no current competent policy
    // (only local custom), the advocacy right is still protected.
    w.db.seed('conduct_protective_measures', {
      tenant_id: D4_TENANT,
      organization_id: D4_SCHOOL,
      behavior_incident_id: D4_INCIDENT,
    });
    const policy = w.db.rows('conduct_policy_versions')[0];
    policy.effective_until = new Date('2026-06-01T00:00:00Z');
    await expect(w.finalize()).rejects.toMatchObject(bypass);
    expect(w.hearingRow().is_final).toBe(false);

    // A learner asked to join a restorative process: it cannot be imposed.
    policy.effective_until = null;
    const coerced = { code: 'CONDUCT.RESTORATIVE.COERCED' };
    await expect(
      w.finalize({ sanctionRecommended: 'Restorative circle with the peer' }),
    ).rejects.toMatchObject(coerced);
    await expect(
      w.finalize({ decision: 'restorative_conference' }),
    ).rejects.toMatchObject(coerced);
    expect(w.hearingRow().is_final).toBe(false);

    // Current competent policy governs: the rights are honoured, it proceeds.
    await expect(w.finalize()).resolves.toMatchObject({ is_final: true });
    // A restorative sanction is refused before any write (non-retaliatory:
    // no punitive record can stand in for a declined restorative offer).
    const x = d4ExecutionWorld();
    x.db.rows('conduct_policy_versions')[0].allowed_outcome_types = [
      'warning',
      'restorative_meeting',
    ];
    await expect(
      x.approve({ sanction_type: 'restorative_meeting' }),
    ).rejects.toMatchObject(coerced);
    expect(x.sanctionRows()).toHaveLength(0);
  });
});

// ---- US-60.3 partitioned access through the case-list and witness routes.
const D4_CASE = d4Uuid(300);

function d4PartitionPrisma(
  roles: { role: string; organization_id: string | null }[],
  grants: { partition: string; expires_at: Date | null }[],
) {
  return {
    user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    conduct_purpose_grants: {
      findMany: jest.fn().mockResolvedValue(
        grants.map((g) => ({
          ...g,
          principal_id: D4_ACTOR,
          tenant_id: D4_TENANT,
          organization_id: D4_SCHOOL,
        })),
      ),
    },
    behavior_incidents: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: D4_CASE,
          created_at: new Date('2026-11-01T08:00:00Z'),
          students: { organization_id: D4_SCHOOL },
          conduct_allegations: [
            {
              id: d4Uuid(301),
              learner_status: 'allegation',
              reported_at_instant: new Date('2026-11-01T08:00:00Z'),
            },
          ],
        },
      ]),
      findFirst: jest.fn().mockResolvedValue({
        id: D4_CASE,
        witnesses: 'Witness A saw the push',
        students: { organization_id: D4_SCHOOL },
      }),
    },
    disciplinary_hearings: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: d4Uuid(302),
          created_at: new Date('2026-11-05T08:00:00Z'),
          hearing_date: new Date('2026-11-12T00:00:00Z'),
          witness_statements: { a: 'statement' },
        },
      ]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

function d4PartitionRoutes(prisma: object) {
  const client = prisma as never;
  return {
    cases: new ConductCaseListController(new ConductCaseListService(client)),
    witnesses: new ConductWitnessStatementController(
      new ConductWitnessStatementService(client),
    ),
  };
}

const d4Query = (raw: object = {}) =>
  d4Pipe.transform(raw, {
    type: 'query',
    metatype: ConductKeysetQueryDto,
  }) as Promise<ConductKeysetQueryDto>;

describe('BP-BLUEPRINT-0741-001', () => {
  it('BP-BLUEPRINT-0741-AC-001: School-admin and guardian roles do not see every partition', async () => {
    // A tenant-wide school administrator without purpose grants sees nothing.
    const admin = d4PartitionRoutes(
      d4PartitionPrisma([{ role: 'admin', organization_id: null }], []),
    );
    await expect(
      admin.cases.listCases(await d4Query({ limit: '25' }), d4Req()),
    ).resolves.toEqual({ items: [], next_cursor: null });

    // A guardian, even holding a grant row, is not a discipline reader.
    const guardianPrisma = d4PartitionPrisma(
      [{ role: 'parent', organization_id: D4_SCHOOL }],
      [{ partition: 'allegation', expires_at: null }],
    );
    const guardian = d4PartitionRoutes(guardianPrisma);
    await expect(
      guardian.cases.listCases(await d4Query(), d4Req()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(guardianPrisma.behavior_incidents.findMany).not.toHaveBeenCalled();

    // A school administrator with only the allegation grant (and an expired
    // witness grant) gets exactly the granted partition.
    const partialPrisma = d4PartitionPrisma(
      [{ role: 'admin', organization_id: D4_SCHOOL }],
      [
        { partition: 'allegation', expires_at: null },
        { partition: 'witness', expires_at: new Date('2026-01-01T00:00:00Z') },
      ],
    );
    const partial = d4PartitionRoutes(partialPrisma);
    const page = await partial.cases.listCases(await d4Query(), d4Req());
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      incident_id: D4_CASE,
      learner_status: 'allegation',
      granted_partitions: ['allegation'],
      withheld_partitions: [
        'witness',
        'protected_evidence',
        'safeguarding',
        'appeal',
        'outcome',
      ],
    });
    expect(JSON.stringify(page)).not.toMatch(/Witness A|statement/);
    // Protected witnesses require their exact current purpose grant.
    await expect(
      partial.witnesses.listWitnessStatements(
        D4_CASE,
        await d4Query(),
        d4Req(),
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'PURPOSE_NOT_GRANTED',
        capability: 'conduct_purpose_witness',
      },
    });
    expect(partialPrisma.disciplinary_hearings.findMany).not.toHaveBeenCalled();

    // With the exact current witness grant, that partition is returned.
    const grantedPrisma = d4PartitionPrisma(
      [{ role: 'admin', organization_id: D4_SCHOOL }],
      [{ partition: 'witness', expires_at: null }],
    );
    const granted = d4PartitionRoutes(grantedPrisma);
    const statements = await granted.witnesses.listWitnessStatements(
      D4_CASE,
      await d4Query(),
      d4Req(),
    );
    expect(statements.items).toEqual([
      expect.objectContaining({ statements: { a: 'statement' } }),
    ]);
    const [row] = (await granted.cases.listCases(await d4Query(), d4Req()))
      .items;
    expect(row.granted_partitions).toEqual(['witness']);
    expect(row.withheld_partitions).toEqual(
      expect.arrayContaining(['safeguarding', 'appeal', 'protected_evidence']),
    );
  });
});
