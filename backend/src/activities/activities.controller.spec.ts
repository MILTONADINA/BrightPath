import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SportsEventsQueryDto } from './dto/activities.dto';
import {
  UnauthorizedException,
  ForbiddenException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { ActivitiesController } from './activities.controller';
import { ActivitiesParticipationController } from './activities-participation.controller';
import { ActivitiesSessionsController } from './activities-sessions.controller';
import { ActivitiesHousesController } from './activities-houses.controller';
import { ActivitiesHousePointsController } from './activities-house-points.controller';
import { ActivitiesSportsController } from './activities-sports.controller';
import { ActivitiesSportsWritesController } from './activities-sports-writes.controller';
import { ActivitiesSessionActionsController } from './activities-session-actions.controller';
import { ActivitiesService } from './activities.service';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import request from 'supertest';
import { ROLES_KEY } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesResultsController } from './activities-results.controller';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import { ActivitiesRecordsService } from './activities-records.service';
import { ActivitiesEventsService } from './activities-events.service';
import { ActivitiesResultsService } from './activities-results.service';
import { ActivitiesResultCorrectionService } from './activities-result-correction.service';
import { ActivityOperationGuard } from './activities-operation.guard';
import {
  ACTIVITY_CAPABILITY_GRANTS,
  ACTIVITY_OPERATION_CAPABILITY,
} from './activities-capability-grants.port';
import { ACTIVITY_FACTS_PORT } from './activities-facts.port';
import {
  ACTIVITY_ENABLED_OPERATIONS,
  ACTIVITY_OPERATION_KEY,
  EFFECT_CARDINALITY_KEY,
  ENABLED_ACTIVITY_OPERATIONS,
  type ActivityOperationId,
} from './activities-operations';
import {
  EnrolParticipationDto,
  RecordResultDto,
  ScheduleEventDto,
} from './dto/activity-records.dto';
import {
  ACTOR as D4_ACTOR,
  SCOPE as D4_SCOPE,
} from './testing/activities-behaviour.fixtures';
import {
  FOREIGN_AUTHORITY_MODELS as D4_FOREIGN_AUTHORITY_MODELS,
  inMemoryActivityStore as d4InMemoryActivityStore,
  programmableFacts as d4ProgrammableFacts,
} from './testing/activities-us-acceptance.fixtures';

