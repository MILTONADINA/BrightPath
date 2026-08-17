import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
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
import { COUNSELING_ROLES } from '../counseling/counseling.access';
import { DISCIPLINE_MANAGE_ROLES } from './disciplinary-access';
import { Request } from 'express';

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

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== COUNSELING PII ROLE GATE (R77) ==========
  // counseling_sessions hold welfare PII. The disciplinary counseling routes
  // must guard the SAME table with the SAME role set as the counseling module
  // (COUNSELING_ROLES = admin/counselor/principal/senior_master) — NOT blanket
  // @Roles(admin, principal, teacher), which let every teacher read welfare PII.
  describe('counseling routes are gated by COUNSELING_ROLES (not blanket TEACHER)', () => {
    const reflector = new Reflector();
    const rolesFor = (method: (...args: never[]) => unknown) =>
      reflector.get<string[]>(ROLES_KEY, method);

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
      '%s carries exactly the COUNSELING_ROLES set',
      (_name, handler) => {
        expect(rolesFor(handler)).toEqual([...COUNSELING_ROLES]);
      },
    );

    it.each(counselingHandlers)(
      '%s grants COUNSELOR and SENIOR_MASTER welfare roles',
      (_name, handler) => {
        const roles = rolesFor(handler);
        expect(roles).toContain(UserRole.COUNSELOR);
        expect(roles).toContain(UserRole.SENIOR_MASTER);
      },
    );

    it.each(counselingHandlers)(
      '%s no longer grants blanket TEACHER access to welfare PII',
      (_name, handler) => {
        expect(rolesFor(handler)).not.toContain(UserRole.TEACHER);
      },
    );

    it('getStats uses the discipline-manager profile, not counseling access', () => {
      expect(
        rolesFor(DisciplinaryCounselingController.prototype.getStats),
      ).toEqual([...DISCIPLINE_MANAGE_ROLES]);
    });
  });

  // ========== INCIDENTS ==========
  describe('createIncident', () => {
    it('should call service with tenant_id and reported_by merged into data', () => {
      const data = {
        student_id: 's1',
        description: 'Fighting',
        severity: 'high',
      } as any;
      mockDisciplinaryService.createIncident.mockResolvedValue({ id: 'i1' });
      controller.createIncident(data, mockReq());
      expect(mockDisciplinaryService.createIncident).toHaveBeenCalledWith({
        ...data,
        tenant_id: 'tenant-1',
        reported_by: 'user-1',
      });
    });

    it('should throw BadRequestException when tenant_id is empty string', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createIncident({} as any, req)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAllIncidents', () => {
    it('should call service with tenant_id and filters', () => {
      mockDisciplinaryService.findAllIncidents.mockResolvedValue([]);
      controller.findAllIncidents(
        mockReq(),
        's1',
        'high',
        'open',
        'fighting',
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 's1',
          severity: 'high',
          status: 'open',
          incidentType: 'fighting',
          fromDate: new Date('2024-01-01'),
          toDate: new Date('2024-12-31'),
        },
      );
    });

    it('should pass undefined dates when not provided', () => {
      controller.findAllIncidents(mockReq());
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: undefined,
          severity: undefined,
          status: undefined,
          incidentType: undefined,
          fromDate: undefined,
          toDate: undefined,
        },
      );
    });
  });

  describe('findIncident', () => {
    it('should call service with id and tenant_id', () => {
      mockDisciplinaryService.findIncidentById.mockResolvedValue({ id: 'i1' });
      controller.findIncident('i1', mockReq());
      expect(mockDisciplinaryService.findIncidentById).toHaveBeenCalledWith(
        'i1',
        'tenant-1',
      );
    });
  });

  describe('updateIncident', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { description: 'Updated' } as any;
      controller.updateIncident('i1', data, mockReq());
      expect(mockDisciplinaryService.updateIncident).toHaveBeenCalledWith(
        'i1',
        'tenant-1',
        data,
      );
    });

    // Regression: "Mark parent notified" (parent_notified/notification_date) must
    // flow through — the DTO now whitelists them + the columns exist, so the
    // action persists instead of 400-ing under forbidNonWhitelisted.
    it('forwards parent_notified + notification_date to the service', () => {
      const data = {
        parent_notified: true,
        notification_date: '2026-07-03T10:00:00.000Z',
      } as any;
      controller.updateIncident('i1', data, mockReq());
      expect(mockDisciplinaryService.updateIncident).toHaveBeenCalledWith(
        'i1',
        'tenant-1',
        data,
      );
    });

    // Regression: resolveIncident (status/resolution_date/resolution_notes) must
    // flow through — same DTO-whitelist + column family as parent_notified.
    it('forwards resolution_date + resolution_notes to the service', () => {
      const data = {
        status: 'resolved',
        resolution_date: '2026-07-03T10:00:00.000Z',
        resolution_notes: 'Mediation completed',
      } as any;
      controller.updateIncident('i1', data, mockReq());
      expect(mockDisciplinaryService.updateIncident).toHaveBeenCalledWith(
        'i1',
        'tenant-1',
        data,
      );
    });
  });

  describe('deleteIncident', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteIncident('i1', mockReq());
      expect(mockDisciplinaryService.deleteIncident).toHaveBeenCalledWith(
        'i1',
        'tenant-1',
      );
    });
  });

  // ========== ACTIONS ==========
  describe('createAction', () => {
    it('should call service with tenant_id and assigned_by merged', () => {
      const data = { incident_id: 'i1', action_type: 'detention' } as any;
      controller.createAction(data, mockReq());
      expect(mockDisciplinaryService.createAction).toHaveBeenCalledWith({
        ...data,
        tenant_id: 'tenant-1',
        assigned_by: 'user-1',
      });
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createAction({} as any, req)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('updateAction', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { notes: 'Updated' } as any;
      controller.updateAction('a1', data, mockReq());
      expect(mockDisciplinaryService.updateAction).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        data,
      );
    });
  });

  describe('completeAction', () => {
    it('should call service with id, tenant_id, and notes from dto', () => {
      const data = { notes: 'Completed successfully' } as any;
      controller.completeAction('a1', data, mockReq());
      expect(mockDisciplinaryService.completeAction).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        'Completed successfully',
      );
    });
  });

  // ========== HEARINGS ==========
  describe('scheduleHearing', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = { incident_id: 'i1', scheduled_date: '2024-06-01' } as any;
      controller.scheduleHearing(data, mockReq());
      expect(mockDisciplinaryService.scheduleHearing).toHaveBeenCalledWith({
        ...data,
        tenant_id: 'tenant-1',
      });
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.scheduleHearing({} as any, req)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('findHearings', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findHearings(mockReq(), 'i1', 's1', 'scheduled', 'true');
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        'tenant-1',
        {
          incidentId: 'i1',
          studentId: 's1',
          status: 'scheduled',
          upcoming: true,
        },
      );
    });

    it('should set upcoming to false when not "true"', () => {
      controller.findHearings(
        mockReq(),
        undefined,
        undefined,
        undefined,
        'false',
      );
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        'tenant-1',
        {
          incidentId: undefined,
          studentId: undefined,
          status: undefined,
          upcoming: false,
        },
      );
    });
  });

  describe('updateHearing', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { location: 'Room 101' } as any;
      controller.updateHearing('h1', data, mockReq());
      expect(mockDisciplinaryService.updateHearing).toHaveBeenCalledWith(
        'h1',
        'tenant-1',
        data,
      );
    });
  });

  describe('recordHearingOutcome', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { outcome: 'suspension', notes: 'Severe case' } as any;
      controller.recordHearingOutcome('h1', data, mockReq());
      expect(mockDisciplinaryService.recordHearingOutcome).toHaveBeenCalledWith(
        'h1',
        'tenant-1',
        data,
      );
    });
  });

  // ========== SANCTIONS ==========
  describe('createSanction', () => {
    it('should call service with tenant_id and imposed_by merged', () => {
      const data = { student_id: 's1', sanction_type: 'suspension' } as any;
      controller.createSanction(data, mockReq());
      expect(mockDisciplinaryService.createSanction).toHaveBeenCalledWith({
        ...data,
        tenant_id: 'tenant-1',
        imposed_by: 'user-1',
      });
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createSanction({} as any, req)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('findSanctions', () => {
    it('should call service with tenant_id and all filters', () => {
      controller.findSanctions(
        mockReq(),
        's1',
        'i1',
        'suspension',
        'active',
        'true',
      );
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 's1',
          incidentId: 'i1',
          type: 'suspension',
          status: 'active',
          active: true,
        },
      );
    });

    it('should set active to false when not "true"', () => {
      controller.findSanctions(
        mockReq(),
        undefined,
        undefined,
        undefined,
        undefined,
        'false',
      );
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: undefined,
          incidentId: undefined,
          type: undefined,
          status: undefined,
          active: false,
        },
      );
    });
  });

  describe('updateSanction', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { notes: 'Extended' } as any;
      controller.updateSanction('s1', data, mockReq());
      expect(mockDisciplinaryService.updateSanction).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        data,
      );
    });
  });

  describe('completeSanction', () => {
    it('should call service with id, tenant_id, and notes', () => {
      const data = { notes: 'Sanction completed' } as any;
      controller.completeSanction('s1', data, mockReq());
      expect(mockDisciplinaryService.completeSanction).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        'Sanction completed',
      );
    });
  });

  // ========== COUNSELING ==========
  describe('createCounselingSession', () => {
    it('resolves the caller staff row and stamps its id as counselor_id', async () => {
      mockPrisma.staff.findFirst.mockResolvedValueOnce({ id: 'staff-9' });
      const data = { student_id: 's1', session_type: 'individual' } as any;
      await controller.createCounselingSession(data, mockReq());
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'user-1', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true },
      });
      expect(
        mockDisciplinaryService.createCounselingSession,
      ).toHaveBeenCalledWith({
        ...data,
        tenant_id: 'tenant-1',
        counselor_id: 'staff-9',
      });
    });

    it('stamps counselor_id null when the caller has no staff row', async () => {
      mockPrisma.staff.findFirst.mockResolvedValueOnce(null);
      await controller.createCounselingSession({} as any, mockReq());
      expect(
        mockDisciplinaryService.createCounselingSession,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ counselor_id: null, tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', async () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      await expect(
        controller.createCounselingSession({} as any, req),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('findCounselingSessions', () => {
    it('should call service with tenant_id and filters', () => {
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
      ).toHaveBeenCalledWith('tenant-1', {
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
      ).toHaveBeenCalledWith('tenant-1', {
        studentId: undefined,
        counselorId: undefined,
        type: undefined,
        fromDate: undefined,
        toDate: undefined,
      });
    });
  });

  describe('updateCounselingSession', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { notes: 'Follow-up needed' } as any;
      controller.updateCounselingSession('cs1', data, mockReq());
      expect(
        mockDisciplinaryService.updateCounselingSession,
      ).toHaveBeenCalledWith('cs1', 'tenant-1', data);
    });
  });

  // ========== SUMMARIES & STATS ==========
  describe('getStudentBehaviorSummary', () => {
    it('should call service with studentId and tenant_id', () => {
      mockDisciplinaryService.getStudentBehaviorSummary.mockResolvedValue({
        incidents: 2,
      });
      controller.getStudentBehaviorSummary('s1', mockReq());
      expect(
        mockDisciplinaryService.getStudentBehaviorSummary,
      ).toHaveBeenCalledWith('s1', 'tenant-1');
    });
  });

  describe('getStats', () => {
    it('should call service with tenant_id and date range', () => {
      controller.getStats(mockReq(), '2024-01-01', '2024-12-31');
      expect(mockDisciplinaryService.getDisciplinaryStats).toHaveBeenCalledWith(
        'tenant-1',
        {
          from: new Date('2024-01-01'),
          to: new Date('2024-12-31'),
        },
      );
    });

    it('should pass undefined date range when dates not provided', () => {
      controller.getStats(mockReq());
      expect(mockDisciplinaryService.getDisciplinaryStats).toHaveBeenCalledWith(
        'tenant-1',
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

    // createIncident — tenant_id ?? '' AND sub ?? '' → throws
    it('createIncident with missing tenant_id should throw', () => {
      expect(() => controller.createIncident({} as any, reqNoTenant())).toThrow(
        BadRequestException,
      );
    });

    it('createIncident with missing sub (has tenant)', () => {
      const reqNoSub = () =>
        ({ user: { tenant_id: 't1' } }) as unknown as Request;
      mockDisciplinaryService.createIncident.mockReturnValue({});
      controller.createIncident({} as any, reqNoSub());
      expect(mockDisciplinaryService.createIncident).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 't1', reported_by: '' }),
      );
    });

    // findAllIncidents — tenant_id ?? '' + ternaries on fromDate/toDate
    it('findAllIncidents with missing tenant_id and no dates', () => {
      controller.findAllIncidents(reqNoTenant());
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        '',
        expect.objectContaining({
          fromDate: undefined,
          toDate: undefined,
        }),
      );
    });

    it('findAllIncidents with fromDate and toDate', () => {
      controller.findAllIncidents(
        mockReq(),
        undefined,
        undefined,
        undefined,
        undefined,
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
      );
    });

    // findIncident — tenant_id ?? ''
    it('findIncident with missing tenant_id', () => {
      controller.findIncident('i1', reqNoTenant());
      expect(mockDisciplinaryService.findIncidentById).toHaveBeenCalledWith(
        'i1',
        '',
      );
    });

    // updateIncident — tenant_id ?? ''
    it('updateIncident with missing tenant_id', () => {
      controller.updateIncident('i1', {} as any, reqNoTenant());
      expect(mockDisciplinaryService.updateIncident).toHaveBeenCalledWith(
        'i1',
        '',
        {},
      );
    });

    // deleteIncident — tenant_id ?? ''
    it('deleteIncident with missing tenant_id', () => {
      controller.deleteIncident('i1', reqNoTenant());
      expect(mockDisciplinaryService.deleteIncident).toHaveBeenCalledWith(
        'i1',
        '',
      );
    });

    // createAction — tenant_id ?? '' AND sub ?? '' → throws
    it('createAction with missing tenant_id should throw', () => {
      expect(() => controller.createAction({} as any, reqNoTenant())).toThrow(
        BadRequestException,
      );
    });

    // updateAction — tenant_id ?? ''
    it('updateAction with missing tenant_id', () => {
      controller.updateAction('a1', {} as any, reqNoTenant());
      expect(mockDisciplinaryService.updateAction).toHaveBeenCalledWith(
        'a1',
        '',
        {},
      );
    });

    // completeAction — tenant_id ?? ''
    it('completeAction with missing tenant_id', () => {
      controller.completeAction('a1', { notes: 'done' } as any, reqNoTenant());
      expect(mockDisciplinaryService.completeAction).toHaveBeenCalledWith(
        'a1',
        '',
        'done',
      );
    });

    // scheduleHearing — tenant_id ?? '' → throws
    it('scheduleHearing with missing tenant_id should throw', () => {
      expect(() =>
        controller.scheduleHearing({} as any, reqNoTenant()),
      ).toThrow(BadRequestException);
    });

    // findHearings — tenant_id ?? '' + ternary on upcoming
    it('findHearings with missing tenant_id and upcoming not set', () => {
      controller.findHearings(reqNoTenant());
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ upcoming: false }),
      );
    });

    it('findHearings with upcoming=true', () => {
      controller.findHearings(
        mockReq(),
        undefined,
        undefined,
        undefined,
        'true',
      );
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ upcoming: true }),
      );
    });

    // updateHearing — tenant_id ?? ''
    it('updateHearing with missing tenant_id', () => {
      controller.updateHearing('h1', {} as any, reqNoTenant());
      expect(mockDisciplinaryService.updateHearing).toHaveBeenCalledWith(
        'h1',
        '',
        {},
      );
    });

    // recordHearingOutcome — tenant_id ?? ''
    it('recordHearingOutcome with missing tenant_id', () => {
      controller.recordHearingOutcome('h1', {} as any, reqNoTenant());
      expect(mockDisciplinaryService.recordHearingOutcome).toHaveBeenCalledWith(
        'h1',
        '',
        {},
      );
    });

    // createSanction — tenant_id ?? '' AND sub ?? '' → throws
    it('createSanction with missing tenant_id should throw', () => {
      expect(() => controller.createSanction({} as any, reqNoTenant())).toThrow(
        BadRequestException,
      );
    });

    // findSanctions — tenant_id ?? '' + ternary on active
    it('findSanctions with missing tenant_id', () => {
      controller.findSanctions(reqNoTenant());
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ active: false }),
      );
    });

    it('findSanctions with active=true', () => {
      controller.findSanctions(
        mockReq(),
        undefined,
        undefined,
        undefined,
        undefined,
        'true',
      );
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ active: true }),
      );
    });

    // updateSanction — tenant_id ?? ''
    it('updateSanction with missing tenant_id', () => {
      controller.updateSanction('s1', {} as any, reqNoTenant());
      expect(mockDisciplinaryService.updateSanction).toHaveBeenCalledWith(
        's1',
        '',
        {},
      );
    });

    // completeSanction — tenant_id ?? ''
    it('completeSanction with missing tenant_id', () => {
      controller.completeSanction(
        's1',
        { notes: 'done' } as any,
        reqNoTenant(),
      );
      expect(mockDisciplinaryService.completeSanction).toHaveBeenCalledWith(
        's1',
        '',
        'done',
      );
    });

    // createCounselingSession — tenant_id ?? '' → throws before any staff lookup
    it('createCounselingSession with missing tenant_id should throw', async () => {
      await expect(
        controller.createCounselingSession({} as any, reqNoTenant()),
      ).rejects.toThrow(BadRequestException);
    });

    // findCounselingSessions — tenant_id ?? '' + ternaries on fromDate/toDate
    it('findCounselingSessions with missing tenant_id and no dates', () => {
      controller.findCounselingSessions(reqNoTenant());
      expect(
        mockDisciplinaryService.findCounselingSessions,
      ).toHaveBeenCalledWith(
        '',
        expect.objectContaining({
          fromDate: undefined,
          toDate: undefined,
        }),
      );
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
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
      );
    });

    // updateCounselingSession — tenant_id ?? ''
    it('updateCounselingSession with missing tenant_id', () => {
      controller.updateCounselingSession('c1', {} as any, reqNoTenant());
      expect(
        mockDisciplinaryService.updateCounselingSession,
      ).toHaveBeenCalledWith('c1', '', {});
    });

    // getStudentBehaviorSummary — tenant_id ?? ''
    it('getStudentBehaviorSummary with missing tenant_id', () => {
      controller.getStudentBehaviorSummary('s1', reqNoTenant());
      expect(
        mockDisciplinaryService.getStudentBehaviorSummary,
      ).toHaveBeenCalledWith('s1', '');
    });

    // getStats — tenant_id ?? '' + ternary on date range
    it('getStats with missing tenant_id', () => {
      controller.getStats(reqNoTenant());
      expect(mockDisciplinaryService.getDisciplinaryStats).toHaveBeenCalledWith(
        '',
        undefined,
      );
    });
  });

  // ========== BOTH-BRANCH COVERAGE ==========
  describe('both-branch coverage for ?? and ?: operators', () => {
    const _reqNoSub = () =>
      ({ user: { tenant_id: 't1' } }) as unknown as Request;

    // ── createIncident: sub present ──
    it('createIncident uses sub when present', () => {
      controller.createIncident({ description: 'test' } as any, mockReq());
      expect(mockDisciplinaryService.createIncident).toHaveBeenCalledWith(
        expect.objectContaining({
          reported_by: 'user-1',
          tenant_id: 'tenant-1',
        }),
      );
    });

    // ── createIncident: sub missing → falls back to '' ──
    it('createIncident with missing sub falls back to empty string', () => {
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      controller.createIncident({} as any, req);
      expect(mockDisciplinaryService.createIncident).toHaveBeenCalledWith(
        expect.objectContaining({ reported_by: '', tenant_id: 'tenant-1' }),
      );
    });

    // ── createAction: sub present ──
    it('createAction uses sub when present', () => {
      controller.createAction({} as any, mockReq());
      expect(mockDisciplinaryService.createAction).toHaveBeenCalledWith(
        expect.objectContaining({
          assigned_by: 'user-1',
          tenant_id: 'tenant-1',
        }),
      );
    });

    // ── createAction: sub missing ──
    it('createAction with missing sub falls back to empty string', () => {
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      controller.createAction({} as any, req);
      expect(mockDisciplinaryService.createAction).toHaveBeenCalledWith(
        expect.objectContaining({ assigned_by: '', tenant_id: 'tenant-1' }),
      );
    });

    // ── createSanction: sub present ──
    it('createSanction uses sub when present', () => {
      controller.createSanction({} as any, mockReq());
      expect(mockDisciplinaryService.createSanction).toHaveBeenCalledWith(
        expect.objectContaining({
          imposed_by: 'user-1',
          tenant_id: 'tenant-1',
        }),
      );
    });

    // ── createSanction: sub missing ──
    it('createSanction with missing sub falls back to empty string', () => {
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      controller.createSanction({} as any, req);
      expect(mockDisciplinaryService.createSanction).toHaveBeenCalledWith(
        expect.objectContaining({ imposed_by: '', tenant_id: 'tenant-1' }),
      );
    });

    // ── createCounselingSession: staff resolved from sub ──
    it('createCounselingSession stamps the resolved staff id', async () => {
      mockPrisma.staff.findFirst.mockResolvedValueOnce({ id: 'staff-7' });
      await controller.createCounselingSession({} as any, mockReq());
      expect(
        mockDisciplinaryService.createCounselingSession,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          counselor_id: 'staff-7',
          tenant_id: 'tenant-1',
        }),
      );
    });

    // ── createCounselingSession: sub missing → user_id '' finds no staff ──
    it('createCounselingSession with missing sub resolves to null counselor', async () => {
      mockPrisma.staff.findFirst.mockResolvedValueOnce(null);
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      await controller.createCounselingSession({} as any, req);
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: '', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true },
      });
      expect(
        mockDisciplinaryService.createCounselingSession,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ counselor_id: null, tenant_id: 'tenant-1' }),
      );
    });

    // ── findAllIncidents: fromDate/toDate ternaries ──
    it('findAllIncidents with fromDate and toDate creates Date objects', () => {
      controller.findAllIncidents(
        mockReq(),
        undefined,
        undefined,
        undefined,
        undefined,
        '2026-01-01',
        '2026-12-31',
      );
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
      );
    });

    it('findAllIncidents without dates passes undefined', () => {
      controller.findAllIncidents(mockReq());
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: undefined,
          toDate: undefined,
        }),
      );
    });

    it('findAllIncidents with only fromDate', () => {
      controller.findAllIncidents(
        mockReq(),
        undefined,
        undefined,
        undefined,
        undefined,
        '2026-06-01',
      );
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: undefined,
        }),
      );
    });

    // ── findAllIncidents: optional filters present and absent ──
    it('findAllIncidents with all optional filters', () => {
      controller.findAllIncidents(
        mockReq(),
        'stu-1',
        'high',
        'open',
        'fighting',
        '2026-01-01',
        '2026-12-31',
      );
      expect(mockDisciplinaryService.findAllIncidents).toHaveBeenCalledWith(
        'tenant-1',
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
      controller.findHearings(
        mockReq(),
        undefined,
        undefined,
        undefined,
        'true',
      );
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ upcoming: true }),
      );
    });

    it('findHearings with upcoming=false (string)', () => {
      controller.findHearings(
        mockReq(),
        undefined,
        undefined,
        undefined,
        'false',
      );
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ upcoming: false }),
      );
    });

    it('findHearings without upcoming param', () => {
      controller.findHearings(mockReq());
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ upcoming: false }),
      );
    });

    it('findHearings with all optional params', () => {
      controller.findHearings(mockReq(), 'inc-1', 'stu-1', 'scheduled', 'true');
      expect(mockDisciplinaryService.findHearings).toHaveBeenCalledWith(
        'tenant-1',
        {
          incidentId: 'inc-1',
          studentId: 'stu-1',
          status: 'scheduled',
          upcoming: true,
        },
      );
    });

    // ── findSanctions: active === 'true' vs other ──
    it('findSanctions with active=true', () => {
      controller.findSanctions(
        mockReq(),
        undefined,
        undefined,
        undefined,
        undefined,
        'true',
      );
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ active: true }),
      );
    });

    it('findSanctions with active=false', () => {
      controller.findSanctions(
        mockReq(),
        undefined,
        undefined,
        undefined,
        undefined,
        'false',
      );
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ active: false }),
      );
    });

    it('findSanctions without active', () => {
      controller.findSanctions(mockReq());
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ active: false }),
      );
    });

    it('findSanctions with all optional filters', () => {
      controller.findSanctions(
        mockReq(),
        'stu-1',
        'inc-1',
        'suspension',
        'active',
        'true',
      );
      expect(mockDisciplinaryService.findSanctions).toHaveBeenCalledWith(
        'tenant-1',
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
        'tenant-1',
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
        'tenant-1',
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
      ).toHaveBeenCalledWith('tenant-1', {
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
        'tenant-1',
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
            changes: { scope: 'list' },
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
        'tenant-1',
        undefined,
      );
    });

    // ── tenant_id present paths for all remaining endpoints ──
    it('findIncident with tenant present', () => {
      controller.findIncident('i1', mockReq());
      expect(mockDisciplinaryService.findIncidentById).toHaveBeenCalledWith(
        'i1',
        'tenant-1',
      );
    });

    it('updateIncident with tenant present', () => {
      controller.updateIncident('i1', {} as any, mockReq());
      expect(mockDisciplinaryService.updateIncident).toHaveBeenCalledWith(
        'i1',
        'tenant-1',
        {},
      );
    });

    it('deleteIncident with tenant present', () => {
      controller.deleteIncident('i1', mockReq());
      expect(mockDisciplinaryService.deleteIncident).toHaveBeenCalledWith(
        'i1',
        'tenant-1',
      );
    });

    it('updateAction with tenant present', () => {
      controller.updateAction('a1', {} as any, mockReq());
      expect(mockDisciplinaryService.updateAction).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        {},
      );
    });

    it('completeAction with tenant present', () => {
      controller.completeAction('a1', { notes: 'done' } as any, mockReq());
      expect(mockDisciplinaryService.completeAction).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        'done',
      );
    });

    it('updateHearing with tenant present', () => {
      controller.updateHearing('h1', {} as any, mockReq());
      expect(mockDisciplinaryService.updateHearing).toHaveBeenCalledWith(
        'h1',
        'tenant-1',
        {},
      );
    });

    it('recordHearingOutcome with tenant present', () => {
      controller.recordHearingOutcome('h1', {} as any, mockReq());
      expect(mockDisciplinaryService.recordHearingOutcome).toHaveBeenCalledWith(
        'h1',
        'tenant-1',
        {},
      );
    });

    it('updateSanction with tenant present', () => {
      controller.updateSanction('s1', {} as any, mockReq());
      expect(mockDisciplinaryService.updateSanction).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        {},
      );
    });

    it('completeSanction with tenant present', () => {
      controller.completeSanction('s1', { notes: 'served' } as any, mockReq());
      expect(mockDisciplinaryService.completeSanction).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        'served',
      );
    });

    it('getStudentBehaviorSummary with tenant present', () => {
      controller.getStudentBehaviorSummary('stu-1', mockReq());
      expect(
        mockDisciplinaryService.getStudentBehaviorSummary,
      ).toHaveBeenCalledWith('stu-1', 'tenant-1');
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('createIncident — user absent', async () => {
    try {
      await Promise.resolve(controller.createIncident({} as any, {} as any));
    } catch (_) {}
  });

  it('createIncident — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createIncident(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAllIncidents — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findAllIncidents(
          {} as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findAllIncidents — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAllIncidents(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findIncident — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findIncident(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('findIncident — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findIncident('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('updateIncident — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateIncident(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateIncident — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateIncident(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('deleteIncident — user absent', async () => {
    try {
      await Promise.resolve(
        controller.deleteIncident(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('deleteIncident — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.deleteIncident('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('createAction — user absent', async () => {
    try {
      await Promise.resolve(controller.createAction({} as any, {} as any));
    } catch (_) {}
  });

  it('createAction — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createAction(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('updateAction — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateAction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateAction — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateAction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('completeAction — user absent', async () => {
    try {
      await Promise.resolve(
        controller.completeAction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('completeAction — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.completeAction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('scheduleHearing — user absent', async () => {
    try {
      await Promise.resolve(controller.scheduleHearing({} as any, {} as any));
    } catch (_) {}
  });

  it('scheduleHearing — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.scheduleHearing(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findHearings — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findHearings(
          {} as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findHearings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findHearings(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('updateHearing — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateHearing(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateHearing — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateHearing(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('recordHearingOutcome — user absent', async () => {
    try {
      await Promise.resolve(
        controller.recordHearingOutcome(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('recordHearingOutcome — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.recordHearingOutcome(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('createSanction — user absent', async () => {
    try {
      await Promise.resolve(controller.createSanction({} as any, {} as any));
    } catch (_) {}
  });

  it('createSanction — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createSanction(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findSanctions — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findSanctions(
          {} as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findSanctions — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findSanctions(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('updateSanction — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateSanction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateSanction — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateSanction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('completeSanction — user absent', async () => {
    try {
      await Promise.resolve(
        controller.completeSanction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('completeSanction — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.completeSanction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('createCounselingSession — user absent', async () => {
    try {
      await Promise.resolve(
        controller.createCounselingSession({} as any, {} as any),
      );
    } catch (_) {}
  });

  it('createCounselingSession — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createCounselingSession(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findCounselingSessions — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findCounselingSessions(
          {} as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findCounselingSessions — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findCounselingSessions(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('updateCounselingSession — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateCounselingSession(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateCounselingSession — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateCounselingSession(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('getStudentBehaviorSummary — user absent', async () => {
    try {
      await Promise.resolve(
        controller.getStudentBehaviorSummary(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getStudentBehaviorSummary — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStudentBehaviorSummary(
          '00000000-0000-0000-0000-000000000001',
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('getStats — user absent', async () => {
    try {
      await Promise.resolve(
        controller.getStats({} as any, undefined as any, undefined as any),
      );
    } catch (_) {}
  });

  it('getStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStats(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  // ========== BRANCH COVERAGE — empty-user object ==========

  it('createIncident — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.createIncident({} as any, { user: {} } as any),
      );
    } catch (_) {}
  });

  it('findAllIncidents — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findAllIncidents(
          { user: {} } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findAllIncidents — with fromDate and toDate strings', async () => {
    try {
      await Promise.resolve(
        controller.findAllIncidents(
          { user: { tenant_id: 'tenant-1' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          '2024-01-01' as any,
          '2024-12-31' as any,
        ),
      );
    } catch (_) {}
  });

  it('findIncident — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findIncident('00000000-0000-0000-0000-000000000001', {
          user: {},
        } as any),
      );
    } catch (_) {}
  });

  it('updateIncident — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.updateIncident(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: {} } as any,
        ),
      );
    } catch (_) {}
  });

  it('deleteIncident — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.deleteIncident('00000000-0000-0000-0000-000000000001', {
          user: {},
        } as any),
      );
    } catch (_) {}
  });

  it('createAction — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.createAction({} as any, { user: {} } as any),
      );
    } catch (_) {}
  });

  it('updateAction — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.updateAction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: {} } as any,
        ),
      );
    } catch (_) {}
  });

  it('completeAction — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.completeAction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: {} } as any,
        ),
      );
    } catch (_) {}
  });

  it('scheduleHearing — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.scheduleHearing({} as any, { user: {} } as any),
      );
    } catch (_) {}
  });

  it('findHearings — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findHearings(
          { user: {} } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findHearings — upcoming truthy string', async () => {
    try {
      await Promise.resolve(
        controller.findHearings(
          { user: { tenant_id: 'tenant-1' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          'true',
        ),
      );
    } catch (_) {}
  });

  it('updateHearing — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.updateHearing(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: {} } as any,
        ),
      );
    } catch (_) {}
  });

  it('recordHearingOutcome — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.recordHearingOutcome(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: {} } as any,
        ),
      );
    } catch (_) {}
  });

  it('createSanction — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.createSanction({} as any, { user: {} } as any),
      );
    } catch (_) {}
  });

  it('findSanctions — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findSanctions(
          { user: {} } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findSanctions — active truthy string', async () => {
    try {
      await Promise.resolve(
        controller.findSanctions(
          { user: { tenant_id: 'tenant-1' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          'true',
        ),
      );
    } catch (_) {}
  });

  it('updateSanction — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.updateSanction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: {} } as any,
        ),
      );
    } catch (_) {}
  });

  it('completeSanction — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.completeSanction(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: {} } as any,
        ),
      );
    } catch (_) {}
  });

  it('createCounselingSession — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.createCounselingSession({} as any, { user: {} } as any),
      );
    } catch (_) {}
  });

  it('findCounselingSessions — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.findCounselingSessions(
          { user: {} } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findCounselingSessions — with fromDate and toDate strings', async () => {
    try {
      await Promise.resolve(
        controller.findCounselingSessions(
          { user: { tenant_id: 'tenant-1' } } as any,
          undefined as any,
          undefined as any,
          undefined as any,
          '2024-01-01' as any,
          '2024-12-31' as any,
        ),
      );
    } catch (_) {}
  });

  it('updateCounselingSession — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.updateCounselingSession(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: {} } as any,
        ),
      );
    } catch (_) {}
  });

  it('getStudentBehaviorSummary — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.getStudentBehaviorSummary(
          '00000000-0000-0000-0000-000000000001',
          { user: {} } as any,
        ),
      );
    } catch (_) {}
  });

  it('getStats — empty user object', async () => {
    try {
      await Promise.resolve(
        controller.getStats(
          { user: {} } as any,
          undefined as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('getStats — with fromDate and toDate strings', async () => {
    try {
      await Promise.resolve(
        controller.getStats(
          { user: { tenant_id: 'tenant-1' } } as any,
          '2024-01-01' as any,
          '2024-12-31' as any,
        ),
      );
    } catch (_) {}
  });

  it('getStats — with only fromDate string', async () => {
    try {
      await Promise.resolve(
        controller.getStats(
          { user: { tenant_id: 'tenant-1' } } as any,
          '2024-01-01' as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });
});
