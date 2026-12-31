import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { ActivitiesHousesService } from './activities-houses.service';
import { ActivitiesHousePointsService } from './activities-house-points.service';
import { ActivitiesSportsService } from './activities-sports.service';
import { PrismaService } from '../prisma/prisma.service';
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import { BadRequestException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID as D3_ACTIVITY_ID,
  ACTOR as D3_ACTOR,
  CORRECT_INTENT as D3_CORRECT_INTENT,
  ENROL_INTENT as D3_ENROL_INTENT,
  LEARNER_ID as D3_LEARNER_ID,
  PERIOD_ID as D3_PERIOD_ID,
  RESULT_INTENT as D3_RESULT_INTENT,
  SCHEDULE_INTENT as D3_SCHEDULE_INTENT,
  SCOPE as D3_SCOPE,
} from './testing/activities-behaviour.fixtures';
import {
  FOREIGN_AUTHORITY_MODELS as D3_FOREIGN_AUTHORITY_MODELS,
  JUDGMENT_KEY as D3_JUDGMENT_KEY,
  buildActivityServices as d3BuildActivityServices,
  domainCodeOf as d3DomainCodeOf,
  programmableFacts as d3ProgrammableFacts,
  seededStore as d3SeededStore,
} from './testing/activities-us-acceptance.fixtures';

