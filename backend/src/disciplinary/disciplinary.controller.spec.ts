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
} from './dto/disciplinary.dto';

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