describe('ActivitiesController', () => {
  // Proxy controller that merges all sub-controllers — tests reference `controller.*`
  let controller: ActivitiesController &
    ActivitiesParticipationController &
    ActivitiesSessionsController &
    ActivitiesHousesController &
    ActivitiesHousePointsController &
    ActivitiesSportsController;

  const mockActivitiesService = {
    createActivity: jest.fn(),
    findAllActivities: jest.fn(),
    findActivityById: jest.fn(),
    updateActivity: jest.fn(),
    deleteActivity: jest.fn(),
    enrollStudent: jest.fn(),
    unenrollStudent: jest.fn(),
    updateParticipation: jest.fn(),
    findParticipation: jest.fn(),
    createSession: jest.fn(),
    findSessions: jest.fn(),
    updateSession: jest.fn(),
    cancelSession: jest.fn(),
    recordSessionAttendance: jest.fn(),
    findHouses: jest.fn(),
    createHouse: jest.fn(),
    updateHouse: jest.fn(),
    assignStudentToHouse: jest.fn(),
    awardHousePoints: jest.fn(),
    deductHousePoints: jest.fn(),
    getHousePointsLeaderboard: jest.fn(),
    getHousePointsHistory: jest.fn(),
    getStudentActivities: jest.fn(),
    getActivitiesStats: jest.fn(),
    getSportsStats: jest.fn(),
    getSportsTeams: jest.fn(),
    createSportsTeam: jest.fn(),
    getSportsEvents: jest.fn(),
    createSportsEvent: jest.fn(),
    updateSportsEvent: jest.fn(),
  };

  const tenantWideScope = { tenantWide: true, organizationIds: [] };
  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: tenantWideScope,
  } as any;
  const mockReqNoTenant = {
    user: { sub: 'user-1', tenant_id: '' },
    organizationScope: tenantWideScope,
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        ActivitiesController,
        ActivitiesParticipationController,
        ActivitiesSessionsController,
        ActivitiesHousesController,
        ActivitiesHousePointsController,
        ActivitiesSportsController,
        ActivitiesSportsWritesController,
        ActivitiesSessionActionsController,
      ],
      providers: [
        { provide: ActivitiesService, useValue: mockActivitiesService },
        {
          provide: ActivitiesSportsFacadeService,
          useValue: mockActivitiesService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<ActivitiesController>(ActivitiesController);
    const participation = module.get<ActivitiesParticipationController>(
      ActivitiesParticipationController,
    );
    const sessions = module.get<ActivitiesSessionsController>(
      ActivitiesSessionsController,
    );
    const houses = module.get<ActivitiesHousesController>(
      ActivitiesHousesController,
    );
    const housePoints = module.get<ActivitiesHousePointsController>(
      ActivitiesHousePointsController,
    );
    const sports = module.get<ActivitiesSportsController>(
      ActivitiesSportsController,
    );
    const sportsWrites = module.get<ActivitiesSportsWritesController>(
      ActivitiesSportsWritesController,
    );
    const sessionActions = module.get<ActivitiesSessionActionsController>(
      ActivitiesSessionActionsController,
    );
    // Merge all sub-controllers into a single proxy so existing tests pass unchanged
    controller = Object.assign(
      Object.create(null),
      base,
      participation,
      sessions,
      houses,
      housePoints,
      sports,
      sportsWrites,
      sessionActions,
    ) as any;
    // Bind methods from each sub-controller to their own instance for correct `this`
    for (const ctrl of [
      base,
      participation,
      sessions,
      houses,
      housePoints,
      sports,
      sportsWrites,
      sessionActions,
    ]) {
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

  it('should have GET methods', () => {
    expect(controller.findAllActivities).toBeDefined();
    expect(controller.findActivity).toBeDefined();
    expect(controller.getStats).toBeDefined();
    expect(controller.getLeaderboard).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.createActivity).toBeDefined();
    expect(controller.enrollStudent).toBeDefined();
    expect(controller.createSession).toBeDefined();
    expect(controller.createHouse).toBeDefined();
  });

  it('should have PATCH methods', () => {
    expect(controller.updateActivity).toBeDefined();
    expect(controller.updateParticipation).toBeDefined();
    expect(controller.updateSession).toBeDefined();
    expect(controller.updateHouse).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.deleteActivity).toBeDefined();
    expect(controller.unenrollStudent).toBeDefined();
  });

  // ── Activities CRUD ─────────────────────────────────────────────────

  describe('createActivity', () => {
    it('should call service.createActivity with dto enriched with tenant_id', () => {
      const dto = {
        activity_name: 'Chess Club',
        activity_type: 'academic',
      } as any;
      mockActivitiesService.createActivity.mockResolvedValue({ id: 'act-1' });
      const result = controller.createActivity(dto, mockReq);
      expect(mockActivitiesService.createActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          activity_name: 'Chess Club',
          tenant_id: 'tenant-1',
          actor_user_id: 'user-1',
        }),
      );
      return expect(result).resolves.toEqual({ id: 'act-1' });
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const dto = { name: 'Chess Club' } as any;
      expect(() => controller.createActivity(dto, mockReqNoTenant)).toThrow(
        ForbiddenException,
      );
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('findAllActivities', () => {
    it('should call service.findAllActivities with tenant, query, page, and limit from a single @Query() DTO', () => {
      mockActivitiesService.findAllActivities.mockResolvedValue([]);
      // page/limit now live on the SAME merged DTO as the filters — proves the
      // two-@Query() split that 400'd under forbidNonWhitelisted is gone.
      const query = { category: 'sports', page: 2, limit: 10 } as any;
      const result = controller.findAllActivities(mockReq, query);
      expect(mockActivitiesService.findAllActivities).toHaveBeenCalledWith(
        'tenant-1',
        query,
        2,
        10,
        'user-1',
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  describe('findActivity', () => {
    it('should call service.findActivityById with id and tenant', () => {
      mockActivitiesService.findActivityById.mockResolvedValue({ id: 'act-1' });
      const result = controller.findActivity('act-1', mockReq);
      expect(mockActivitiesService.findActivityById).toHaveBeenCalledWith(
        'act-1',
        'tenant-1',
        'user-1',
      );
      return expect(result).resolves.toEqual({ id: 'act-1' });
    });
  });

  describe('updateActivity', () => {
    it('should call service.updateActivity with id, tenant, and dto', () => {
      const dto = { name: 'Updated Club' } as any;
      mockActivitiesService.updateActivity.mockResolvedValue({
        id: 'act-1',
        name: 'Updated Club',
      });
      const result = controller.updateActivity('act-1', dto, mockReq);
      expect(mockActivitiesService.updateActivity).toHaveBeenCalledWith(
        'act-1',
        'tenant-1',
        'user-1',
        expect.objectContaining({ name: 'Updated Club' }),
      );
      return expect(result).resolves.toEqual({
        id: 'act-1',
        name: 'Updated Club',
      });
    });
  });

  describe('deleteActivity', () => {
    it('should call service.deleteActivity with id and tenant', () => {
      mockActivitiesService.deleteActivity.mockResolvedValue({ deleted: true });
      const result = controller.deleteActivity('act-1', mockReq);
      expect(mockActivitiesService.deleteActivity).toHaveBeenCalledWith(
        'act-1',
        'tenant-1',
        'user-1',
      );
      return expect(result).resolves.toEqual({ deleted: true });
    });
  });

  // ── Participation ───────────────────────────────────────────────────

  describe('enrollStudent', () => {
    it('should call service.enrollStudent with dto enriched with activityId and tenantId', () => {
      const dto = { student_id: 's-1' } as any;
      mockActivitiesService.enrollStudent.mockResolvedValue({ id: 'part-1' });
      const result = controller.enrollStudent('act-1', dto, mockReq);
      expect(mockActivitiesService.enrollStudent).toHaveBeenCalledWith(
        expect.objectContaining({
          student_id: 's-1',
          activityId: 'act-1',
          tenantId: 'tenant-1',
        }),
      );
      return expect(result).resolves.toEqual({ id: 'part-1' });
    });
  });

  describe('unenrollStudent', () => {
    it('should call service.unenrollStudent with id and tenant', () => {
      mockActivitiesService.unenrollStudent.mockResolvedValue({
        removed: true,
      });
      const result = controller.unenrollStudent('part-1', mockReq);
      expect(mockActivitiesService.unenrollStudent).toHaveBeenCalledWith(
        'part-1',
        'tenant-1',
        'user-1',
      );
      return expect(result).resolves.toEqual({ removed: true });
    });
  });

  describe('updateParticipation', () => {
    it('should call service.updateParticipation with id, tenant, and dto', () => {
      const dto = { role: 'captain' } as any;
      mockActivitiesService.updateParticipation.mockResolvedValue({
        updated: true,
      });
      const result = controller.updateParticipation('part-1', dto, mockReq);
      expect(mockActivitiesService.updateParticipation).toHaveBeenCalledWith(
        'part-1',
        'tenant-1',
        expect.objectContaining({ role: 'captain' }),
        'user-1',
      );
      return expect(result).resolves.toEqual({ updated: true });
    });
  });

  describe('findParticipation', () => {
    it('should call service.findParticipation with tenant and query', () => {
      const query = { activityId: 'act-1' } as any;
      mockActivitiesService.findParticipation.mockResolvedValue([]);
      const result = controller.findParticipation(mockReq, query);
      expect(mockActivitiesService.findParticipation).toHaveBeenCalledWith(
        'tenant-1',
        query,
        'user-1',
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  // ── Sessions ────────────────────────────────────────────────────────

  describe('createSession', () => {
    it('should call service.createSession with dto enriched with activity_id and tenant_id', () => {
      const dto = { date: '2026-04-10', location: 'Field A' } as any;
      mockActivitiesService.createSession.mockResolvedValue({ id: 'sess-1' });
      const result = controller.createSession('act-1', dto, mockReq);
      expect(mockActivitiesService.createSession).toHaveBeenCalledWith(
        expect.objectContaining({
          activity_id: 'act-1',
          tenant_id: 'tenant-1',
        }),
        'user-1',
      );
      return expect(result).resolves.toEqual({ id: 'sess-1' });
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const dto = { date: '2026-04-10' } as any;
      expect(() =>
        controller.createSession('act-1', dto, mockReqNoTenant),
      ).toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('findSessions', () => {
    it('should call service.findSessions with tenant and parsed query', () => {
      const query = { activityId: 'act-1', upcoming: 'true' } as any;
      mockActivitiesService.findSessions.mockResolvedValue([]);
      const result = controller.findSessions(mockReq, query);
      expect(mockActivitiesService.findSessions).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({
          activityId: 'act-1',
          upcoming: true,
        }),
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  describe('updateSession', () => {
    it('should call service.updateSession with id, tenant, and dto', () => {
      const dto = { location: 'Field B' } as any;
      mockActivitiesService.updateSession.mockResolvedValue({ updated: true });
      const result = controller.updateSession('sess-1', dto, mockReq);
      expect(mockActivitiesService.updateSession).toHaveBeenCalledWith(
        'sess-1',
        'tenant-1',
        'user-1',
        expect.objectContaining({ location: 'Field B' }),
      );
      return expect(result).resolves.toEqual({ updated: true });
    });
  });

  describe('cancelSession', () => {
    it('should call service.cancelSession with id, tenant, and reason', () => {
      const dto = { reason: 'Rain' } as any;
      mockActivitiesService.cancelSession.mockResolvedValue({
        cancelled: true,
      });
      const result = controller.cancelSession('sess-1', dto, mockReq);
      expect(mockActivitiesService.cancelSession).toHaveBeenCalledWith(
        'sess-1',
        'tenant-1',
        'user-1',
        'Rain',
      );
      return expect(result).resolves.toEqual({ cancelled: true });
    });
  });

  describe('recordSessionAttendance', () => {
    it('should call service.recordSessionAttendance with id, tenant, and attendees', () => {
      const dto = { attendees: [{ student_id: 's-1', present: true }] } as any;
      mockActivitiesService.recordSessionAttendance.mockResolvedValue({
        recorded: true,
      });
      const result = controller.recordSessionAttendance('sess-1', dto, mockReq);
      expect(
        mockActivitiesService.recordSessionAttendance,
      ).toHaveBeenCalledWith('sess-1', 'tenant-1', 'user-1', dto.attendees);
      return expect(result).resolves.toEqual({ recorded: true });
    });
  });

  // ── Houses ──────────────────────────────────────────────────────────

  describe('findHouses', () => {
    it('should call service.findHouses with tenant', () => {
      mockActivitiesService.findHouses.mockResolvedValue([]);
      const result = controller.findHouses(mockReq);
      expect(mockActivitiesService.findHouses).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
        'user-1',
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  describe('createHouse', () => {
    it('should call service.createHouse with dto enriched with tenant_id', () => {
      const dto = { name: 'Eagles', color: 'blue' } as any;
      mockActivitiesService.createHouse.mockResolvedValue({ id: 'house-1' });
      const result = controller.createHouse(dto, mockReq);
      expect(mockActivitiesService.createHouse).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Eagles',
          tenant_id: 'tenant-1',
          actor_user_id: 'user-1',
        }),
      );
      return expect(result).resolves.toEqual({ id: 'house-1' });
    });
  });

  describe('updateHouse', () => {
    it('should call service.updateHouse with id, tenant, and dto', () => {
      const dto = { color: 'red' } as any;
      mockActivitiesService.updateHouse.mockResolvedValue({ updated: true });
      const result = controller.updateHouse('house-1', dto, mockReq);
      expect(mockActivitiesService.updateHouse).toHaveBeenCalledWith(
        'house-1',
        'tenant-1',
        expect.objectContaining({ color: 'red' }),
        'user-1',
      );
      return expect(result).resolves.toEqual({ updated: true });
    });
  });

  describe('assignStudentToHouse', () => {
    it('should call service.assignStudentToHouse with dto enriched with tenantId', () => {
      const dto = {
        student_id: 's-1',
        house_id: 'house-1',
        academic_year_id: 'ay-1',
      } as any;
      mockActivitiesService.assignStudentToHouse.mockResolvedValue({
        assigned: true,
      });
      const result = controller.assignStudentToHouse(dto, mockReq);
      expect(mockActivitiesService.assignStudentToHouse).toHaveBeenCalledWith(
        expect.objectContaining({ student_id: 's-1', tenantId: 'tenant-1' }),
      );
      return expect(result).resolves.toEqual({ assigned: true });
    });
  });

  // ── House Points ────────────────────────────────────────────────────

  describe('awardHousePoints', () => {
    it('should call service.awardHousePoints with enriched payload', () => {
      const dto = {
        studentId: 's-1',
        points: 10,
        reason: 'Good work',
        category: 'academic',
      } as any;
      mockActivitiesService.awardHousePoints.mockResolvedValue({ id: 'hp-1' });
      const result = controller.awardHousePoints('house-1', dto, mockReq);
      expect(mockActivitiesService.awardHousePoints).toHaveBeenCalledWith(
        expect.objectContaining({
          house_id: 'house-1',
          student_id: 's-1',
          points: 10,
          awarded_by: 'user-1',
          tenant_id: 'tenant-1',
        }),
      );
      return expect(result).resolves.toEqual({ id: 'hp-1' });
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const dto = { points: 10 } as any;
      expect(() =>
        controller.awardHousePoints('house-1', dto, mockReqNoTenant),
      ).toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('deductHousePoints', () => {
    it('should call service.deductHousePoints with enriched payload', () => {
      const dto = {
        studentId: 's-1',
        points: 5,
        reason: 'Late',
        category: 'discipline',
      } as any;
      mockActivitiesService.deductHousePoints.mockResolvedValue({ id: 'hp-2' });
      const result = controller.deductHousePoints('house-1', dto, mockReq);
      expect(mockActivitiesService.deductHousePoints).toHaveBeenCalledWith(
        expect.objectContaining({
          house_id: 'house-1',
          points: 5,
          awarded_by: 'user-1',
          tenant_id: 'tenant-1',
        }),
      );
      return expect(result).resolves.toEqual({ id: 'hp-2' });
    });
  });

  describe('getLeaderboard', () => {
    it('should call service.getHousePointsLeaderboard with tenant and optional academicYearId', () => {
      mockActivitiesService.getHousePointsLeaderboard.mockResolvedValue([]);
      const result = controller.getLeaderboard(mockReq, 'ay-1');
      expect(
        mockActivitiesService.getHousePointsLeaderboard,
      ).toHaveBeenCalledWith('tenant-1', 'user-1', 'ay-1');
      return expect(result).resolves.toEqual([]);
    });
  });

  describe('getPointsHistory', () => {
    it('should call service.getHousePointsHistory with houseId and tenant', () => {
      mockActivitiesService.getHousePointsHistory.mockResolvedValue([]);
      const result = controller.getPointsHistory('house-1', mockReq);
      expect(mockActivitiesService.getHousePointsHistory).toHaveBeenCalledWith(
        'house-1',
        'tenant-1',
        'user-1',
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  // ── Student Activities ──────────────────────────────────────────────

  describe('getStudentActivities', () => {
    it('should call service.getStudentActivities with studentId and tenant', () => {
      mockActivitiesService.getStudentActivities.mockResolvedValue([]);
      const result = controller.getStudentActivities('s-1', mockReq);
      expect(mockActivitiesService.getStudentActivities).toHaveBeenCalledWith(
        's-1',
        'tenant-1',
        'user-1',
      );
      return expect(result).resolves.toEqual([]);
    });

    // R-IDOR: this read is role-gated to PARENT/STUDENT and returns a single
    // student's activities by :studentId. Without ParentChildGuard a parent
    // could pass any same-tenant student's UUID. Assert the guard is wired.
    it('is guarded by ParentChildGuard', () => {
      const guards =
        (Reflect.getMetadata(
          '__guards__',
          ActivitiesSportsController.prototype.getStudentActivities,
        ) as unknown[] | undefined) ?? [];
      expect(guards).toContain(ParentChildGuard);
    });
  });

  // ── Stats ───────────────────────────────────────────────────────────

  describe('getStats', () => {
    it('should call service.getActivitiesStats with tenant', () => {
      mockActivitiesService.getActivitiesStats.mockResolvedValue({ total: 10 });
      const result = controller.getStats(mockReq);
      expect(mockActivitiesService.getActivitiesStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
      return expect(result).resolves.toEqual({ total: 10 });
    });
  });

  // ── Sports ──────────────────────────────────────────────────────────

  describe('getSportsStats', () => {
    it('should call service.getSportsStats with tenant', () => {
      mockActivitiesService.getSportsStats.mockResolvedValue({});
      const result = controller.getSportsStats(mockReq);
      expect(mockActivitiesService.getSportsStats).toHaveBeenCalledWith(
        'tenant-1',
      );
      return expect(result).resolves.toEqual({});
    });
  });

  describe('getSportsTeams', () => {
    it('should call service.getSportsTeams with tenant', () => {
      mockActivitiesService.getSportsTeams.mockResolvedValue([]);
      const result = controller.getSportsTeams(mockReq);
      expect(mockActivitiesService.getSportsTeams).toHaveBeenCalledWith(
        'tenant-1',
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  describe('createSportsTeam', () => {
    it('should call service.createSportsTeam with tenant and dto', () => {
      const dto = { name: 'Football A' } as any;
      mockActivitiesService.createSportsTeam.mockResolvedValue({
        id: 'team-1',
      });
      const result = controller.createSportsTeam(dto, mockReq);
      expect(mockActivitiesService.createSportsTeam).toHaveBeenCalledWith(
        'tenant-1',
        dto,
      );
      return expect(result).resolves.toEqual({ id: 'team-1' });
    });
  });

  describe('getSportsEvents', () => {
    it('should call service.getSportsEvents with tenant and parsed query', () => {
      const query = { upcoming: 'true', limit: '5' } as any;
      mockActivitiesService.getSportsEvents.mockResolvedValue([]);
      const result = controller.getSportsEvents(mockReq, query);
      expect(mockActivitiesService.getSportsEvents).toHaveBeenCalledWith(
        'tenant-1',
        { upcoming: true, limit: 5 },
      );
      return expect(result).resolves.toEqual([]);
    });

    it('should default limit to 15 when not provided', () => {
      const query = { upcoming: 'false' } as any;
      mockActivitiesService.getSportsEvents.mockResolvedValue([]);
      controller.getSportsEvents(mockReq, query);
      expect(mockActivitiesService.getSportsEvents).toHaveBeenCalledWith(
        'tenant-1',
        { upcoming: false, limit: 15 },
      );
    });
  });

  describe('createSportsEvent', () => {
    it('should call service.createSportsEvent with tenant and dto', () => {
      const dto = { name: 'Inter-school tournament' } as any;
      mockActivitiesService.createSportsEvent.mockResolvedValue({
        id: 'event-1',
      });
      const result = controller.createSportsEvent(dto, mockReq);
      expect(mockActivitiesService.createSportsEvent).toHaveBeenCalledWith(
        'tenant-1',
        dto,
      );
      return expect(result).resolves.toEqual({ id: 'event-1' });
    });
  });

  describe('updateSportsEvent', () => {
    it('should call service.updateSportsEvent with id, tenant, and dto', () => {
      const dto = { score: '2-1' } as any;
      mockActivitiesService.updateSportsEvent.mockResolvedValue({
        updated: true,
      });
      const result = controller.updateSportsEvent('event-1', dto, mockReq);
      expect(mockActivitiesService.updateSportsEvent).toHaveBeenCalledWith(
        'event-1',
        'tenant-1',
        dto,
      );
      return expect(result).resolves.toEqual({ updated: true });
    });
  });

  describe('createSportsEvent', () => {
    it('should delegate to service', async () => {
      mockActivitiesService.createSportsEvent.mockResolvedValue({ id: 'ev1' });
      const reqLocal = {
        user: { tenant_id: 'tenant-1' },
        organizationScope: tenantWideScope,
      };
      const dto = { name: 'Track Meet' };
      await controller.createSportsEvent(dto, reqLocal);
      expect(mockActivitiesService.createSportsEvent).toHaveBeenCalledWith(
        'tenant-1',
        dto,
      );
    });
  });

  describe('session attendance', () => {
    it('delegates the exact session attendance payload', async () => {
      mockActivitiesService.recordSessionAttendance.mockResolvedValue({
        recorded: true,
      });
      const dto = { attendees: [] } as any;

      await expect(
        controller.recordSessionAttendance('a1', dto, {
          user: { sub: 'u1', tenant_id: 't1' },
        } as any),
      ).resolves.toEqual({ recorded: true });
      expect(
        mockActivitiesService.recordSessionAttendance,
      ).toHaveBeenCalledWith('a1', 't1', 'u1', dto.attendees);
    });
  });
  describe('activity budget', () => {
    it('does not advertise a controller method that no routed surface owns', () => {
      expect(
        (controller as unknown as Record<string, unknown>).getActivityBudget,
      ).toBeUndefined();
    });
  });

  // ── Coverage: lines 270, 340 (empty tenant guards) ────────────────
  describe('createHouse (no tenant)', () => {
    it('should throw BadRequestException when tenant_id is empty (line 270)', () => {
      expect(() =>
        controller.createHouse({ name: 'H' } as any, mockReqNoTenant),
      ).toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('deductHousePoints (no tenant)', () => {
    it('should throw BadRequestException when tenant_id is empty (line 340)', () => {
      expect(() =>
        controller.deductHousePoints(
          'house-1',
          { studentId: 's-1', points: 5, reason: 'test', category: 'c' } as any,
          mockReqNoTenant,
        ),
      ).toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  // ========== Branch coverage: ?? falsy paths and ternary coverage ==========
  describe('branch coverage — missing tenant_id / sub triggers ?? falsy path', () => {
    const reqNoTenant = {
      user: { sub: 'u1' },
      organizationScope: tenantWideScope,
    } as any;
    const reqNoSub = {
      user: { tenant_id: 't1' },
      organizationScope: tenantWideScope,
    } as any;
    const _reqEmpty = {
      user: {},
      organizationScope: tenantWideScope,
    } as any;

    // findAllActivities — missing tenant_id is refused + query.page ?? 1, query.limit ?? 25
    it('findAllActivities with missing tenant_id and no pagination defaults', async () => {
      mockActivitiesService.findAllActivities.mockReturnValue([]);
      await expect(
        (async () => controller.findAllActivities(reqNoTenant, {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('findAllActivities with explicit pagination', async () => {
      mockActivitiesService.findAllActivities.mockReturnValue([]);
      const query = { page: 3, limit: 50 } as any;
      await expect(
        (async () => controller.findAllActivities(reqNoTenant, query))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // findActivity — missing tenant_id is refused
    it('findActivity with missing tenant_id', async () => {
      await expect(
        (async () => controller.findActivity('id1', reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // updateActivity — missing tenant_id is refused
    it('updateActivity with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.updateActivity('id1', {} as never, reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // deleteActivity — missing tenant_id is refused
    it('deleteActivity with missing tenant_id', async () => {
      await expect(
        (async () => controller.deleteActivity('id1', reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // enrollStudent — missing tenant_id is refused
    it('enrollStudent with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.enrollStudent(
            'act1',
            { studentId: 's1' } as never,
            reqNoTenant,
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // unenrollStudent — missing tenant_id is refused
    it('unenrollStudent with missing tenant_id', async () => {
      await expect(
        (async () => controller.unenrollStudent('id1', reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // updateParticipation — missing tenant_id is refused
    it('updateParticipation with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.updateParticipation('id1', {} as never, reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // findParticipation — missing tenant_id is refused
    it('findParticipation with missing tenant_id', async () => {
      await expect(
        (async () => controller.findParticipation(reqNoTenant, {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // createSession — missing tenant_id is refused → throws
    it('createSession with missing tenant_id should throw', () => {
      expect(() =>
        controller.createSession('act1', {} as any, reqNoTenant),
      ).toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // findSessions — missing tenant_id is refused + ternaries on fromDate/toDate/upcoming
    it('findSessions with missing tenant_id and no dates', async () => {
      await expect(
        (async () => controller.findSessions(reqNoTenant, {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('findSessions with dates and upcoming=true', () => {
      controller.findSessions(mockReq, {
        fromDate: '2024-01-01',
        toDate: '2024-12-31',
        upcoming: 'true',
      } as any);
      expect(mockActivitiesService.findSessions).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
          upcoming: true,
        }),
      );
    });

    // updateSession — missing tenant_id is refused
    it('updateSession with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.updateSession('id1', {} as never, reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // cancelSession — missing tenant_id is refused
    it('cancelSession with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.cancelSession(
            'id1',
            { reason: 'rain' } as never,
            reqNoTenant,
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // recordSessionAttendance — missing tenant_id is refused
    it('recordSessionAttendance with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.recordSessionAttendance(
            'id1',
            { attendees: [] } as never,
            reqNoTenant,
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // findHouses — missing tenant_id is refused
    it('findHouses with missing tenant_id', async () => {
      await expect(
        (async () => controller.findHouses(reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // updateHouse — missing tenant_id is refused
    it('updateHouse with missing tenant_id', async () => {
      await expect(
        (async () => controller.updateHouse('id1', {} as never, reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // assignStudentToHouse — missing tenant_id is refused
    it('assignStudentToHouse with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.assignStudentToHouse(
            { studentId: 's1', houseId: 'h1' } as never,
            reqNoTenant,
          ))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // awardHousePoints — missing tenant_id is refused AND missing sub is refused → throws
    it('awardHousePoints with missing tenant_id should throw', () => {
      expect(() =>
        controller.awardHousePoints(
          'h1',
          { studentId: 's1', points: 5, reason: 'r', category: 'c' } as any,
          reqNoTenant,
        ),
      ).toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // awardHousePoints — missing sub is refused (has tenant but no sub)
    it('awardHousePoints with missing sub', async () => {
      mockActivitiesService.awardHousePoints.mockReturnValue({});
      await expect(
        (async () =>
          controller.awardHousePoints(
            'h1',
            { studentId: 's1', points: 5, reason: 'r', category: 'c' } as never,
            reqNoSub,
          ))(),
      ).rejects.toThrow(UnauthorizedException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // getLeaderboard — missing tenant_id is refused + optional academicYearId
    it('getLeaderboard with missing tenant_id', async () => {
      await expect(
        (async () => controller.getLeaderboard(reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('getLeaderboard with academicYearId', () => {
      controller.getLeaderboard(mockReq, 'ay1');
      expect(
        mockActivitiesService.getHousePointsLeaderboard,
      ).toHaveBeenCalledWith('tenant-1', 'user-1', 'ay1');
    });

    // getPointsHistory — missing tenant_id is refused
    it('getPointsHistory with missing tenant_id', async () => {
      await expect(
        (async () => controller.getPointsHistory('h1', reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // getStudentActivities — missing tenant_id is refused
    it('getStudentActivities with missing tenant_id', async () => {
      await expect(
        (async () => controller.getStudentActivities('s1', reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // getStats — missing tenant_id is refused
    it('getStats with missing tenant_id', async () => {
      await expect(
        (async () => controller.getStats(reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // getSportsStats — missing tenant_id is refused
    it('getSportsStats with missing tenant_id', async () => {
      await expect(
        (async () => controller.getSportsStats(reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // getSportsTeams — missing tenant_id is refused
    it('getSportsTeams with missing tenant_id', async () => {
      await expect(
        (async () => controller.getSportsTeams(reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // createSportsTeam — missing tenant_id is refused
    it('createSportsTeam with missing tenant_id', async () => {
      await expect(
        (async () => controller.createSportsTeam({} as never, reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // getSportsEvents — missing tenant_id is refused + ternaries on upcoming and limit
    it('getSportsEvents with missing tenant_id and no query params', async () => {
      await expect(
        (async () => controller.getSportsEvents(reqNoTenant, {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('getSportsEvents with upcoming=true and limit=30', () => {
      controller.getSportsEvents(mockReq, {
        upcoming: 'true',
        limit: '30',
      } as any);
      expect(mockActivitiesService.getSportsEvents).toHaveBeenCalledWith(
        'tenant-1',
        { upcoming: true, limit: 30 },
      );
    });

    // createSportsEvent — missing tenant_id is refused
    it('createSportsEvent with missing tenant_id', async () => {
      await expect(
        (async () => controller.createSportsEvent({} as never, reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    // updateSportsEvent — missing tenant_id is refused
    it('updateSportsEvent with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.updateSportsEvent('ev1', {} as never, reqNoTenant))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockActivitiesService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  // ========== BOTH-BRANCH COVERAGE ==========
  describe('both-branch coverage for ?? and ?: operators', () => {
    // ── findSessions: fromDate/toDate ternaries ──
    it('findSessions with fromDate and toDate creates Date objects', () => {
      controller.findSessions(mockReq, {
        activityId: 'a1',
        fromDate: '2026-01-01',
        toDate: '2026-12-31',
      } as any);
      expect(mockActivitiesService.findSessions).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
      );
    });

    it('findSessions without fromDate and toDate passes undefined', () => {
      controller.findSessions(mockReq, { activityId: 'a1' } as any);
      expect(mockActivitiesService.findSessions).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({
          fromDate: undefined,
          toDate: undefined,
        }),
      );
    });

    it('findSessions with only fromDate', () => {
      controller.findSessions(mockReq, {
        activityId: 'a1',
        fromDate: '2026-06-01',
      } as any);
      expect(mockActivitiesService.findSessions).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: undefined,
        }),
      );
    });

    it('findSessions with only toDate', () => {
      controller.findSessions(mockReq, {
        activityId: 'a1',
        toDate: '2026-06-01',
      } as any);
      expect(mockActivitiesService.findSessions).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({
          fromDate: undefined,
          toDate: expect.any(Date),
        }),
      );
    });

    // ── findSessions: upcoming === 'true' vs other ──
    it('findSessions with upcoming=true', () => {
      controller.findSessions(mockReq, { upcoming: 'true' } as any);
      expect(mockActivitiesService.findSessions).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({ upcoming: true }),
      );
    });

    it('findSessions with upcoming=false', () => {
      controller.findSessions(mockReq, { upcoming: 'false' } as any);
      expect(mockActivitiesService.findSessions).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({ upcoming: false }),
      );
    });

    it('findSessions without upcoming', () => {
      controller.findSessions(mockReq, {} as any);
      expect(mockActivitiesService.findSessions).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({ upcoming: false }),
      );
    });

    // ── getSportsEvents: upcoming and limit ternaries ──
    it('getSportsEvents with upcoming=false string', () => {
      controller.getSportsEvents(mockReq, { upcoming: 'false' } as any);
      expect(mockActivitiesService.getSportsEvents).toHaveBeenCalledWith(
        'tenant-1',
        { upcoming: false, limit: 15 },
      );
    });

    it('getSportsEvents with limit=0 (falsy)', async () => {
      // Feature 79 FR-014: the bound DTO refuses a non-positive or empty limit
      // before the handler, so an absent limit is the only defaulting case.
      for (const limit of ['', '0']) {
        const errors = await validate(
          plainToInstance(SportsEventsQueryDto, { limit }),
        );
        expect(errors.map((e) => e.property)).toContain('limit');
      }
      controller.getSportsEvents(mockReq, {} as any);
      expect(mockActivitiesService.getSportsEvents).toHaveBeenCalledWith(
        'tenant-1',
        { upcoming: false, limit: 15 },
      );
    });

    it('getSportsEvents with limit=10', () => {
      controller.getSportsEvents(mockReq, { limit: '10' } as any);
      expect(mockActivitiesService.getSportsEvents).toHaveBeenCalledWith(
        'tenant-1',
        { upcoming: false, limit: 10 },
      );
    });

    // ── findAllActivities: pagination ?? defaults ──
    it('findAllActivities with page and limit present', () => {
      const query = { page: 2, limit: 10 } as any;
      controller.findAllActivities(mockReq, query);
      expect(mockActivitiesService.findAllActivities).toHaveBeenCalledWith(
        'tenant-1',
        query,
        2,
        10,
        'user-1',
      );
    });

    it('findAllActivities with page=undefined and limit=undefined uses defaults', () => {
      controller.findAllActivities(mockReq, {} as any);
      expect(mockActivitiesService.findAllActivities).toHaveBeenCalledWith(
        'tenant-1',
        {},
        1,
        25,
        'user-1',
      );
    });

    // ── awardHousePoints: sub present ──
    it('awardHousePoints with sub present', () => {
      controller.awardHousePoints(
        'h1',
        {
          studentId: 's1',
          points: 5,
          reason: 'good',
          category: 'academic',
        } as any,
        mockReq,
      );
      expect(mockActivitiesService.awardHousePoints).toHaveBeenCalledWith(
        expect.objectContaining({
          awarded_by: 'user-1',
          tenant_id: 'tenant-1',
        }),
      );
    });

    // ── deductHousePoints: sub present ──
    it('deductHousePoints with sub present', () => {
      controller.deductHousePoints(
        'h1',
        {
          studentId: 's1',
          points: 3,
          reason: 'late',
          category: 'discipline',
        } as any,
        mockReq,
      );
      expect(mockActivitiesService.deductHousePoints).toHaveBeenCalledWith(
        expect.objectContaining({
          awarded_by: 'user-1',
          tenant_id: 'tenant-1',
        }),
      );
    });

    // ── getLeaderboard: academicYearId present and absent ──
    it('getLeaderboard with academicYearId', () => {
      controller.getLeaderboard(mockReq, 'ay1');
      expect(
        mockActivitiesService.getHousePointsLeaderboard,
      ).toHaveBeenCalledWith('tenant-1', 'user-1', 'ay1');
    });

    it('getLeaderboard without academicYearId', () => {
      controller.getLeaderboard(mockReq);
      expect(
        mockActivitiesService.getHousePointsLeaderboard,
      ).toHaveBeenCalledWith('tenant-1', 'user-1', undefined);
    });

    // ── tenant_id present paths for all CRUD endpoints ──
    it('createActivity with tenant present succeeds', () => {
      controller.createActivity({ name: 'Chess Club' } as any, mockReq);
      expect(mockActivitiesService.createActivity).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Chess Club', tenant_id: 'tenant-1' }),
      );
    });

    it('findActivity with tenant present', () => {
      controller.findActivity('a1', mockReq);
      expect(mockActivitiesService.findActivityById).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        'user-1',
      );
    });

    it('updateActivity with tenant present', () => {
      controller.updateActivity('a1', {} as any, mockReq);
      expect(mockActivitiesService.updateActivity).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        'user-1',
        expect.anything(),
      );
    });

    it('deleteActivity with tenant present', () => {
      controller.deleteActivity('a1', mockReq);
      expect(mockActivitiesService.deleteActivity).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
        'user-1',
      );
    });

    it('enrollStudent with tenant present', () => {
      controller.enrollStudent('a1', { studentId: 's1' } as any, mockReq);
      expect(mockActivitiesService.enrollStudent).toHaveBeenCalledWith(
        expect.objectContaining({ activityId: 'a1', tenantId: 'tenant-1' }),
      );
    });

    it('unenrollStudent with tenant present', () => {
      controller.unenrollStudent('p1', mockReq);
      expect(mockActivitiesService.unenrollStudent).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
        'user-1',
      );
    });

    it('updateParticipation with tenant present', () => {
      controller.updateParticipation('p1', {} as any, mockReq);
      expect(mockActivitiesService.updateParticipation).toHaveBeenCalledWith(
        'p1',
        'tenant-1',
        expect.anything(),
        'user-1',
      );
    });

    it('findParticipation with tenant present', () => {
      controller.findParticipation(mockReq, {} as any);
      expect(mockActivitiesService.findParticipation).toHaveBeenCalledWith(
        'tenant-1',
        {},
        'user-1',
      );
    });

    it('createSession with tenant present', () => {
      controller.createSession('a1', { date: '2026-01-01' } as any, mockReq);
      expect(mockActivitiesService.createSession).toHaveBeenCalledWith(
        expect.objectContaining({ activity_id: 'a1', tenant_id: 'tenant-1' }),
        'user-1',
      );
    });

    it('updateSession with tenant present', () => {
      controller.updateSession('s1', {} as any, mockReq);
      expect(mockActivitiesService.updateSession).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        'user-1',
        expect.anything(),
      );
    });

    it('cancelSession with tenant present', () => {
      controller.cancelSession('s1', { reason: 'rain' } as any, mockReq);
      expect(mockActivitiesService.cancelSession).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        'user-1',
        'rain',
      );
    });

    it('recordSessionAttendance with tenant present', () => {
      controller.recordSessionAttendance(
        's1',
        { attendees: ['st1'] } as any,
        mockReq,
      );
      expect(
        mockActivitiesService.recordSessionAttendance,
      ).toHaveBeenCalledWith('s1', 'tenant-1', 'user-1', ['st1']);
    });

    it('findHouses with tenant present', () => {
      controller.findHouses(mockReq);
      expect(mockActivitiesService.findHouses).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
        'user-1',
      );
    });

    it('createHouse with tenant present', () => {
      controller.createHouse({ name: 'Eagle' } as any, mockReq);
      expect(mockActivitiesService.createHouse).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Eagle', tenant_id: 'tenant-1' }),
      );
    });

    it('updateHouse with tenant present', () => {
      controller.updateHouse('h1', {} as any, mockReq);
      expect(mockActivitiesService.updateHouse).toHaveBeenCalledWith(
        'h1',
        'tenant-1',
        expect.anything(),
        'user-1',
      );
    });

    it('assignStudentToHouse with tenant present', () => {
      controller.assignStudentToHouse(
        { houseId: 'h1', studentId: 's1' } as any,
        mockReq,
      );
      expect(mockActivitiesService.assignStudentToHouse).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 'tenant-1' }),
      );
    });

    it('getPointsHistory with tenant present', () => {
      controller.getPointsHistory('h1', mockReq);
      expect(mockActivitiesService.getHousePointsHistory).toHaveBeenCalledWith(
        'h1',
        'tenant-1',
        'user-1',
      );
    });

    it('getStudentActivities with tenant present', () => {
      controller.getStudentActivities('s1', mockReq);
      expect(mockActivitiesService.getStudentActivities).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        'user-1',
      );
    });

    it('getStats with tenant present', () => {
      controller.getStats(mockReq);
      expect(mockActivitiesService.getActivitiesStats).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
      );
    });

    it('getSportsStats with tenant present', () => {
      controller.getSportsStats(mockReq);
      expect(mockActivitiesService.getSportsStats).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('getSportsTeams with tenant present', () => {
      controller.getSportsTeams(mockReq);
      expect(mockActivitiesService.getSportsTeams).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('createSportsTeam with tenant present', () => {
      controller.createSportsTeam({} as any, mockReq);
      expect(mockActivitiesService.createSportsTeam).toHaveBeenCalledWith(
        'tenant-1',
        {},
      );
    });

    it('createSportsEvent with tenant present', () => {
      controller.createSportsEvent({} as any, mockReq);
      expect(mockActivitiesService.createSportsEvent).toHaveBeenCalledWith(
        'tenant-1',
        {},
      );
    });

    it('updateSportsEvent with tenant present', () => {
      controller.updateSportsEvent('ev1', {} as any, mockReq);
      expect(mockActivitiesService.updateSportsEvent).toHaveBeenCalledWith(
        'ev1',
        'tenant-1',
        {},
      );
    });
  });

  // A request with no user, or with an empty tenant/actor, must be refused
  // before any service (and so any Prisma query) runs: a missing tenant
  // predicate on a service_role query would cross tenants.
  async function expectRefusedWithoutServiceCall(
    invoke: () => unknown,
    refusal:
      | typeof ForbiddenException
      | typeof UnauthorizedException = ForbiddenException,
  ): Promise<void> {
    await expect((async () => invoke())()).rejects.toThrow(refusal);
    for (const fn of Object.values(mockActivitiesService)) {
      expect(fn).not.toHaveBeenCalled();
    }
  }

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('createActivity — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createActivity({} as any, {} as any),
    );
  });

  it('createActivity — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createActivity(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('findAllActivities — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAllActivities({} as any, {} as any),
    );
  });

  it('findAllActivities — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAllActivities(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        {} as any,
      ),
    );
  });

  it('findActivity — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findActivity(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      ),
    );
  });

  it('findActivity — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findActivity('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('updateActivity — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateActivity(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('updateActivity — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateActivity(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('deleteActivity — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.deleteActivity(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      ),
    );
  });

  it('deleteActivity — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.deleteActivity('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('enrollStudent — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.enrollStudent(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('enrollStudent — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.enrollStudent(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('unenrollStudent — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.unenrollStudent(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      ),
    );
  });

  it('unenrollStudent — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.unenrollStudent('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('updateParticipation — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateParticipation(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('updateParticipation — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateParticipation(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('findParticipation — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findParticipation({} as any, {} as any),
    );
  });

  it('findParticipation — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findParticipation(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        {} as any,
      ),
    );
  });

  it('createSession — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createSession(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('createSession — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createSession(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('findSessions — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSessions({} as any, {} as any),
    );
  });

  it('findSessions — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSessions(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        {} as any,
      ),
    );
  });

  it('updateSession — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateSession(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('updateSession — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateSession(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('cancelSession — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.cancelSession(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('cancelSession — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.cancelSession(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('recordSessionAttendance — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.recordSessionAttendance(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('recordSessionAttendance — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.recordSessionAttendance(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('findHouses — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findHouses({} as any),
    );
  });

  it('findHouses — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findHouses({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('createHouse — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createHouse({} as any, {} as any),
    );
  });

  it('createHouse — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createHouse(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('updateHouse — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateHouse(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('updateHouse — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateHouse(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('assignStudentToHouse — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.assignStudentToHouse({} as any, {} as any),
    );
  });

  it('assignStudentToHouse — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.assignStudentToHouse(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('awardHousePoints — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.awardHousePoints(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('awardHousePoints — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.awardHousePoints(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('deductHousePoints — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.deductHousePoints(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('deductHousePoints — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.deductHousePoints(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('getLeaderboard — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getLeaderboard({} as any, undefined as any),
    );
  });

  it('getLeaderboard — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getLeaderboard(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        undefined as any,
      ),
    );
  });

  it('getPointsHistory — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getPointsHistory(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      ),
    );
  });

  it('getPointsHistory — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getPointsHistory('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('getStudentActivities — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getStudentActivities(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      ),
    );
  });

  it('getStudentActivities — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getStudentActivities('00000000-0000-0000-0000-000000000001', {
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('getStats — user absent', async () => {
    await expectRefusedWithoutServiceCall(() => controller.getStats({} as any));
  });

  it('getStats — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getStats({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('getSportsStats — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getSportsStats({} as any),
    );
  });

  it('getSportsStats — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getSportsStats({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('getSportsTeams — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getSportsTeams({} as any),
    );
  });

  it('getSportsTeams — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getSportsTeams({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('createSportsTeam — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createSportsTeam({} as any, {} as any),
    );
  });

  it('createSportsTeam — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createSportsTeam(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('getSportsEvents — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getSportsEvents({} as any, {} as any),
    );
  });

  it('getSportsEvents — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getSportsEvents(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        {} as any,
      ),
    );
  });

  it('createSportsEvent — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createSportsEvent({} as any, {} as any),
    );
  });

  it('createSportsEvent — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.createSportsEvent(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('updateSportsEvent — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateSportsEvent(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        {} as any,
      ),
    );
  });

  it('updateSportsEvent — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.updateSportsEvent(
        '00000000-0000-0000-0000-000000000001',
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  // ========== NULL-USER BRANCH COVERAGE ==========
  // Tests with {} as any hit req.user?.x where user is undefined (?. falsy arm)
  // Tests with an empty user hit requireActorId/requireTenantId with undefined identity (refused)
  describe('null-user branch coverage — ?. and ?? falsy arms', () => {
    it('createActivity with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createActivity({} as any, {} as any),
      );
    });
    it('createActivity with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createActivity({} as any, { user: {} } as any),
      );
    });
    it('findAllActivities with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findAllActivities({} as any, {} as any),
      );
    });
    it('findAllActivities with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findAllActivities({ user: {} } as any, {} as any),
      );
    });
    it('findActivity with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findActivity('id', {} as any),
      );
    });
    it('findActivity with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findActivity('id', { user: {} } as any),
      );
    });
    it('updateActivity with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateActivity('id', {} as any, {} as any),
      );
    });
    it('updateActivity with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateActivity('id', {} as any, { user: {} } as any),
      );
    });
    it('deleteActivity with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deleteActivity('id', {} as any),
      );
    });
    it('deleteActivity with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deleteActivity('id', { user: {} } as any),
      );
    });
    it('enrollStudent with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.enrollStudent('aid', {} as any, {} as any),
      );
    });
    it('enrollStudent with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.enrollStudent('aid', {} as any, { user: {} } as any),
      );
    });
    it('unenrollStudent with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.unenrollStudent('id', {} as any),
      );
    });
    it('unenrollStudent with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.unenrollStudent('id', { user: {} } as any),
      );
    });
    it('updateParticipation with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateParticipation('id', {} as any, {} as any),
      );
    });
    it('updateParticipation with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateParticipation('id', {} as any, { user: {} } as any),
      );
    });
    it('findParticipation with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findParticipation({} as any, {} as any),
      );
    });
    it('findParticipation with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findParticipation({ user: {} } as any, {} as any),
      );
    });
    it('createSession with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createSession('aid', {} as any, {} as any),
      );
    });
    it('createSession with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createSession('aid', {} as any, { user: {} } as any),
      );
    });
    it('findSessions with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findSessions({} as any, {} as any),
      );
    });
    it('findSessions with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findSessions({ user: {} } as any, {} as any),
      );
    });
    it('updateSession with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateSession('id', {} as any, {} as any),
      );
    });
    it('updateSession with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateSession('id', {} as any, { user: {} } as any),
      );
    });
    it('cancelSession with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.cancelSession('id', {} as any, {} as any),
      );
    });
    it('cancelSession with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.cancelSession('id', {} as any, { user: {} } as any),
      );
    });
    it('recordSessionAttendance with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.recordSessionAttendance('id', {} as any, {} as any),
      );
    });
    it('recordSessionAttendance with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.recordSessionAttendance(
          'id',
          {} as any,
          { user: {} } as any,
        ),
      );
    });
    it('findHouses with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findHouses({} as any),
      );
    });
    it('findHouses with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findHouses({ user: {} } as any),
      );
    });
    it('createHouse with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createHouse({} as any, {} as any),
      );
    });
    it('createHouse with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createHouse({} as any, { user: {} } as any),
      );
    });
    it('updateHouse with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateHouse('id', {} as any, {} as any),
      );
    });
    it('updateHouse with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateHouse('id', {} as any, { user: {} } as any),
      );
    });
    it('assignStudentToHouse with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.assignStudentToHouse({} as any, {} as any),
      );
    });
    it('assignStudentToHouse with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.assignStudentToHouse({} as any, { user: {} } as any),
      );
    });
    it('awardHousePoints with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.awardHousePoints('hid', {} as any, {} as any),
      );
    });
    it('awardHousePoints with user but no tenant_id or sub', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.awardHousePoints('hid', {} as any, { user: {} } as any),
      );
    });
    it('deductHousePoints with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deductHousePoints('hid', {} as any, {} as any),
      );
    });
    it('deductHousePoints with user but no tenant_id or sub', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deductHousePoints('hid', {} as any, { user: {} } as any),
      );
    });
    it('getLeaderboard with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getLeaderboard({} as any),
      );
    });
    it('getLeaderboard with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getLeaderboard({ user: {} } as any),
      );
    });
    it('getPointsHistory with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getPointsHistory('hid', {} as any),
      );
    });
    it('getPointsHistory with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getPointsHistory('hid', { user: {} } as any),
      );
    });
    it('getStudentActivities with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getStudentActivities('sid', {} as any),
      );
    });
    it('getStudentActivities with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getStudentActivities('sid', { user: {} } as any),
      );
    });
    it('getStats with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getStats({} as any),
      );
    });
    it('getStats with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getStats({ user: {} } as any),
      );
    });
    it('getSportsStats with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getSportsStats({} as any),
      );
    });
    it('getSportsStats with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getSportsStats({ user: {} } as any),
      );
    });
    it('getSportsTeams with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getSportsTeams({} as any),
      );
    });
    it('getSportsTeams with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getSportsTeams({ user: {} } as any),
      );
    });
    it('createSportsTeam with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createSportsTeam({} as any, {} as any),
      );
    });
    it('createSportsTeam with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createSportsTeam({} as any, { user: {} } as any),
      );
    });
    it('getSportsEvents with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getSportsEvents({} as any, {} as any),
      );
    });
    it('getSportsEvents with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getSportsEvents({ user: {} } as any, {} as any),
      );
    });
    it('createSportsEvent with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createSportsEvent({} as any, {} as any),
      );
    });
    it('createSportsEvent with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createSportsEvent({} as any, { user: {} } as any),
      );
    });
    it('updateSportsEvent with no user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateSportsEvent('id', {} as any, {} as any),
      );
    });
    it('updateSportsEvent with user but no tenant_id', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateSportsEvent('id', {} as any, { user: {} } as any),
      );
    });
  });
});