describe('ActivitiesSportsFacadeService', () => {
  let facade: ActivitiesSportsFacadeService;

  const mockPrismaService = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
    organizations: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    user_roles: {
      findMany: jest.fn(),
    },
    houses: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
    student_house_assignments: {
      findFirst: jest.fn(),
      upsert: jest.fn(),
    },
    house_points: {
      create: jest.fn(),
      findFirst: jest.fn(), // idempotency pre-read (returns undefined ⇒ no dup)
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
    },
    sports_teams: {
      findMany: jest.fn(),
      findFirst: jest.fn(), // J095 intent replay / duplicate pre-reads
      create: jest.fn(),
      count: jest.fn(),
    },
    sports_team_members: {
      count: jest.fn(),
    },
    // R120-25: createSportsEvent resolves the TENANT's IANA zone before
    // interpreting an offset-less `datetime-local` value (INV-TIME-001).
    tenants: {
      findUnique: jest.fn(),
    },
    sports_events: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    audit_logs: {
      create: jest.fn(), // J095: the create-team effect writes its audit fact
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    mockPrismaService.$transaction.mockImplementation(
      (callback: (tx: typeof mockPrismaService) => unknown) =>
        callback(mockPrismaService),
    );
    mockPrismaService.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrismaService.organizations.findMany.mockResolvedValue([
      { id: 'org-1' },
    ]);
    mockPrismaService.houses.findFirst.mockResolvedValue({
      id: 'h1',
      organization_id: 'org-1',
    });
    mockPrismaService.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'org-1',
    });
    mockPrismaService.house_points.findFirst.mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivitiesSportsFacadeService,
        ActivitiesHousesService,
        ActivitiesHousePointsService,
        ActivitiesSportsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          // J095: the acting-school door; the unit tests exercise the effect,
          // not the grant resolution.
          provide: ActingSchoolCapabilities,
          useValue: { heldAt: jest.fn(async () => 'school-1') },
        },
      ],
    }).compile();

    facade = module.get<ActivitiesSportsFacadeService>(
      ActivitiesSportsFacadeService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // =========================================================================
  // getHousePointsLeaderboard
  // =========================================================================
  describe('getHousePointsLeaderboard', () => {
    it('should return houses sorted by total points descending', async () => {
      const houses = [
        { id: 'h1', name: 'Red', tenant_id: 'tenant-1' },
        { id: 'h2', name: 'Blue', tenant_id: 'tenant-1' },
      ];
      const points = [
        { house_id: 'h1', _sum: { points: 50 } },
        { house_id: 'h2', _sum: { points: 100 } },
      ];
      mockPrismaService.house_points.groupBy.mockResolvedValue(points);
      mockPrismaService.houses.findMany.mockResolvedValue(houses);

      const result = await facade.getHousePointsLeaderboard(
        'tenant-1',
        'user-1',
      );

      expect(result).toHaveLength(2);
      expect(result[0].house.name).toBe('Blue');
      expect(result[0].totalPoints).toBe(100);
      expect(result[1].house.name).toBe('Red');
      expect(result[1].totalPoints).toBe(50);
    });

    it('should default to 0 points for houses with no points', async () => {
      const houses = [{ id: 'h1', name: 'Red', tenant_id: 'tenant-1' }];
      mockPrismaService.house_points.groupBy.mockResolvedValue([]);
      mockPrismaService.houses.findMany.mockResolvedValue(houses);

      const result = await facade.getHousePointsLeaderboard(
        'tenant-1',
        'user-1',
      );

      expect(result[0].totalPoints).toBe(0);
    });

    it('INV-TRUTH-004 ranks houses from every candidate page', async () => {
      const firstPage = Array.from({ length: 100 }, (_, index) => ({
        id: `h-${String(index).padStart(3, '0')}`,
        name: `House ${index}`,
        tenant_id: 'tenant-1',
      }));
      mockPrismaService.houses.findMany
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce([
          { id: 'h-100', name: 'True leader', tenant_id: 'tenant-1' },
        ]);
      mockPrismaService.house_points.groupBy.mockResolvedValue([
        { house_id: 'h-100', _sum: { points: 999 } },
      ]);

      const result = await facade.getHousePointsLeaderboard(
        'tenant-1',
        'user-1',
      );

      expect(result).toHaveLength(101);
      expect(result[0]).toMatchObject({
        house: { id: 'h-100' },
        totalPoints: 999,
      });
      expect(mockPrismaService.houses.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ cursor: { id: 'h-099' }, skip: 1 }),
      );
    });
  });

  // =========================================================================
  // Houses
  // =========================================================================
  describe('findHouses', () => {
    it('should return houses for tenant', async () => {
      mockPrismaService.houses.findMany.mockResolvedValue([
        { id: 'h1', name: 'Red' },
      ]);

      const result = await facade.findHouses('tenant-1', 'org-1', 'user-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.houses.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', organization_id: 'org-1' },
        }),
      );
    });

    it('refuses to merge houses when a tenant has multiple schools', async () => {
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org-1' },
        { id: 'org-2' },
      ]);

      await expect(
        facade.findHouses('tenant-1', undefined, 'user-1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrismaService.houses.findMany).not.toHaveBeenCalled();
    });
  });

  describe('createHouse', () => {
    // R62-13: organization_id is a NOT-NULL FK derived from the tenant (never
    // from the body); house_master_id is the real staff FK (there is no
    // patron_id column). The bare create({data}) + `as unknown` cast 500'd on
    // every call before this fix.
    it('derives organization_id from the tenant and writes an allowlisted map', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.houses.create.mockResolvedValue({
        id: 'h1',
        name: 'Blue',
      });

      const result = await facade.createHouse({
        name: 'Blue',
        color: '#0000FF',
        motto: 'Loyalty',
        tenant_id: 'tenant-1',
        actor_user_id: 'user-1',
      });

      expect(result.name).toBe('Blue');
      expect(mockPrismaService.organizations.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        select: { id: true },
        take: 2,
      });
      expect(mockPrismaService.houses.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          name: 'Blue',
          color: '#0000FF',
          motto: 'Loyalty',
          house_master_id: null,
        },
      });
    });

    it('404s (and never writes) when the tenant has no organization', async () => {
      mockPrismaService.organizations.findMany.mockResolvedValue([]);

      await expect(
        facade.createHouse({
          name: 'Blue',
          tenant_id: 'tenant-1',
          actor_user_id: 'user-1',
        }),
      ).rejects.toThrow('Organization not found');
      expect(mockPrismaService.houses.create).not.toHaveBeenCalled();
    });

    it('validates an in-tenant house_master before writing', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.houses.create.mockResolvedValue({ id: 'h1' });

      await facade.createHouse({
        name: 'Blue',
        house_master_id: 'staff-1',
        tenant_id: 'tenant-1',
        actor_user_id: 'user-1',
      });

      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'staff-1',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(mockPrismaService.houses.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ house_master_id: 'staff-1' }),
      });
    });

    it('404s (and never writes) when house_master_id is in another tenant', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        facade.createHouse({
          name: 'Blue',
          house_master_id: 'foreign-staff',
          tenant_id: 'tenant-1',
          actor_user_id: 'user-1',
        }),
      ).rejects.toThrow('House master not found');
      expect(mockPrismaService.houses.create).not.toHaveBeenCalled();
    });

    it('does not let an unrelated role row donate another school', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'principal', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ]);
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'school-a',
      });
      mockPrismaService.houses.create.mockResolvedValue({ id: 'h1' });

      await facade.createHouse({
        name: 'Blue',
        tenant_id: 'tenant-1',
        actor_user_id: 'user-1',
      });

      expect(mockPrismaService.houses.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ organization_id: 'school-a' }),
      });
    });
  });

  describe('updateHouse', () => {
    it('should update house', async () => {
      (mockPrismaService.houses as any).findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'h1', organization_id: 'org-1' });
      mockPrismaService.houses.update.mockResolvedValue({
        id: 'h1',
        name: 'Green',
      });

      const result = await facade.updateHouse(
        'h1',
        'tenant-1',
        { name: 'Green' } as any,
        'user-1',
      );

      expect(result.name).toBe('Green');
    });

    it('should throw NotFoundException for missing house', async () => {
      (mockPrismaService.houses as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);

      await expect(
        facade.updateHouse('bad', 'tenant-1', {} as any, 'user-1'),
      ).rejects.toThrow('House not found');
    });

    it('validates a reassigned house_master in-tenant before updating', async () => {
      (mockPrismaService.houses as any).findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'h1', organization_id: 'org-1' });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.houses.update.mockResolvedValue({ id: 'h1' });

      await facade.updateHouse(
        'h1',
        'tenant-1',
        { house_master_id: 'staff-1' } as any,
        'user-1',
      );

      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'staff-1',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(mockPrismaService.houses.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ house_master_id: 'staff-1' }),
        }),
      );
    });

    it('404s (and never writes) when house_master_id is in another tenant', async () => {
      (mockPrismaService.houses as any).findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'h1', organization_id: 'org-1' });
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        facade.updateHouse(
          'h1',
          'tenant-1',
          { house_master_id: 'foreign-staff' } as any,
          'user-1',
        ),
      ).rejects.toThrow('House master not found');
      expect(mockPrismaService.houses.update).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // assignStudentToHouse
  // =========================================================================
  describe('assignStudentToHouse', () => {
    it('should upsert student house assignment', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.houses.findFirst.mockResolvedValue({ id: 'h1' });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay1',
      });
      mockPrismaService.student_house_assignments.upsert.mockResolvedValue({
        student_id: 's1',
        house_id: 'h1',
      });

      const result = await facade.assignStudentToHouse({
        studentId: 's1',
        houseId: 'h1',
        academicYearId: 'ay1',
        tenantId: 'tenant-1',
        actorUserId: 'user-1',
      });

      expect(result.house_id).toBe('h1');
      // Tenant guard scoped each referenced id to the caller's tenant.
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true, organization_id: true },
      });
      expect(mockPrismaService.houses.findFirst).toHaveBeenCalledWith({
        where: { id: 'h1', tenant_id: 'tenant-1' },
        select: { id: true, organization_id: true },
      });
      expect(mockPrismaService.academic_years.findFirst).toHaveBeenCalledWith({
        where: { id: 'ay1', tenant_id: 'tenant-1' },
        select: { id: true },
      });
      expect(
        mockPrismaService.student_house_assignments.upsert,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            student_id_academic_year_id: {
              student_id: 's1',
              academic_year_id: 'ay1',
            },
          },
        }),
      );
    });

    // R7-05 regression: the upsert key (student_id, academic_year_id) is a
    // GLOBAL unique, so a tenant-A admin sending a tenant-B studentId plus a
    // matching academicYearId must be 404'd BEFORE the upsert overwrites B's
    // row via the update branch.
    it('404s and never upserts when the student is in another tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);
      mockPrismaService.houses.findFirst.mockResolvedValue({ id: 'h1' });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay1',
      });

      await expect(
        facade.assignStudentToHouse({
          studentId: 'foreign-student',
          houseId: 'h1',
          academicYearId: 'ay1',
          tenantId: 'tenant-1',
          actorUserId: 'user-1',
        }),
      ).rejects.toThrow('Student not found');

      expect(
        mockPrismaService.student_house_assignments.upsert,
      ).not.toHaveBeenCalled();
    });

    it('404s when the house is in another tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.houses.findFirst.mockResolvedValue(null);
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay1',
      });

      await expect(
        facade.assignStudentToHouse({
          studentId: 's1',
          houseId: 'foreign-house',
          academicYearId: 'ay1',
          tenantId: 'tenant-1',
          actorUserId: 'user-1',
        }),
      ).rejects.toThrow('House not found');

      expect(
        mockPrismaService.student_house_assignments.upsert,
      ).not.toHaveBeenCalled();
    });

    it('404s when the academic year is in another tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.houses.findFirst.mockResolvedValue({ id: 'h1' });
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        facade.assignStudentToHouse({
          studentId: 's1',
          houseId: 'h1',
          academicYearId: 'foreign-ay',
          tenantId: 'tenant-1',
          actorUserId: 'user-1',
        }),
      ).rejects.toThrow('Academic year not found');

      expect(
        mockPrismaService.student_house_assignments.upsert,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // House Points
  // =========================================================================
  describe('awardHousePoints', () => {
    it('should create positive points after validating the house belongs to the tenant', async () => {
      mockPrismaService.houses.findFirst.mockResolvedValue({ id: 'h1' });
      mockPrismaService.house_points.create.mockResolvedValue({
        id: 'hp1',
        points: 10,
      });

      const result = await facade.awardHousePoints({
        house_id: 'h1',
        points: 10,
        tenant_id: 'tenant-1',
        awarded_by: 'user-1',
      } as any);

      expect(result.points).toBe(10);
      // FK-tenant guard: the house must be looked up scoped to the caller tenant
      expect(mockPrismaService.houses.findFirst).toHaveBeenCalledWith({
        where: { id: 'h1', tenant_id: 'tenant-1' },
        select: { id: true, organization_id: true },
      });
    });

    it('should validate a supplied student_id belongs to the tenant', async () => {
      mockPrismaService.houses.findFirst.mockResolvedValue({ id: 'h1' });
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.house_points.create.mockResolvedValue({ id: 'hp1' });

      await facade.awardHousePoints({
        house_id: 'h1',
        student_id: 's1',
        points: 10,
        tenant_id: 'tenant-1',
        awarded_by: 'user-1',
      } as any);

      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true, organization_id: true },
      });
    });

    it('should 404 (and not write) when the house belongs to another tenant', async () => {
      // Cross-tenant FK-on-create: a foreign houseId must NOT create a row.
      mockPrismaService.houses.findFirst.mockResolvedValue(null);

      await expect(
        facade.awardHousePoints({
          house_id: 'foreign-house',
          points: 10,
          tenant_id: 'tenant-1',
          awarded_by: 'user-1',
        } as any),
      ).rejects.toThrow('House not found');
      expect(mockPrismaService.house_points.create).not.toHaveBeenCalled();
    });

    it('should 404 (and not write) when student_id belongs to another tenant', async () => {
      mockPrismaService.houses.findFirst.mockResolvedValue({ id: 'h1' });
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        facade.awardHousePoints({
          house_id: 'h1',
          student_id: 'foreign-student',
          points: 10,
          tenant_id: 'tenant-1',
          awarded_by: 'user-1',
        } as any),
      ).rejects.toThrow('Student not found');
      expect(mockPrismaService.house_points.create).not.toHaveBeenCalled();
    });
  });

  describe('deductHousePoints', () => {
    it('should create negative points after validating the house belongs to the tenant', async () => {
      mockPrismaService.houses.findFirst.mockResolvedValue({ id: 'h1' });
      mockPrismaService.house_points.create.mockResolvedValue({
        id: 'hp1',
        points: -5,
      });

      await facade.deductHousePoints({
        house_id: 'h1',
        points: 5,
        tenant_id: 'tenant-1',
        awarded_by: 'user-1',
      } as any);

      expect(mockPrismaService.house_points.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ points: -5 }),
      });
    });

    it('should 404 (and not write) when the house belongs to another tenant', async () => {
      mockPrismaService.houses.findFirst.mockResolvedValue(null);

      await expect(
        facade.deductHousePoints({
          house_id: 'foreign-house',
          points: 5,
          tenant_id: 'tenant-1',
          awarded_by: 'user-1',
        } as any),
      ).rejects.toThrow('House not found');
      expect(mockPrismaService.house_points.create).not.toHaveBeenCalled();
    });
  });

  describe('getHousePointsHistory', () => {
    it('should return points history for a house', async () => {
      mockPrismaService.house_points.findMany.mockResolvedValue([
        { id: 'hp1' },
      ]);

      const result = await facade.getHousePointsHistory(
        'h1',
        'tenant-1',
        'user-1',
      );

      expect(result).toHaveLength(1);
    });

    it('clamps the history students to identity fields (no PII include)', async () => {
      mockPrismaService.house_points.findMany.mockResolvedValue([]);

      await facade.getHousePointsHistory('h1', 'tenant-1', 'user-1');

      const arg = mockPrismaService.house_points.findMany.mock.calls[0][0];
      expect(arg.include.students).toEqual({
        select: expect.objectContaining({
          id: true,
          first_name: true,
          last_name: true,
          admission_number: true,
          profiles: { select: { full_name: true } },
        }),
      });
      expect(arg.include.students.select).not.toHaveProperty('national_id');
    });
  });

  // =========================================================================
  // Sports
  // =========================================================================
  describe('getSportsStats', () => {
    it('should return sports statistics', async () => {
      mockPrismaService.sports_teams.count.mockResolvedValue(5);
      mockPrismaService.sports_team_members.count.mockResolvedValue(50);
      mockPrismaService.sports_events.count.mockResolvedValue(3);

      const result = await facade.getSportsStats('tenant-1');

      expect(result.teams).toBe(5);
      expect(result.athletes).toBe(50);
      expect(result.upcomingEvents).toBe(3);
      expect(result.recentWins).toBe(0);
    });
  });

  describe('getSportsTeams', () => {
    it('should return teams with members', async () => {
      mockPrismaService.sports_teams.findMany.mockResolvedValue([
        { id: 'st1', sport: 'Football' },
      ]);

      const result = await facade.getSportsTeams('tenant-1');

      expect(result).toHaveLength(1);
    });
  });

  describe('createSportsTeam', () => {
    it('should create a sports team with no coach (FK guard skipped)', async () => {
      mockPrismaService.sports_teams.create.mockResolvedValue({
        id: 'st1',
        sport: 'Football',
      });

      const result = await facade.createSportsTeam(
        { tenantId: 'tenant-1', userId: 'user-1' },
        {
          name: 'Eagles',
          sport: 'Football',
        },
      );

      expect(result.sport).toBe('Football');
      // No coach_id supplied → the staff FK lookup must not run.
      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.sports_teams.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          name: 'Eagles',
          sport: 'Football',
        }),
      });
    });

    it('should create a sports team after validating an in-tenant coach', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'coach-1' });
      mockPrismaService.sports_teams.create.mockResolvedValue({
        id: 'st1',
        sport: 'Football',
      });

      await facade.createSportsTeam(
        { tenantId: 'tenant-1', userId: 'user-1' },
        {
          name: 'Eagles',
          sport: 'Football',
          coach_id: 'coach-1',
        },
      );

      // FK-tenant guard: the coach must be looked up scoped to the caller tenant.
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'coach-1', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true },
      });
      expect(mockPrismaService.sports_teams.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          coach_id: 'coach-1',
        }),
      });
    });

    // Cross-tenant FK-on-create (sibling of R11-01/R11-02): a foreign coach_id
    // must NOT create a team that would later leak the foreign staff id via
    // getSportsTeams' include:{ staff }.
    it('should 404 (and not write) when coach_id belongs to another tenant', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        facade.createSportsTeam(
          { tenantId: 'tenant-1', userId: 'user-1' },
          {
            name: 'Eagles',
            sport: 'Football',
            coach_id: 'foreign-coach',
          },
        ),
      ).rejects.toThrow('Coach not found');

      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'foreign-coach',
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(mockPrismaService.sports_teams.create).not.toHaveBeenCalled();
    });
  });

  describe('getSportsEvents', () => {
    it('should return events without filters', async () => {
      mockPrismaService.sports_events.findMany.mockResolvedValue([
        { id: 'se1' },
      ]);

      const result = await facade.getSportsEvents('tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.sports_events.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { event_date: 'desc' },
          take: 15,
        }),
      );
    });

    it('should filter upcoming events', async () => {
      mockPrismaService.sports_events.findMany.mockResolvedValue([]);

      await facade.getSportsEvents('tenant-1', { upcoming: true, limit: 5 });

      expect(mockPrismaService.sports_events.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            event_date: { gte: expect.any(Date) },
          }),
          orderBy: { event_date: 'asc' },
          take: 5,
        }),
      );
    });

    // R9-20: clamp an oversized caller limit to 100.
    it('should clamp an oversized limit down to 100', async () => {
      mockPrismaService.sports_events.findMany.mockResolvedValue([]);

      await facade.getSportsEvents('tenant-1', { limit: 99999999 });

      expect(mockPrismaService.sports_events.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });

    it('should fall back to the default for a non-positive limit', async () => {
      mockPrismaService.sports_events.findMany.mockResolvedValue([]);

      await facade.getSportsEvents('tenant-1', { limit: 0 });

      expect(mockPrismaService.sports_events.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 15 }),
      );
    });
  });

  describe('createSportsEvent', () => {
    it('should create a sports event', async () => {
      mockPrismaService.sports_events.create.mockResolvedValue({ id: 'se1' });

      const result = await facade.createSportsEvent('tenant-1', {
        name: 'Match vs Rivals',
        sport: 'Football',
        event_date: '2024-06-15',
        opponent: 'Rivals FC',
        location: 'Stadium',
      });

      expect(result.id).toBe('se1');
      expect(mockPrismaService.sports_events.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          sport: 'Football',
          opponent: 'Rivals FC',
        }),
      });
    });

    // ---- R120-25 (INV-TIME-001): kickoff must be the TENANT's wall clock ----
    const storedEventDate = () => {
      const calls = mockPrismaService.sports_events.create.mock.calls;
      return (calls[calls.length - 1][0] as { data: { event_date: Date } }).data
        .event_date;
    };

    const createAt = async (eventDate: string) => {
      mockPrismaService.sports_events.create.mockResolvedValue({ id: 'se1' });
      await facade.createSportsEvent('tenant-1', {
        name: 'Match vs Rivals',
        sport: 'Football',
        event_date: eventDate,
      });
      return storedEventDate();
    };

    it('REGRESSION: an offset-less kickoff is resolved in the TENANT zone, not the server zone', async () => {
      // `<input type="datetime-local">` emits a naive wall clock. Vercel runs
      // UTC, so the old `new Date('2026-09-01T15:30')` stored 15:30Z and the
      // Nairobi (UTC+3) coach's 3:30 PM fixture re-rendered as 6:30 PM.
      expect((await createAt('2026-09-01T15:30')).toISOString()).toBe(
        '2026-09-01T12:30:00.000Z',
      );
    });

    it('REGRESSION: a late kickoff stays on the SAME tenant-local calendar day', async () => {
      // 21:30 EAT is 18:30Z — same day. Parsed as 21:30Z it would render as
      // 00:30 on 2 Sep in EAT, so the fixture card's "EEE, MMM d" was wrong.
      expect((await createAt('2026-09-01T21:30')).toISOString()).toBe(
        '2026-09-01T18:30:00.000Z',
      );
    });

    it('resolves against the tenant zone that is actually configured (Lagos, UTC+1)', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Lagos',
      });
      expect((await createAt('2026-09-01T15:30')).toISOString()).toBe(
        '2026-09-01T14:30:00.000Z',
      );
    });

    it('honours a string that already carries an explicit offset', async () => {
      // An absolute instant names itself; the tenant zone must not shift it.
      expect((await createAt('2026-09-01T15:30:00Z')).toISOString()).toBe(
        '2026-09-01T15:30:00.000Z',
      );
      expect((await createAt('2026-09-01T15:30:00+03:00')).toISOString()).toBe(
        '2026-09-01T12:30:00.000Z',
      );
    });

    it('falls back to UTC when the tenant row carries no usable zone', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue(null);
      expect((await createAt('2026-09-01T15:30')).toISOString()).toBe(
        '2026-09-01T15:30:00.000Z',
      );
    });
  });

  describe('updateSportsEvent', () => {
    it('should update event result and score', async () => {
      (mockPrismaService.sports_events as any).findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'se1' });
      mockPrismaService.sports_events.update.mockResolvedValue({
        id: 'se1',
        result: 'win',
        score: '3-1',
      });

      const result = await facade.updateSportsEvent('se1', 'tenant-1', {
        result: 'win',
        score: '3-1',
      });

      expect(result.result).toBe('win');
    });

    it('should throw NotFoundException for missing event', async () => {
      (mockPrismaService.sports_events as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);

      await expect(
        facade.updateSportsEvent('bad', 'tenant-1', {}),
      ).rejects.toThrow('Sports event not found');
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getHousePointsLeaderboard — branch edge cases', async () => {
    mockPrismaService.house_points.groupBy.mockResolvedValue([]);
    mockPrismaService.houses.findMany.mockResolvedValue([]);

    await expect(
      facade.getHousePointsLeaderboard('tenant-1', 'user-1'),
    ).resolves.toEqual([]);
    expect(mockPrismaService.house_points.groupBy).toHaveBeenCalledWith({
      by: ['house_id'],
      where: { tenant_id: 'tenant-1' },
      _sum: { points: true },
    });
    expect(mockPrismaService.houses.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1' },
      orderBy: { id: 'asc' },
      take: 100,
    });
  });

  // L387 arm=1 — totalPoints is null/undefined in leaderboard sort
  describe('getLeaderboard — null totalPoints in sort', () => {
    it('should handle houses with null totalPoints via ?? 0 fallback', async () => {
      mockPrismaService.house_points.groupBy.mockResolvedValue([
        { house_id: 'h1', _sum: { points: null } },
      ]);
      mockPrismaService.houses.findMany.mockResolvedValue([
        { id: 'h1', name: 'House A' },
        { id: 'h2', name: 'House B' },
      ]);
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay1',
      });
      const result = await facade.getHousePointsLeaderboard(
        'tenant-1',
        'user-1',
      );
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([
        { house: { id: 'h1', name: 'House A' }, totalPoints: 0 },
        { house: { id: 'h2', name: 'House B' }, totalPoints: 0 },
      ]);
    });
  });

  // BRANCH: L387 arm=1 — (b.totalPoints ?? 0) - (a.totalPoints ?? 0) where totalPoints is undefined
  describe('getHousePointsLeaderboard — undefined totalPoints sort', () => {
    it('should sort houses correctly when totalPoints is undefined', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay1',
      });
      mockPrismaService.houses.findMany.mockResolvedValue([
        { id: 'h1', name: 'Alpha' },
        { id: 'h2', name: 'Beta' },
        { id: 'h3', name: 'Gamma' },
      ]);
      // Return groupBy result with only h1 having points, h2/h3 missing
      mockPrismaService.house_points.groupBy.mockResolvedValue([
        { house_id: 'h1', _sum: { points: 50 } },
      ]);
      const result = await facade.getHousePointsLeaderboard('t1', 'user-1');
      expect(result).toHaveLength(3);
      // h2 and h3 should have totalPoints=0 via ?? fallback
      const h2 = result.find(
        (r: any) => r.house?.id === 'h2' || r.house === 'h2',
      );
      if (h2) expect(h2.totalPoints).toBe(0);
      expect(result).toEqual([
        { house: { id: 'h1', name: 'Alpha' }, totalPoints: 50 },
        { house: { id: 'h2', name: 'Beta' }, totalPoints: 0 },
        { house: { id: 'h3', name: 'Gamma' }, totalPoints: 0 },
      ]);
    });
  });
});

/**
 * BPA-ACTIVITIES D3 anchor (features/feature-03-activities.md, Test Coverage
 * Map). Drives the real FR-004 result primitives (ActivitiesResultsService and
 * ActivitiesResultCorrectionService) over the in-memory store and proves that
 * recording or correcting a result reaches neither a public projection nor the
 * legacy merit ledgers this sports facade owns (houses, house points).
 */
describe('BPA-ACTIVITIES D3', () => {
  /** Legacy merit-style ledgers owned by ActivitiesSportsFacadeService. */
  const MERIT_LEDGERS = [
    'houses',
    'house_points',
    'student_house_assignments',
    'sports_teams',
    'sports_events',
  ];

  it('BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label', async () => {
    const store = d3SeededStore();
    const facts = d3ProgrammableFacts();
    const services = await d3BuildActivityServices(store, facts);
    const participation = (await services.records.enrolLearner(
      D3_SCOPE,
      D3_ACTOR,
      D3_ACTIVITY_ID,
      {
        learner_id: D3_LEARNER_ID,
        period_id: D3_PERIOD_ID,
        intent_id: D3_ENROL_INTENT,
      },
    )) as { id: string };
    const event = await services.events.scheduleEvent(
      D3_SCOPE,
      D3_ACTOR,
      D3_ACTIVITY_ID,
      {
        intent_id: D3_SCHEDULE_INTENT,
        starts_at: '2026-11-20T14:00:00Z',
        ends_at: '2026-11-20T15:00:00Z',
      },
    );
    const writesBefore = store.writes.length;

    const result = await services.results.recordResult(
      D3_SCOPE,
      D3_ACTOR,
      event.event_id,
      {
        participation_id: participation.id,
        value: 'Gold, 100m under-14',
        source_ref: 'meet-sheet-3',
        intent_id: D3_RESULT_INTENT,
      },
    );

    // Private and attributable: version 1, recognition withheld.
    expect(result).toEqual({
      result_id: expect.any(String),
      version: 1,
      recognition: 'WITHHELD',
    });
    expect(store.rows('activity_result_versions')).toEqual([
      expect.objectContaining({
        result_id: result.result_id,
        version: 1,
        value: 'Gold, 100m under-14',
        source_ref: 'meet-sheet-3',
        recorded_by: D3_ACTOR,
        tenant_id: D3_SCOPE.tenantId,
        organization_id: D3_SCOPE.organizationId,
      }),
    ]);
    // The record effect is exactly result rows plus its audit fact.
    expect(
      [...new Set(store.writes.slice(writesBefore).map((w) => w.model))].sort(),
    ).toEqual(['activity_result_versions', 'activity_results', 'audit_logs']);
    expect(store.rows('activity_recognitions')).toEqual([]);
    expect(store.rows('activity_media_publications')).toEqual([]);
    for (const model of [...MERIT_LEDGERS, ...D3_FOREIGN_AUTHORITY_MODELS]) {
      expect(store.accessed.has(model)).toBe(false);
    }
    for (const model of [
      'activity_results',
      'activity_result_versions',
      'activity_participation_records',
    ]) {
      for (const row of store.rows(model)) {
        expect(Object.keys(row).filter((k) => D3_JUDGMENT_KEY.test(k))).toEqual(
          [],
        );
      }
    }
    expect(store.rows('audit_logs').at(-1)).toMatchObject({
      action: 'activity.result.recorded',
      status: 'success',
      user_id: D3_ACTOR,
    });

    // Correction is not a back door to a label or a recognition either: with no
    // configured corrector it is refused; with one it appends version 2 only.
    expect(
      await d3DomainCodeOf(
        services.corrections.correctResult(
          D3_SCOPE,
          D3_ACTOR,
          result.result_id,
          {
            base_version: 1,
            value: 'Silver, 100m under-14',
            source_ref: 'meet-sheet-4',
            reason: 'Photo-finish review',
            intent_id: 'intent-correct-unset',
          },
        ),
      ),
    ).toBe(ErrorCode.ACTIVITY_CORRECTOR_REQUIRED);
    facts.setCorrector(D3_ACTOR);
    const v1 = store.snapshot('activity_result_versions')[0];
    await services.corrections.correctResult(
      D3_SCOPE,
      D3_ACTOR,
      result.result_id,
      {
        base_version: 1,
        value: 'Silver, 100m under-14',
        source_ref: 'meet-sheet-4',
        reason: 'Photo-finish review',
        intent_id: D3_CORRECT_INTENT,
      },
    );
    const versions = store.snapshot('activity_result_versions');
    expect(versions.map((v) => v.version)).toEqual([1, 2]);
    expect(versions[0]).toEqual(v1);
    expect(store.rows('activity_recognitions')).toEqual([]);
    for (const model of MERIT_LEDGERS) {
      expect(store.accessed.has(model)).toBe(false);
    }
  });
});