/**
 * BPA-ACTIVITIES D4 anchors (features/feature-03-activities.md, Test Coverage
 * Map) for the backend half of the joined journey. Each anchor proves the route
 * contract of one operation on the real controller, guard, leaf-scope resolver,
 * DTO and FR service (over the in-memory store): class guards, operation id,
 * capability, release admission (RELEASE.OPERATION.DISABLED), validation with
 * the production ValidationPipe options (app-setup.ts), and replay binding.
 *
 * Gap recorded, not fixed (implementation is out of this task's write scope):
 * these routes bind replay to the DTO-required body field `intent_id` (FR-009)
 * and declare @EffectCardinality('ZERO_OR_ONE'); they do not use the shared
 * IdempotencyInterceptor / Idempotency-Key header. The anchors therefore prove
 * the intent_id binding and that an Idempotency-Key header alone is refused.
 */
describe('BPA-ACTIVITIES D4', () => {
  const ALLOW = { canActivate: () => true };
  const ACTIVITY_UUID = '22222222-2222-4222-8222-222222222222';
  const LEARNER_UUID = '33333333-3333-4333-8333-333333333333';
  const EVENT_UUID = '44444444-4444-4444-8444-444444444444';
  const PARTICIPATION_UUID = '55555555-5555-4555-8555-555555555555';
  const OTHER_PARTICIPATION_UUID = '66666666-6666-4666-8666-666666666666';
  const ALL_ADMITTED = new Set<ActivityOperationId>([
    'ACTIVITY_EVENT_SCHEDULE',
    'ACTIVITY_PARTICIPATION_RECORD',
    'ACTIVITY_RESULT_RECORD',
  ]);

  function seed() {
    const leaf = {
      tenant_id: D4_SCOPE.tenantId,
      organization_id: D4_SCOPE.organizationId,
    };
    return d4InMemoryActivityStore({
      extra_curricular_activities: [{ id: ACTIVITY_UUID, ...leaf }],
      activity_events: [
        {
          id: EVENT_UUID,
          ...leaf,
          activity_id: ACTIVITY_UUID,
          current_version: 1,
          status: 'scheduled',
        },
      ],
      activity_participation_records: [
        {
          id: PARTICIPATION_UUID,
          ...leaf,
          activity_id: ACTIVITY_UUID,
          learner_id: 'learner-seeded-1',
          period_id: 'term-1',
          status: 'enrolled',
          intent_id: 'seed-intent-1',
        },
        {
          id: OTHER_PARTICIPATION_UUID,
          ...leaf,
          activity_id: ACTIVITY_UUID,
          learner_id: 'learner-seeded-2',
          period_id: 'term-1',
          status: 'enrolled',
          intent_id: 'seed-intent-2',
        },
      ],
    });
  }

  async function routeApp(enabled: ReadonlySet<ActivityOperationId>) {
    const store = seed();
    const facts = d4ProgrammableFacts();
    const grant = { granted: true };
    const grants = {
      grantedOrganizationId: jest.fn(() =>
        Promise.resolve(grant.granted ? D4_SCOPE.organizationId : null),
      ),
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [
        ActivitiesRecordsController,
        ActivitiesEventScheduleController,
        ActivitiesResultsController,
      ],
      providers: [
        ActivityOperationGuard,
        ActivitiesLeafScopeService,
        ActivitiesRecordsService,
        ActivitiesEventsService,
        ActivitiesResultsService,
        ActivitiesResultCorrectionService,
        { provide: PrismaService, useValue: store.prisma },
        { provide: ACTIVITY_FACTS_PORT, useValue: facts.port },
        { provide: ACTIVITY_CAPABILITY_GRANTS, useValue: grants },
        { provide: ACTIVITY_ENABLED_OPERATIONS, useValue: enabled },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(ALLOW)
      .compile();
    const app: INestApplication = moduleRef.createNestApplication();
    app.use((req: { user?: unknown }, _res: unknown, next: () => void) => {
      req.user = { sub: D4_ACTOR, tenant_id: D4_SCOPE.tenantId };
      next();
    });
    // Same options as the global pipe in app-setup.ts.
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    return { app, store, facts, grant, grants };
  }

  function expectRouteMetadata(
    controller: new (...args: never[]) => unknown,
    handlerName: string,
    operation: ActivityOperationId,
    capability: string,
    dto: unknown,
  ) {
    const proto = controller.prototype as Record<string, unknown>;
    const handler = proto[handlerName] as object;
    expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual([
      SupabaseGuard,
      ActivityOperationGuard,
    ]);
    expect(Reflect.getMetadata(ACTIVITY_OPERATION_KEY, handler)).toBe(
      operation,
    );
    expect(Reflect.getMetadata(EFFECT_CARDINALITY_KEY, controller)).toBe(
      'ZERO_OR_ONE',
    );
    expect(Reflect.getMetadata(ROLES_KEY, controller)).toBeUndefined();
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
    expect(ACTIVITY_OPERATION_CAPABILITY[operation]).toBe(capability);
    const paramTypes = Reflect.getMetadata(
      'design:paramtypes',
      controller.prototype as object,
      handlerName,
    ) as unknown[];
    expect(paramTypes).toContain(dto);
    // Shipped profile admits nothing (FIRST_SCHOOL_PORTAL_V1).
    expect(ENABLED_ACTIVITY_OPERATIONS.has(operation)).toBe(false);
  }

  /** Release admission and capability both refuse before any domain write. */
  async function expectAdmissionAndCapability(
    method: 'post' | 'put',
    path: string,
    body: Record<string, unknown>,
    capability: string,
  ) {
    const disabled = await routeApp(ENABLED_ACTIVITY_OPERATIONS);
    const off = await request(disabled.app.getHttpServer())
      [method](path)
      .send(body);
    expect(off.status).toBe(404);
    expect(off.body).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    expect(disabled.grants.grantedOrganizationId).not.toHaveBeenCalled();
    expect(disabled.store.writes).toEqual([]);
    await disabled.app.close();

    const admitted = await routeApp(ALL_ADMITTED);
    admitted.grant.granted = false;
    const denied = await request(admitted.app.getHttpServer())
      [method](path)
      .send(body);
    expect(denied.status).toBe(403);
    expect(denied.body).toMatchObject({
      code: 'ACTIVITY.CAPABILITY.NOT_GRANTED',
    });
    expect(admitted.grants.grantedOrganizationId).toHaveBeenCalledWith(
      D4_SCOPE.tenantId,
      D4_ACTOR,
      capability,
    );
    expect(admitted.store.writes).toEqual([]);
    await admitted.app.close();
  }

  /** Validation refuses before the service: no intent, header-only key, extra field. */
  async function expectValidation(
    method: 'post' | 'put',
    path: string,
    body: Record<string, unknown>,
    smuggled: Record<string, unknown>,
  ) {
    const { app, store } = await routeApp(ALL_ADMITTED);
    const { intent_id: _omitted, ...withoutIntent } = body;
    const headerOnly = await request(app.getHttpServer())
      [method](path)
      .set('Idempotency-Key', 'header-key-1')
      .send(withoutIntent);
    expect(headerOnly.status).toBe(400);
    const smuggledResponse = await request(app.getHttpServer())
      [method](path)
      .send({ ...body, ...smuggled });
    expect(smuggledResponse.status).toBe(400);
    expect(store.writes).toEqual([]);
    await app.close();
  }

  it('BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label', async () => {
    expectRouteMetadata(
      ActivitiesResultsController,
      'recordResult',
      'ACTIVITY_RESULT_RECORD',
      'activity.result.record',
      RecordResultDto,
    );
    const path = `/activities/events/${EVENT_UUID}/results`;
    const body = {
      participation_id: PARTICIPATION_UUID,
      value: 'Won the round-robin',
      source_ref: 'coach-sheet-7',
      intent_id: 'intent-route-result-01',
    };
    await expectAdmissionAndCapability(
      'post',
      path,
      body,
      'activity.result.record',
    );
    await expectValidation('post', path, body, {
      merit_label: 'excellent',
      recognition: 'PUBLISHED',
    });

    const { app, store } = await routeApp(ALL_ADMITTED);
    const first = await request(app.getHttpServer()).post(path).send(body);
    const replay = await request(app.getHttpServer()).post(path).send(body);
    const conflict = await request(app.getHttpServer())
      .post(path)
      .send({ ...body, participation_id: OTHER_PARTICIPATION_UUID });

    expect(first.status).toBe(201);
    expect(first.body).toEqual({
      result_id: expect.any(String),
      version: 1,
      recognition: 'WITHHELD',
    });
    expect(replay.status).toBe(201);
    expect(replay.body).toEqual(first.body);
    expect(conflict.status).toBe(409);
    expect(conflict.body).toMatchObject({ code: 'ACTIVITY.INTENT.CONFLICT' });
    expect(store.rows('activity_results')).toHaveLength(1);
    expect(store.rows('activity_result_versions')).toHaveLength(1);
    expect(store.rows('activity_recognitions')).toEqual([]);
    expect(store.rows('activity_media_publications')).toEqual([]);
    expect(store.writtenModels()).toEqual([
      'activity_result_versions',
      'activity_results',
      'audit_logs',
    ]);
    await app.close();
  });

  it('BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish', async () => {
    expectRouteMetadata(
      ActivitiesEventScheduleController,
      'schedule',
      'ACTIVITY_EVENT_SCHEDULE',
      'activity.event.schedule',
      ScheduleEventDto,
    );
    const path = `/activities/${ACTIVITY_UUID}/events`;
    const body = {
      intent_id: 'intent-route-schedule-01',
      starts_at: '2026-11-20T14:00:00Z',
      ends_at: '2026-11-20T15:00:00Z',
      location: 'Hall A',
    };
    await expectAdmissionAndCapability(
      'post',
      path,
      body,
      'activity.event.schedule',
    );
    await expectValidation('post', path, body, {
      learner_ids: [LEARNER_UUID],
      transport_route_id: 'route-1',
      media_consent: true,
      publish: true,
    });

    const { app, store, facts } = await routeApp(ALL_ADMITTED);
    const first = await request(app.getHttpServer()).post(path).send(body);
    const replay = await request(app.getHttpServer()).post(path).send(body);
    const conflict = await request(app.getHttpServer())
      .post(path)
      .send({ ...body, location: 'Field B' });

    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({
      event_id: expect.any(String),
      version: 1,
    });
    expect(replay.status).toBe(201);
    expect(replay.body).toEqual(first.body);
    expect(conflict.status).toBe(409);
    expect(conflict.body).toMatchObject({ code: 'ACTIVITY.INTENT.CONFLICT' });
    expect(store.writtenModels()).toEqual([
      'activity_event_versions',
      'activity_events',
      'audit_logs',
    ]);
    expect(store.rows('activity_participation_records')).toHaveLength(2);
    for (const model of [
      'activity_recognitions',
      'activity_media_publications',
      ...D4_FOREIGN_AUTHORITY_MODELS,
    ]) {
      expect(store.rows(model)).toEqual([]);
    }
    for (const read of Object.values(facts.port)) {
      expect(read).not.toHaveBeenCalled();
    }
    await app.close();
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: Participation record: missing consent/custody/eligibility refuses participation', async () => {
    expectRouteMetadata(
      ActivitiesRecordsController,
      'enrol',
      'ACTIVITY_PARTICIPATION_RECORD',
      'activity.participation.record',
      EnrolParticipationDto,
    );
    const path = `/activities/${ACTIVITY_UUID}/participations`;
    const body = {
      learner_id: LEARNER_UUID,
      period_id: 'term-2',
      intent_id: 'intent-route-enrol-01',
    };
    await expectAdmissionAndCapability(
      'post',
      path,
      body,
      'activity.participation.record',
    );
    await expectValidation('post', path, body, {
      consent_ref: 'forged-consent',
      custody_ref: 'forged-custody',
    });

    const { app, store, facts } = await routeApp(ALL_ADMITTED);
    const refusals: Array<[() => void, string]> = [
      [
        () =>
          facts.setConsent(LEARNER_UUID, 'activity_participation', 'MISSING'),
        'ACTIVITY.PARTICIPATION.CONSENT_MISSING',
      ],
      [
        () => {
          facts.setConsent(LEARNER_UUID, 'activity_participation', 'GRANTED');
          facts.setCustody(LEARNER_UUID, 'UNRESOLVED');
        },
        'ACTIVITY.PARTICIPATION.CUSTODY_UNRESOLVED',
      ],
      [
        () => {
          facts.setCustody(LEARNER_UUID, 'RESOLVED');
          facts.setEligible(LEARNER_UUID, false);
        },
        'ACTIVITY.PARTICIPATION.NOT_ELIGIBLE',
      ],
    ];
    for (const [arrange, code] of refusals) {
      arrange();
      const refused = await request(app.getHttpServer()).post(path).send(body);
      expect(refused.status).toBe(422);
      expect(refused.body).toMatchObject({ code });
    }
    expect(
      store
        .rows('activity_participation_records')
        .filter((r) => r.learner_id === LEARNER_UUID),
    ).toEqual([]);
    expect(store.writtenModels()).toEqual(['audit_logs']);

    facts.setEligible(LEARNER_UUID, true);
    const first = await request(app.getHttpServer()).post(path).send(body);
    const replay = await request(app.getHttpServer()).post(path).send(body);
    expect(first.status).toBe(201);
    expect(replay.status).toBe(201);
    expect(replay.body.id).toBe(first.body.id);
    expect(
      store
        .rows('activity_participation_records')
        .filter((r) => r.learner_id === LEARNER_UUID),
    ).toEqual([
      expect.objectContaining({
        id: first.body.id,
        status: 'enrolled',
        intent_id: body.intent_id,
        tenant_id: D4_SCOPE.tenantId,
        organization_id: D4_SCOPE.organizationId,
      }),
    ]);
    await app.close();
  });
});
