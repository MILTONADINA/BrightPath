import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import { createHash } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BoardingService } from './boarding.service';
import { BoardingRoomsService } from './boarding-rooms.service';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { BoardingExeatService } from './boarding-exeat.service';
import { BoardingStatsService } from './boarding-stats.service';
import { PrismaService } from '../prisma/prisma.service';
import { listDormitoryOccupancy } from './boarding-occupancy-list.helper';
import { recordOccupancy } from './boarding-occupancy.helper';

/** sha256 of the empty custody link set: the digest of a learner with no guardian links. */
const EMPTY_CUSTODY_FINGERPRINT = createHash('sha256')
  .update('[]')
  .digest('hex');

const PLACEMENT_INPUT: Parameters<BoardingService['allocateBed']>[0] = {
  tenantId: 'tenant-1',
  roomId: 'r1',
  studentId: 's1',
  bedNumber: '1',
  startDate: new Date(0),
  placementReason: 'House placement',
  intentId: 'branch-edge-placement',
  actorId: 'actor-1',
};

describe('BoardingService', () => {
  let service: BoardingService;

  const mockPrismaService = {
    // allocation activation stamps a tenant-local allocation_date via
    // startOfTenantLocalDay → prisma.tenants.findUnique(timezone).
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    dormitories: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    dormitory_rooms: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    bed_allocations: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    exeat_requests: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    mess_bills: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    guardians: {
      findFirst: jest.fn(),
    },
    student_guardians: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    boarding_return_discrepancies: {
      // FR-008: no earlier discrepancy under the same intent by default.
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    boarding_placement_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        version: 1,
        inclusive_placement_review: false,
        safeguarding_review_required: false,
      }),
    },
    // BP-BOARDING-LEAVE-APPROVE-001: a published leave policy (approval reads it).
    boarding_leave_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ version: 1 }),
    },
    // BP-BOARDING-PLACE-001: the BOARDING_PLACE grant for the room's dormitory.
    boarding_placement_assignments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'grant-1' }),
    },
    // US-06.3 / FR-008: a returned learner's observed arrival is written here.
    boarding_occupancy_observations: {
      create: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    hostel_allocations: {
      findFirst: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
    },
    // R7-24: allocateBed wraps its capacity check + create in a $transaction;
    // run the callback against the same mock so tx.* resolves the mocked rows.
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { id: 's1', dormitory_id: 'd1', organization_id: 'organization-1' },
      ]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    boarding_leave_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    $transaction: jest.fn((cb: (tx: unknown) => unknown): unknown =>
      cb(mockPrismaService),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardingService,
        BoardingRoomsService,
        BoardingAllocationsService,
        BoardingExeatService,
        BoardingStatsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<BoardingService>(BoardingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAllDormitories', () => {
    it('should return all dormitories for a tenant', async () => {
      const mockDorms = [
        { id: '1', name: 'Boys Dorm A', capacity: 100 },
        { id: '2', name: 'Girls Dorm A', capacity: 100 },
      ];
      mockPrismaService.dormitories.findMany.mockResolvedValue(mockDorms);
      mockPrismaService.dormitories.count.mockResolvedValue(2);

      const result = await service.findAllDormitories('tenant-1');

      expect(result.data).toHaveLength(2);
    });
  });

  describe('getBoardingStats', () => {
    it('should return boarding statistics', async () => {
      mockPrismaService.dormitories.count.mockResolvedValue(4);
      mockPrismaService.dormitory_rooms.count.mockResolvedValue(20);
      mockPrismaService.dormitory_rooms.aggregate.mockResolvedValue({
        _sum: { capacity: 200 },
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(150);
      mockPrismaService.exeat_requests.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(3);

      const result = await service.getBoardingStats('tenant-1');

      expect(result.totalDormitories).toBe(4);
      expect(result.totalRooms).toBe(20);
      expect(result.totalCapacity).toBe(200);
    });

    it('should handle zero capacity gracefully', async () => {
      mockPrismaService.dormitories.count.mockResolvedValue(0);
      mockPrismaService.dormitory_rooms.count.mockResolvedValue(0);
      mockPrismaService.dormitory_rooms.aggregate.mockResolvedValue({
        _sum: { capacity: null },
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.exeat_requests.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);

      const result = await service.getBoardingStats('tenant-1');

      expect(result.totalCapacity).toBe(0);
      expect(result.occupancyRate).toBe(0);
      expect(result.availableBeds).toBe(0);
    });
  });

  // =========================================================================
  // createDormitory
  // =========================================================================
  describe('createDormitory', () => {
    it('should create and return a dormitory', async () => {
      const input = { tenant_id: 'tenant-1', name: 'Boys Dorm', capacity: 100 };
      const created = { id: 'd1', ...input };
      mockPrismaService.dormitories.create.mockResolvedValue(created);

      const result = await service.createDormitory(input as any, 'actor-1');

      expect(result).toEqual(created);
      expect(mockPrismaService.dormitories.create).toHaveBeenCalledWith({
        data: input,
      });
    });
  });

  // =========================================================================
  // findAllDormitories — filter branches
  // =========================================================================
  describe('findAllDormitories — filters', () => {
    beforeEach(() => {
      mockPrismaService.dormitories.findMany.mockResolvedValue([]);
    });

    it('should filter by type (gender_restriction)', async () => {
      await service.findAllDormitories('tenant-1', { type: 'male' });

      expect(mockPrismaService.dormitories.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ gender_restriction: 'male' }),
        }),
      );
    });

    it('should filter by isActive', async () => {
      await service.findAllDormitories('tenant-1', { isActive: true });

      expect(mockPrismaService.dormitories.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ is_active: true }),
        }),
      );
    });

    it('should filter by isActive false', async () => {
      await service.findAllDormitories('tenant-1', { isActive: false });

      expect(mockPrismaService.dormitories.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ is_active: false }),
        }),
      );
    });
  });

  // =========================================================================
  // findDormitoryById
  // =========================================================================
  describe('findDormitoryById', () => {
    it('should return dormitory when found', async () => {
      const dorm = { id: 'd1', name: 'Dorm A', dormitory_rooms: [] };
      mockPrismaService.dormitories.findFirst.mockResolvedValue(dorm);

      const result = await service.findDormitoryById('d1', 'tenant-1');

      expect(result).toEqual(dorm);
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue(null);

      await expect(
        service.findDormitoryById('bad', 'tenant-1'),
      ).rejects.toThrow('Dormitory not found');
    });
  });

  // =========================================================================
  // updateDormitory
  // =========================================================================
  describe('updateDormitory', () => {
    it('should update a dormitory after verifying existence', async () => {
      const existing = { id: 'd1', name: 'Dorm A', dormitory_rooms: [] };
      const updated = { ...existing, name: 'Dorm A Updated' };
      mockPrismaService.dormitories.findFirst
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(updated);
      mockPrismaService.dormitories.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.updateDormitory('d1', 'tenant-1', {
        name: 'Dorm A Updated',
      });

      if (result === null) throw new Error('Expected the fixture row to exist');
      expect(result.name).toBe('Dorm A Updated');
    });

    it('should throw NotFoundException for non-existent dormitory', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue(null);

      await expect(
        service.updateDormitory('bad', 'tenant-1', { name: 'X' }),
      ).rejects.toThrow('Dormitory not found');
    });
  });

  // =========================================================================
  // deleteDormitory
  // =========================================================================
  describe('deleteDormitory', () => {
    it('should delete a dormitory after verifying existence', async () => {
      const existing = { id: 'd1', dormitory_rooms: [] };
      mockPrismaService.dormitories.findFirst.mockResolvedValue(existing);
      // R28-sib: no student bed allocations -> the cascade guard lets it through.
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      (mockPrismaService.dormitories as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.deleteDormitory('d1', 'tenant-1');

      expect(result).toEqual({ count: 1 });
    });

    it('should throw ConflictException when bed allocations reference the dormitory', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({
        id: 'd1',
        dormitory_rooms: [],
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(9);
      (mockPrismaService.dormitories as any).deleteMany = jest.fn();

      await expect(service.deleteDormitory('d1', 'tenant-1')).rejects.toThrow(
        ConflictException,
      );
      expect(
        (mockPrismaService.dormitories as any).deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for non-existent dormitory', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue(null);
      mockPrismaService.$queryRaw.mockResolvedValueOnce([]);

      await expect(service.deleteDormitory('bad', 'tenant-1')).rejects.toThrow(
        'Dormitory not found',
      );
    });

    it('fails closed when the locked dormitory vanishes before delete', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([{ id: 'd1' }]);
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      (mockPrismaService.dormitories as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 0 });

      await expect(service.deleteDormitory('d1', 'tenant-1')).rejects.toThrow(
        'Dormitory not found',
      );
    });
  });

  // =========================================================================
  // createRoom
  // =========================================================================
  describe('createRoom', () => {
    it('should create a room when parent dormitory exists', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      const input = { dormitory_id: 'd1', room_number: '101', capacity: 4 };
      const created = { id: 'r1', ...input };
      mockPrismaService.dormitory_rooms.create.mockResolvedValue(created);

      const result = await service.createRoom('tenant-1', input as any);

      expect(result).toEqual(created);
    });

    it('should throw NotFoundException when dormitory does not exist', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue(null);

      await expect(
        service.createRoom('tenant-1', { dormitory_id: 'bad' } as any),
      ).rejects.toThrow('Dormitory not found');
    });
  });

  // =========================================================================
  // findAllRooms (getRooms)
  // =========================================================================
  describe('findAllRooms', () => {
    beforeEach(() => {
      mockPrismaService.dormitory_rooms.findMany.mockResolvedValue([]);
    });

    it('should filter by dormitoryId when provided', async () => {
      await service.findAllRooms('tenant-1', 'd1');

      expect(mockPrismaService.dormitory_rooms.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ dormitory_id: 'd1' }),
        }),
      );
    });

    it('should filter by tenant via relation when no dormitoryId', async () => {
      await service.findAllRooms('tenant-1');

      expect(mockPrismaService.dormitory_rooms.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            dormitories: { tenant_id: 'tenant-1' },
          }),
        }),
      );
    });
  });

  // =========================================================================
  // allocateBed
  // =========================================================================
  describe('allocateBed', () => {
    const bedData = {
      studentId: 's1',
      roomId: 'r1',
      bedNumber: '1',
      startDate: new Date(),
      tenantId: 'tenant-1',
      intentId: 'intent-allocate-bed-01',
      placementReason: 'House placement',
      actorId: 'actor-1',
    };
    const ownedRoom = (capacity = 4) => ({
      id: 'r1',
      dormitory_id: 'd1',
      capacity,
      _count: { bed_allocations: 2 },
      dormitories: {
        organization_id: 'organization-1',
        gender_restriction: null,
      },
    });

    beforeEach(() => {
      // R9-04: allocateBed now FIRST tenant-scopes the client studentId via
      // students.findFirst({ id, tenant_id, deleted_at: null }) and 404s on miss
      // BEFORE the existing/room/academic-year logic. Resolve a valid in-tenant
      // student so each test reaches its real assertion.
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'organization-1',
      });
      // Default low occupancy so the capacity check passes. The suite uses
      // jest.clearAllMocks() (which does NOT reset mockResolvedValue
      // implementations), so a prior describe's count arm (e.g. the R28 cascade
      // deleteDormitory guard's count=9) would otherwise leak in here. Tests
      // that exercise the capacity boundary override this locally.
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
    });

    it('should allocate bed successfully', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null); // no existing
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay1',
      });
      const created = { id: 'ba1', student_id: 's1', bed_number: '1' };
      mockPrismaService.bed_allocations.create.mockResolvedValue(created);

      const result = await service.allocateBed(bedData);

      expect(result).toEqual(created);
      // R9-04: the client studentId is tenant-scoped before any allocation.
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 's1', tenant_id: 'tenant-1', deleted_at: null },
          select: expect.objectContaining({ id: true }),
        }),
      );
      expect(mockPrismaService.bed_allocations.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            student_id: 's1',
            bed_number: '1',
            academic_year_id: 'ay1',
            status: 'occupied',
          }),
        }),
      );
    });

    it('rejects a cross-tenant student_id before any allocation (R9-04)', async () => {
      // Student belongs to another tenant → tenant-scoped findFirst resolves null.
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.allocateBed({ ...bedData, studentId: 'foreign-student' }),
      ).rejects.toThrow('Student not found');

      // No allocation row written, and the guard short-circuits before the
      // existing/room/academic-year reads.
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
      expect(
        mockPrismaService.dormitory_rooms.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('should resolve the room scoped to the caller tenant (R4-07)', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay1',
      });
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'ba1' });

      await service.allocateBed(bedData);

      // The room lookup MUST be tenant-scoped (via the parent dormitory),
      // otherwise a foreign tenant's roomId could be allocated cross-tenant.
      expect(mockPrismaService.dormitory_rooms.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'r1',
            dormitories: { tenant_id: 'tenant-1' },
          }),
        }),
      );
    });

    it('should 404 (no existence leak) when roomId belongs to another tenant (R4-07)', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      // A foreign-tenant room is filtered out by the tenant-scoped where,
      // so the scoped findFirst resolves to null.
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(null);

      await expect(service.allocateBed(bedData)).rejects.toThrow(
        'Room not found',
      );
      // Critically: no allocation row is created against the foreign room.
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when student already has allocation', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'existing',
      });

      await expect(service.allocateBed(bedData)).rejects.toThrow(
        'Student already has an active bed allocation',
      );
    });

    it('should throw NotFoundException when room not found', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(null);

      await expect(service.allocateBed(bedData)).rejects.toThrow(
        'Room not found',
      );
    });

    it('fails closed when the locked room vanishes before delete', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([{ id: 'r1' }]);
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      (mockPrismaService.dormitory_rooms as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 0 });

      await expect(service.deleteRoom('r1', 'tenant-1')).rejects.toThrow(
        'Room not found',
      );
    });

    it('should throw BadRequestException when room is at capacity', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(2),
      );
      // R7-24: occupancy is now counted transactionally (status 'occupied'),
      // not from the room's _count — a full room => occupied >= capacity.
      mockPrismaService.bed_allocations.count.mockResolvedValue(2);

      await expect(service.allocateBed(bedData)).rejects.toThrow(
        'Room is at full capacity',
      );
    });

    it('should throw BadRequestException when no academic year found', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(service.allocateBed(bedData)).rejects.toThrow(
        'No current academic year found for tenant',
      );
    });
  });

  // =========================================================================
  // findExeatRequests (getExeatRequests)
  // =========================================================================
  describe('findExeatRequests', () => {
    beforeEach(() => {
      mockPrismaService.exeat_requests.findMany.mockResolvedValue([]);
    });

    it('should return all exeat requests for a tenant', async () => {
      await service.findExeatRequests('tenant-1');

      expect(mockPrismaService.exeat_requests.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            students: { tenant_id: 'tenant-1', deleted_at: null },
          },
        }),
      );
    });

    it('should filter by studentId', async () => {
      await service.findExeatRequests('tenant-1', { studentId: 's1' });

      expect(mockPrismaService.exeat_requests.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 's1' }),
        }),
      );
    });

    it('should filter by status', async () => {
      await service.findExeatRequests('tenant-1', { status: 'pending' });

      expect(mockPrismaService.exeat_requests.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'pending' }),
        }),
      );
    });

    it('should filter by date range', async () => {
      const fromDate = new Date('2025-01-01');
      const toDate = new Date('2025-12-31');
      await service.findExeatRequests('tenant-1', { fromDate, toDate });

      expect(mockPrismaService.exeat_requests.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            leave_start: { gte: fromDate, lte: toDate },
          }),
        }),
      );
    });
  });

  // =========================================================================
  // approveExeatRequest (approveExeat)
  // =========================================================================
  describe('approveExeatRequest', () => {
    it('should approve a pending exeat request', async () => {
      const request = {
        id: 'e1',
        status: 'pending',
        student_id: 's1',
        custody_fingerprint: EMPTY_CUSTODY_FINGERPRINT,
        policy_version: 1,
      };
      const approved = {
        ...request,
        status: 'approved',
        approved_by: 'admin-1',
      };
      // findFirst is called twice: the NotFound check, then the post-write read.
      mockPrismaService.exeat_requests.findFirst
        .mockResolvedValueOnce(request)
        .mockResolvedValueOnce(approved);
      // Atomic compare-and-set wins (count===1).
      mockPrismaService.exeat_requests.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.approveExeatRequest(
        'e1',
        'tenant-1',
        'admin-1',
        TENANT_WIDE_BOARDING_SCOPE,
        {
          intentId: 'intent-decide-leave-04',
          custodySnapshotRef: EMPTY_CUSTODY_FINGERPRINT,
        },
      );

      if (result === null) throw new Error('Expected the fixture row to exist');
      expect(result.status).toBe('approved');
      expect(
        mockPrismaService.exeat_requests.findFirst.mock.calls[0][0].where,
      ).toEqual({
        id: 'e1',
        tenant_id: 'tenant-1',
        students: { tenant_id: 'tenant-1', deleted_at: null },
      });
      expect(mockPrismaService.exeat_requests.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'e1',
            tenant_id: 'tenant-1',
            status: 'pending',
            custody_fingerprint: EMPTY_CUSTODY_FINGERPRINT,
            policy_version: 1,
            students: { tenant_id: 'tenant-1', deleted_at: null },
          },
          data: expect.objectContaining({
            status: 'approved',
            approved_by: 'admin-1',
          }),
        }),
      );
    });

    it('should throw NotFoundException when request not found', async () => {
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue(null);

      await expect(
        service.approveExeatRequest(
          'bad',
          'tenant-1',
          'admin-1',
          TENANT_WIDE_BOARDING_SCOPE,
          {
            intentId: 'intent-decide-leave-05',
            custodySnapshotRef: null,
          },
        ),
      ).rejects.toThrow('Exeat request not found');
    });

    it('should throw ConflictException when already transitioned (double-approve)', async () => {
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue({
        id: 'e1',
        status: 'pending',
        student_id: 's1',
        custody_fingerprint: EMPTY_CUSTODY_FINGERPRINT,
        policy_version: 1,
      });
      // Concurrent approver already flipped it -> guarded write matches 0 rows.
      mockPrismaService.exeat_requests.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.approveExeatRequest(
          'e1',
          'tenant-1',
          'admin-1',
          TENANT_WIDE_BOARDING_SCOPE,
          {
            intentId: 'intent-decide-leave-06',
            custodySnapshotRef: EMPTY_CUSTODY_FINGERPRINT,
          },
        ),
      ).rejects.toThrow('Request is no longer pending');
    });
  });

  // =========================================================================
  // rejectExeatRequest (rejectExeat)
  // =========================================================================
  describe('rejectExeatRequest', () => {
    it('should reject an exeat request', async () => {
      const request = { id: 'e1', status: 'pending' };
      const rejected = {
        ...request,
        status: 'rejected',
        rejection_reason: 'No reason',
      };
      mockPrismaService.exeat_requests.findFirst
        .mockResolvedValueOnce(request)
        .mockResolvedValueOnce(rejected);
      mockPrismaService.exeat_requests.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.rejectExeatRequest(
        'e1',
        'tenant-1',
        'reviewer-1',
        'No reason',
        TENANT_WIDE_BOARDING_SCOPE,
        { intentId: 'intent-decide-leave-07', custodySnapshotRef: null },
      );

      if (result === null) throw new Error('Expected the fixture row to exist');
      expect(result.status).toBe('rejected');
      expect(
        mockPrismaService.exeat_requests.findFirst.mock.calls[0][0].where,
      ).toEqual({
        id: 'e1',
        tenant_id: 'tenant-1',
        students: { tenant_id: 'tenant-1', deleted_at: null },
      });
      expect(mockPrismaService.exeat_requests.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'e1',
            tenant_id: 'tenant-1',
            status: 'pending',
            students: { tenant_id: 'tenant-1', deleted_at: null },
          },
          data: expect.objectContaining({
            status: 'rejected',
            rejection_reason: 'No reason',
          }),
        }),
      );
    });

    it('should throw NotFoundException when request not found', async () => {
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue(null);

      await expect(
        service.rejectExeatRequest(
          'bad',
          'tenant-1',
          'reviewer-1',
          'reason',
          TENANT_WIDE_BOARDING_SCOPE,
          { intentId: 'intent-decide-leave-08', custodySnapshotRef: null },
        ),
      ).rejects.toThrow('Exeat request not found');
    });

    it('should throw ConflictException when already transitioned', async () => {
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue({
        id: 'e1',
        status: 'pending',
      });
      mockPrismaService.exeat_requests.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.rejectExeatRequest(
          'e1',
          'tenant-1',
          'reviewer-1',
          'reason',
          TENANT_WIDE_BOARDING_SCOPE,
          { intentId: 'intent-decide-leave-09', custodySnapshotRef: null },
        ),
      ).rejects.toThrow('Request is no longer pending');
    });
  });

  // =========================================================================
  // createExeatRequest
  // =========================================================================
  describe('createExeatRequest', () => {
    it('should create an exeat request', async () => {
      const data = {
        student_id: 's1',
        tenant_id: 'tenant-1',
        reason: 'Family',
        leave_start: new Date(),
      };
      const created = { id: 'exeat-1', ...data };
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      // No prior pending exeat for this student/leave_start → not a duplicate.
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue(null);
      mockPrismaService.exeat_requests.create.mockResolvedValue(created);

      const result = await service.createExeatRequest(data as any);

      expect(result).toEqual(created);
      // FK tenant guard (R8-09) scopes the referenced student to the caller.
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true },
      });
      expect(mockPrismaService.exeat_requests.create).toHaveBeenCalledWith({
        data: { ...data, custody_fingerprint: EMPTY_CUSTODY_FINGERPRINT },
      });
    });

    it('rejects a cross-tenant student_id before any write (R8-09)', async () => {
      // Student belongs to another tenant → 404, no exeat row written.
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createExeatRequest({
          student_id: 'foreign-student',
          tenant_id: 'tenant-1',
          reason: 'Family',
          leave_start: new Date(),
        } as any),
      ).rejects.toThrow('Student not found');
      expect(mockPrismaService.exeat_requests.create).not.toHaveBeenCalled();
    });

    // Cross-family child-safety guard: a PARENT-only caller may only file an
    // exeat for a child they are linked to; an unlinked classmate's child 403s.
    it('rejects a PARENT-only caller not linked to the student (cross-family)', async () => {
      mockPrismaService.students.findFirst
        // tenant guard: student is in-tenant
        .mockResolvedValueOnce({ id: 's1' })
        // transaction-current organization/live-state recheck
        .mockResolvedValueOnce({ id: 's1' })
        // self-check inside validateParentChildAccess: caller is not the student
        .mockResolvedValueOnce(null);
      // no guardian link for this parent → ForbiddenException
      mockPrismaService.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.createExeatRequest(
          {
            student_id: 's1',
            tenant_id: 'tenant-1',
            reason: 'Family',
            leave_start: new Date(),
          } as any,
          'parent-user',
          ['parent'],
        ),
      ).rejects.toThrow("You can only access your own children's data");
      expect(mockPrismaService.exeat_requests.create).not.toHaveBeenCalled();
    });

    it('fails closed when a caller identity has no route-authorized roles', async () => {
      mockPrismaService.students.findFirst.mockResolvedValueOnce({ id: 's1' });

      await expect(
        service.createExeatRequest(
          {
            student_id: 's1',
            tenant_id: 'tenant-1',
            reason: 'Family',
            leave_start: new Date(),
          } as any,
          'parent-user',
          [],
        ),
      ).rejects.toThrow(/authorization context/i);
      expect(mockPrismaService.exeat_requests.create).not.toHaveBeenCalled();
    });

    it('allows a PARENT-only caller linked to the student (guardian link)', async () => {
      const data = {
        student_id: 's1',
        tenant_id: 'tenant-1',
        reason: 'Family',
        leave_start: new Date(),
      };
      mockPrismaService.students.findFirst
        .mockResolvedValueOnce({ id: 's1' }) // tenant guard
        .mockResolvedValueOnce({ id: 's1' }) // tx organization recheck
        .mockResolvedValueOnce(null); // not the student themselves
      mockPrismaService.guardians.findFirst.mockResolvedValue({ id: 'g1' });
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue(null);
      mockPrismaService.exeat_requests.create.mockResolvedValue({
        id: 'exeat-1',
        ...data,
      });

      await service.createExeatRequest(data as any, 'parent-user', ['parent']);

      expect(mockPrismaService.guardians.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            user_id: 'parent-user',
            tenant_id: 'tenant-1',
          }),
        }),
      );
      expect(mockPrismaService.exeat_requests.create).toHaveBeenCalled();
    });

    it('lets a staff caller bypass the parent-child guard (hierarchy < 80)', async () => {
      const data = {
        student_id: 's1',
        tenant_id: 'tenant-1',
        reason: 'Family',
        leave_start: new Date(),
      };
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue(null);
      mockPrismaService.exeat_requests.create.mockResolvedValue({
        id: 'exeat-1',
        ...data,
      });

      await service.createExeatRequest(data as any, 'teacher-user', [
        'teacher',
      ]);

      // Staff short-circuit: no guardian lookup, write proceeds.
      expect(mockPrismaService.guardians.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.exeat_requests.create).toHaveBeenCalled();
    });

    it('returns an existing pending exeat instead of filing a duplicate (idempotency)', async () => {
      const leave_start = new Date('2026-06-20T08:00:00.000Z');
      const data = {
        student_id: 's1',
        tenant_id: 'tenant-1',
        reason: 'Family',
        leave_start,
      };
      const existing = { id: 'exeat-existing', status: 'pending', ...data };
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue(existing);

      const result = await service.createExeatRequest(data as any);

      // The pending request is reused; no second row is written to the queue.
      expect(mockPrismaService.exeat_requests.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          student_id: 's1',
          leave_start,
          status: 'pending',
          students: { tenant_id: 'tenant-1', deleted_at: null },
        },
      });
      expect(mockPrismaService.exeat_requests.create).not.toHaveBeenCalled();
      expect(result).toEqual(existing);
      // There is no DB unique constraint for this pending natural key. A
      // tx-scoped advisory lock makes concurrent offline retries serialize.
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      expect(
        mockPrismaService.$executeRaw.mock.calls[0][0].strings.join(''),
      ).toContain('pg_advisory_xact_lock');
      expect(mockPrismaService.$executeRaw.mock.calls[0][0].values).toContain(
        'exeat:tenant-1:s1:2026-06-20T08:00:00.000Z',
      );
    });

    it('rechecks and locks the live student before creating the exeat row', async () => {
      const data = {
        student_id: 's1',
        tenant_id: 'tenant-1',
        reason: 'Family',
        leave_start: new Date(),
      };
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      // Withdrawal committed after the outer guard but while create waited for
      // its idempotency lock, so the transaction-level live lock must now miss.
      mockPrismaService.$queryRaw.mockResolvedValueOnce([]);
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue(null);
      mockPrismaService.exeat_requests.create.mockResolvedValue({
        id: 'stale-exeat',
        ...data,
      });

      await expect(service.createExeatRequest(data as any)).rejects.toThrow(
        'Student not found',
      );

      const lockSql =
        mockPrismaService.$queryRaw.mock.calls[0][0].strings.join('');
      expect(lockSql).toContain('deleted_at IS NULL');
      expect(lockSql).toContain('FOR UPDATE');
      expect(mockPrismaService.exeat_requests.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.exeat_requests.create).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // recordExeatReturn (BP-BOARDING-RETURN-001)
  // =========================================================================
  describe('recordExeatReturn', () => {
    const arrivedAt = new Date('2026-03-27T17:40:00Z');
    const returnInput = {
      intent_id: '6f1f8c9e-1d2a-4b3c-8d4e-5f6a7b8c9d0e',
      arrived_at: arrivedAt.toISOString(),
    };

    it('BP-BOARDING-RETURN-AC-001: a return on a departed leave records the observed arrival, not the expected return time', async () => {
      const request = {
        id: 'e1',
        student_id: 's1',
        status: 'departed',
        sign_out_time: new Date('2026-03-27T08:00:00Z'),
        leave_end: new Date('2026-03-27T18:00:00Z'),
        custody_fingerprint: null,
        return_intent_id: null,
        return_intent_digest: null,
      };
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue(request);
      mockPrismaService.students.findFirst.mockResolvedValue({
        organization_id: 'organization-1',
      });
      mockPrismaService.exeat_requests.updateMany.mockResolvedValue({
        count: 1,
      });

      await service.recordExeatReturn('e1', 'tenant-1', 'house-1', returnInput);

      expect(mockPrismaService.exeat_requests.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'departed' }),
          data: expect.objectContaining({
            status: 'returned',
            sign_in_time: arrivedAt,
            is_late_return: false,
          }),
        }),
      );
    });

    it('should throw NotFoundException when request not found', async () => {
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue(null);

      await expect(
        service.recordExeatReturn('bad', 'tenant-1', 'house-1', returnInput),
      ).rejects.toThrow('Exeat request not found');
    });

    it('BP-BOARDING-RETURN-AC-001: a return with no recorded departure is refused as TRANSITION_OUT_OF_ORDER and kept as a discrepancy', async () => {
      mockPrismaService.exeat_requests.findFirst.mockResolvedValue({
        id: 'e1',
        student_id: 's1',
        status: 'approved',
        sign_out_time: null,
        leave_end: new Date('2026-03-27T18:00:00Z'),
      });
      mockPrismaService.students.findFirst.mockResolvedValue({
        organization_id: 'organization-1',
      });
      mockPrismaService.boarding_return_discrepancies.create.mockResolvedValue({
        id: 'd1',
      });

      await expect(
        service.recordExeatReturn('e1', 'tenant-1', 'house-1', returnInput),
      ).rejects.toThrow('Return requires a recorded departure');
      expect(
        mockPrismaService.exeat_requests.updateMany,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.boarding_return_discrepancies.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          kind: 'RETURN_WITHOUT_DEPARTURE',
          observed_at: arrivedAt,
        }),
      });
    });
  });

  // =========================================================================
  // createMessBill
  // =========================================================================
  describe('createMessBill', () => {
    it('should create a mess bill', async () => {
      const data = {
        tenant_id: 'tenant-1',
        hostel_allocation_id: 'ha-1',
        total_amount: 5000,
        amount_paid: 0,
        billing_period_start: new Date(),
      };
      const created = { id: 'mb-1', ...data };
      mockPrismaService.hostel_allocations.findFirst.mockResolvedValue({
        id: 'ha-1',
        hostel_rooms: {
          university_hostels: { organization_id: 'organization-1' },
        },
        student_program_enrollments: {
          students: { organization_id: 'organization-1' },
        },
      });
      mockPrismaService.mess_bills.create.mockResolvedValue(created);

      const result = await service.createMessBill(data as any);

      expect(result).toEqual(created);
      // FK tenant guard (R8-09 sibling) scopes the allocation to the caller.
      expect(
        mockPrismaService.hostel_allocations.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'ha-1',
            tenant_id: 'tenant-1',
          }),
        }),
      );
      expect(mockPrismaService.mess_bills.create).toHaveBeenCalledWith({
        data: { ...data, payment_status: 'pending' },
      });
    });

    it('refuses an initial collection (B65-C1): no bill is created', async () => {
      await expect(
        service.createMessBill({
          tenant_id: 'tenant-1',
          hostel_allocation_id: 'ha-1',
          total_amount: 431,
          amount_paid: 431,
          billing_period_start: new Date(),
          billing_period_end: new Date(),
        }),
      ).rejects.toMatchObject({ status: 400 });
      expect(mockPrismaService.mess_bills.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant hostel_allocation_id before any write', async () => {
      mockPrismaService.hostel_allocations.findFirst.mockResolvedValue(null);

      await expect(
        service.createMessBill({
          tenant_id: 'tenant-1',
          hostel_allocation_id: 'foreign-allocation',
          total_amount: '5000.00',
          amount_paid: '0.00',
          billing_period_start: new Date(),
        } as any),
      ).rejects.toThrow('Hostel allocation not found');
      expect(mockPrismaService.mess_bills.create).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // findMessBills
  // =========================================================================
  describe('findMessBills', () => {
    beforeEach(() => {
      mockPrismaService.mess_bills.findMany.mockResolvedValue([]);
      mockPrismaService.mess_bills.count.mockResolvedValue(0);
    });

    it('should return all mess bills for a tenant', async () => {
      await service.findMessBills('tenant-1');

      expect(mockPrismaService.mess_bills.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('should filter by hostel allocation id', async () => {
      await service.findMessBills('tenant-1', { hostelAllocationId: 'ha-1' });

      expect(mockPrismaService.mess_bills.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ hostel_allocation_id: 'ha-1' }),
        }),
      );
    });

    it('should filter by payment status', async () => {
      await service.findMessBills('tenant-1', { status: 'paid' });

      expect(mockPrismaService.mess_bills.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ payment_status: 'paid' }),
        }),
      );
    });
  });

  // =========================================================================
  // updateMessBill
  // =========================================================================
  describe('updateMessBill', () => {
    it('should update a mess bill after verifying existence', async () => {
      (mockPrismaService.mess_bills as any).findFirst = jest
        .fn()
        .mockResolvedValueOnce({
          id: 'mb-1',
          total_amount: 100,
          amount_paid: 80,
        })
        .mockResolvedValueOnce({
          id: 'mb-1',
          total_amount: 100,
          amount_paid: 100,
          payment_status: 'paid',
        });
      mockPrismaService.mess_bills.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.updateMessBill(
        'mb-1',
        { total_amount: 80 },
        'tenant-1',
      );

      expect(result?.payment_status).toBe('paid');
      expect(mockPrismaService.mess_bills.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'mb-1',
            tenant_id: 'tenant-1',
          }),
          data: expect.objectContaining({
            total_amount: 80,
            payment_status: 'paid',
          }),
        }),
      );
    });

    it('translates a concurrent database amount conflict to 409', async () => {
      (mockPrismaService.mess_bills as any).findFirst = jest
        .fn()
        .mockResolvedValue({
          id: 'mb-race-tagged',
          total_amount: 100,
          amount_paid: 80,
        });
      mockPrismaService.mess_bills.updateMany.mockRejectedValue({
        code: 'P2004',
      });

      await expect(
        service.updateMessBill(
          'mb-race-tagged',
          { total_amount: 80 },
          'tenant-1',
        ),
      ).rejects.toMatchObject({ status: 409 });
    });

    it('should throw NotFoundException when mess bill not found', async () => {
      (mockPrismaService.mess_bills as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);

      await expect(
        service.updateMessBill('bad', {} as any, 'tenant-1'),
      ).rejects.toThrow('Mess bill not found');
    });

    it('should throw NotFoundException when no tenant context', async () => {
      await expect(
        service.updateMessBill('mb-1', {} as any, ''),
      ).rejects.toThrow('Tenant context required');
    });
  });

  // =========================================================================
  // endBedAllocation
  // =========================================================================
  describe('endBedAllocation', () => {
    const scope = { tenantWide: true, organizationIds: [] };
    beforeEach(() => {
      Object.assign(mockPrismaService, {
        boarding_placement_assignments: {
          findFirst: jest.fn().mockResolvedValue({ id: 'grant-1' }),
        },
        $queryRaw: jest
          .fn()
          .mockResolvedValue([{ dormitory_id: 'd1', organization_id: 'o1' }]),
        $transaction: jest.fn((work: (tx: unknown) => unknown) =>
          work(mockPrismaService),
        ),
      });
    });
    it('should end a bed allocation', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'ba-1',
        status: 'vacated',
      });

      const result = await service.endBedAllocation(
        'ba-1',
        'tenant-1',
        new Date(),
        scope,
        'actor-1',
      );

      if (result === null) throw new Error('Expected the fixture row to exist');
      expect(result.status).toBe('vacated');
    });

    it('should throw NotFoundException when allocation not found', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);

      await expect(
        service.endBedAllocation(
          'bad',
          'tenant-1',
          new Date(),
          scope,
          'actor-1',
        ),
      ).rejects.toThrow('Allocation not found');
    });
  });

  // =========================================================================
  // transitionAllocationStatus
  // =========================================================================
  describe('transitionAllocationStatus', () => {
    it('delegates to the allocations service compare-and-set', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'ba-1',
        status: 'active',
      });

      const result = await service.transitionAllocationStatus(
        'ba-1',
        'tenant-1',
        'active',
      );

      expect(mockPrismaService.bed_allocations.updateMany).toHaveBeenCalledWith(
        {
          where: { id: 'ba-1', tenant_id: 'tenant-1', status: 'pending' },
          data: expect.objectContaining({ status: 'active' }),
        },
      );
      expect(result?.status).toBe('active');
    });

    it('throws when the allocation is no longer pending', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'ba-1',
      });

      await expect(
        service.transitionAllocationStatus('ba-1', 'tenant-1', 'rejected'),
      ).rejects.toThrow('no longer pending');
    });
  });

  // =========================================================================
  // findBedAllocations
  // =========================================================================
  describe('findBedAllocations', () => {
    beforeEach(() => {
      mockPrismaService.bed_allocations.findMany.mockResolvedValue([]);
    });

    it('should return allocations for a tenant', async () => {
      await service.findBedAllocations('tenant-1');

      // R67: the roster always excludes soft-deleted students so a withdrawn
      // child's PII does not resurface on the boarding list.
      expect(mockPrismaService.bed_allocations.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            students: { deleted_at: null, tenant_id: 'tenant-1' },
          }),
        }),
      );
    });

    it('should filter by roomId', async () => {
      await service.findBedAllocations('tenant-1', { roomId: 'r1' });

      expect(mockPrismaService.bed_allocations.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ dormitory_room_id: 'r1' }),
        }),
      );
    });

    it('should filter by studentId', async () => {
      await service.findBedAllocations('tenant-1', { studentId: 's1' });

      expect(mockPrismaService.bed_allocations.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 's1' }),
        }),
      );
    });

    it('should filter by status', async () => {
      await service.findBedAllocations('tenant-1', { status: 'active' });

      expect(mockPrismaService.bed_allocations.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'active' }),
        }),
      );
    });
  });

  // =========================================================================
  // updateRoom
  // =========================================================================
  describe('updateRoom', () => {
    it('should update room after verifying ownership', async () => {
      (mockPrismaService.dormitory_rooms as any).findFirst = jest
        .fn()
        .mockResolvedValueOnce({ id: 'r1' })
        .mockResolvedValueOnce({ id: 'r1', room_number: '102' });
      mockPrismaService.dormitory_rooms.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.updateRoom('r1', 'tenant-1', {
        room_number: '102',
      } as any);

      if (result === null) throw new Error('Expected the fixture row to exist');
      expect(result.room_number).toBe('102');
    });

    it('should throw NotFoundException when room not found', async () => {
      (mockPrismaService.dormitory_rooms as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);

      await expect(
        service.updateRoom('bad', 'tenant-1', {} as any),
      ).rejects.toThrow('Room not found');
    });
  });

  // =========================================================================
  // deleteRoom
  // =========================================================================
  describe('deleteRoom', () => {
    it('should delete room after verifying ownership', async () => {
      (mockPrismaService.dormitory_rooms as any).findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'r1' });
      // R28-sib: no student bed allocations -> the cascade guard lets it through.
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      (mockPrismaService.dormitory_rooms as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.deleteRoom('r1', 'tenant-1');

      expect(result.count).toBe(1);
    });

    it('should throw NotFoundException when room not found', async () => {
      (mockPrismaService.dormitory_rooms as any).findFirst = jest
        .fn()
        .mockResolvedValue(null);
      // The room is now resolved by the FOR UPDATE lock inside the delete
      // transaction, not by a preceding findFirst.
      (mockPrismaService as any).$queryRaw.mockResolvedValueOnce([]);

      await expect(service.deleteRoom('bad', 'tenant-1')).rejects.toThrow(
        'Room not found',
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  // Every jest.fn in the (nested) Prisma double.
  function prismaMockFns(value: unknown): jest.Mock[] {
    if (jest.isMockFunction(value)) return [value];
    if (value !== null && typeof value === 'object') {
      return Object.values(value).flatMap(prismaMockFns);
    }
    return [];
  }
  // Every Prisma call the method makes carries the caller's tenant (as a
  // tenant_id predicate, a tenant id lookup or a raw-SQL parameter); the one
  // exempt call is the caller's own profile lookup by id, which is how the
  // tenant is resolved.
  async function expectEveryQueryScopedToTenant(
    invoke: () => Promise<unknown>,
  ): Promise<void> {
    await expect(invoke()).resolves.not.toBeInstanceOf(Error);
    const calls = prismaMockFns(mockPrismaService).flatMap(
      (fn) => fn.mock.calls as unknown[][],
    );
    expect(calls.length).toBeGreaterThan(0);
    for (const args of calls) {
      const json = JSON.stringify(args);
      const ownProfileLookup = json.startsWith('[{"where":{"id":"user-1"}');
      expect(ownProfileLookup || json.includes('"tenant-1"')).toBe(true);
    }
  }

  it('allocateBed — branch edge cases', async () => {
    // Refusal path: a student outside the caller's tenant is not found by the
    // tenant-scoped lookup, and no bed is allocated.
    mockPrismaService.students.findFirst.mockResolvedValueOnce(null);
    await expect(service.allocateBed(PLACEMENT_INPUT)).rejects.toThrow(
      NotFoundException,
    );
    expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 's1', tenant_id: 'tenant-1', deleted_at: null },
      }),
    );
    expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
  });

  it('getBoardingStats — branch edge cases', async () => {
    mockPrismaService.dormitories.count.mockResolvedValueOnce(1);
    mockPrismaService.dormitory_rooms.count.mockResolvedValueOnce(2);
    mockPrismaService.dormitory_rooms.aggregate.mockResolvedValueOnce({
      _sum: { capacity: 10 },
    });
    mockPrismaService.bed_allocations.count.mockResolvedValueOnce(4);
    mockPrismaService.exeat_requests.count
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
    await expectEveryQueryScopedToTenant(() =>
      service.getBoardingStats('tenant-1'),
    );
  });

  // ====================================================================
  // BRANCH COVERAGE: allocateBed — room at capacity (L169 arm=1)
  // ====================================================================
  describe('allocateBed — room at full capacity', () => {
    it('should throw when room is at capacity with null capacity (L169)', async () => {
      // This case must also reach the bed-boundary refusal in isolation:
      // clearAllMocks does not supply the worlds built by earlier describes.
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'organization-1',
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
      });
      mockPrismaService.$queryRaw
        .mockReset()
        .mockResolvedValue([
          { id: 's1', dormitory_id: 'd1', organization_id: 'organization-1' },
        ]);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue({
        id: 'r1',
        dormitory_id: 'd1',
        capacity: null,
        is_active: true,
        dormitories: {
          gender_restriction: null,
          organization_id: 'organization-1',
        },
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      const allocation = service.allocateBed({
        tenantId: 'tn1',
        roomId: 'r1',
        studentId: 's1',
        bedNumber: '1',
        startDate: new Date('2026-01-15'),
        placementReason: 'House placement',
        intentId: 'intent-null-capacity-01',
        actorId: 'actor-1',
      });
      await expect(allocation).rejects.toBeInstanceOf(BadRequestException);
      await expect(allocation).rejects.toMatchObject({
        response: { message: 'Bed is not a bed of this room' },
      });
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });
  });

  // Branch coverage: L263 arm=1 — fromDate absent, only toDate
  describe('findExeatRequests: only toDate (L263 arm=1)', () => {
    it('should apply only toDate filter', async () => {
      mockPrismaService.exeat_requests.findMany.mockResolvedValueOnce([]);
      mockPrismaService.exeat_requests.count.mockResolvedValueOnce(0);
      const toDate = new Date('2026-06-30');
      await service.findExeatRequests('t1', { toDate });
      const where = {
        tenant_id: 't1',
        students: { tenant_id: 't1', deleted_at: null },
        leave_start: { lte: toDate },
      };
      expect(mockPrismaService.exeat_requests.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      expect(mockPrismaService.exeat_requests.count).toHaveBeenCalledWith({
        where,
      });
    });
  });

  // Branch coverage: L264 arm=1 — toDate absent, only fromDate
  describe('findExeatRequests: only fromDate (L264 arm=1)', () => {
    it('should apply only fromDate filter', async () => {
      mockPrismaService.exeat_requests.findMany.mockResolvedValueOnce([]);
      mockPrismaService.exeat_requests.count.mockResolvedValueOnce(0);
      const fromDate = new Date('2026-01-01');
      await service.findExeatRequests('t1', { fromDate });
      const where = {
        tenant_id: 't1',
        students: { tenant_id: 't1', deleted_at: null },
        leave_start: { gte: fromDate },
      };
      expect(mockPrismaService.exeat_requests.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      expect(mockPrismaService.exeat_requests.count).toHaveBeenCalledWith({
        where,
      });
    });
  });
});

/**
 * BPA-BOARDING D3 (feature 06) occupancy and return proofs through the real
 * BoardingService facade and occupancy helpers, against stateful in-memory
 * tables so presence is only ever what an observation recorded.
 */
describe('BPA-BOARDING D3', () => {
  const TENANT = 'tenant-1';
  const ORG = 'school-a';
  const DORM = 'dorm-1';
  const LEARNER = 'learner-1';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  type Row = Record<string, unknown>;

  function matches(row: Row, where: Row = {}): boolean {
    return Object.entries(where).every(([key, value]) => {
      if (key === 'students') return true; // fixture learner is live, in scope
      if (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value)
      ) {
        if (value instanceof Date) {
          return (row[key] as Date)?.getTime() === value.getTime();
        }
        if ('in' in value) {
          return (value as { in: unknown[] }).in.includes(row[key]);
        }
        return true;
      }
      if (value === null) return row[key] === null || row[key] === undefined;
      return row[key] === value;
    });
  }

  function sortRows(rows: Row[], orderBy: Row | Row[] = []): Row[] {
    const clauses = Array.isArray(orderBy) ? orderBy : [orderBy];
    return [...rows].sort((a, b) => {
      for (const clause of clauses) {
        const [[key, dir]] = Object.entries(clause);
        const x = a[key] instanceof Date ? (a[key] as Date).getTime() : a[key];
        const y = b[key] instanceof Date ? (b[key] as Date).getTime() : b[key];
        if (x === y) continue;
        return (x! < y! ? -1 : 1) * (dir === 'desc' ? -1 : 1);
      }
      return 0;
    });
  }

  function table(rows: Row[]) {
    let seq = 0;
    return {
      rows,
      findFirst: jest.fn(
        async ({ where, orderBy }: { where?: Row; orderBy?: Row[] } = {}) => {
          const hit = sortRows(
            rows.filter((r) => matches(r, where)),
            orderBy,
          )[0];
          return hit ? { ...hit } : null;
        },
      ),
      findMany: jest.fn(
        async ({
          where,
          orderBy,
          distinct,
        }: { where?: Row; orderBy?: Row[]; distinct?: string[] } = {}) => {
          const hits = sortRows(
            rows.filter((r) => matches(r, where)),
            orderBy,
          );
          if (!distinct) return hits.map((r) => ({ ...r }));
          const seen = new Set<unknown>();
          return hits.filter((r) => {
            if (seen.has(r[distinct[0]])) return false;
            seen.add(r[distinct[0]]);
            return true;
          });
        },
      ),
      count: jest.fn(
        async ({ where }: { where?: Row } = {}) =>
          rows.filter((r) => matches(r, where)).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        seq += 1;
        const row = { id: `row-${seq}`, created_at: new Date(seq), ...data };
        rows.push(row);
        return { ...row };
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hits = rows.filter((r) => matches(r, where));
          hits.forEach((r) => Object.assign(r, data));
          return { count: hits.length };
        },
      ),
    };
  }

  function world(leave: Row) {
    const db = {
      students: table([
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: ORG,
          deleted_at: null,
        },
      ]),
      dormitories: table([
        { id: DORM, tenant_id: TENANT, organization_id: ORG },
      ]),
      bed_allocations: table([
        {
          id: 'placement-1',
          tenant_id: TENANT,
          organization_id: ORG,
          dormitory_id: DORM,
          student_id: LEARNER,
          status: 'occupied',
        },
      ]),
      exeat_requests: table([
        {
          id: 'leave-1',
          tenant_id: TENANT,
          student_id: LEARNER,
          leave_end: new Date('2026-03-27T18:00:00Z'),
          sign_in_time: null,
          return_intent_id: null,
          return_intent_digest: null,
          ...leave,
        },
      ]),
      boarding_occupancy_observations: table([]),
      boarding_return_discrepancies: table([]),
      $queryRaw: jest.fn(async () => [{ id: LEARNER }]),
    };
    const prisma = {
      ...db,
      $transaction: jest.fn(async (fn: (tx: typeof db) => unknown) => fn(db)),
    } as unknown as PrismaService;
    const exeat = new BoardingExeatService(prisma);
    const service = new BoardingService(
      {} as never,
      {} as never,
      exeat,
      {} as never,
    );
    const occupancy = async () =>
      (await listDormitoryOccupancy(prisma, TENANT, DORM, {}, SCOPE)) as {
        data: Row[];
        meta: { total: number };
      };
    return { db, prisma, service, occupancy };
  }

  const observe = (prisma: PrismaService, body: Row) =>
    recordOccupancy(prisma, TENANT, SCOPE, 'house-parent-1', {
      learner_id: LEARNER,
      location: 'Hall A - room 3',
      physical_state: 'PRESENT',
      observed_at: '2026-11-10T20:00:00.000Z',
      intent_id: 'intent-obs-1',
      ...body,
    } as never);

  it('BP-BOARDING-OCCUPANCY-AC-001: Occupancy: a placement or granted leave cannot prove presence/absence', async () => {
    const w = world({ status: 'approved', sign_out_time: null });

    // A placement and a granted leave prove neither presence nor absence.
    const before = await w.occupancy();
    expect(before.data).toEqual([
      expect.objectContaining({
        learner_id: LEARNER,
        physical_state: 'NOT_RECORDED',
        location: null,
        observed_at: null,
        observed_by: null,
      }),
    ]);
    expect(w.db.exeat_requests.findFirst).not.toHaveBeenCalled();
    expect(w.db.exeat_requests.findMany).not.toHaveBeenCalled();

    // Recording occupancy, then a duplicate roll-forward, conserves the count.
    await observe(w.prisma, {});
    await observe(w.prisma, {
      intent_id: 'intent-obs-2',
      observed_at: '2026-11-10T21:00:00.000Z',
    });
    const rolled = await w.occupancy();
    expect(rolled.meta.total).toBe(1);
    expect(rolled.data).toHaveLength(1);
    expect(rolled.data[0]).toMatchObject({
      physical_state: 'PRESENT',
      observed_by: 'house-parent-1',
    });

    // A simultaneous contradicting move exposes uncertainty for reconciliation.
    const err = await observe(w.prisma, {
      intent_id: 'intent-obs-3',
      location: 'Hall B - room 1',
      physical_state: 'ABSENT',
      observed_at: '2026-11-10T21:00:00.000Z',
    }).catch((e: { getStatus(): number; getResponse(): unknown }) => e);
    expect((err as { getStatus(): number }).getStatus()).toBe(409);
    expect((err as { getResponse(): unknown }).getResponse()).toMatchObject({
      code: 'BOARDING.OCCUPANCY.UNCERTAIN_STATE',
    });
    const after = await w.occupancy();
    expect(after.meta.total).toBe(1);
    expect(after.data[0]).toMatchObject({ physical_state: 'NOT_RECORDED' });
    expect(
      w.db.boarding_occupancy_observations.rows.filter((r) => r.uncertain),
    ).toHaveLength(1);
  });

  it('BP-BOARDING-RETURN-AC-001: Return: expected return time is not observed arrival', async () => {
    const departedAt = new Date('2026-03-25T08:05:00Z');
    const w = world({ status: 'departed', sign_out_time: departedAt });

    // Left unrecorded past the expected return time: no arrival is inferred.
    const pending = await w.occupancy();
    expect(pending.data[0]).toMatchObject({ physical_state: 'NOT_RECORDED' });
    expect(w.db.exeat_requests.rows[0]).toMatchObject({
      status: 'departed',
      sign_in_time: null,
    });

    // The recorded return uses the observed arrival, not leave_end.
    const input = {
      intent_id: 'intent-return-1',
      arrived_at: '2026-03-28T09:30:00.000Z',
    };
    await w.service.recordExeatReturn(
      'leave-1',
      TENANT,
      'house-parent-1',
      input,
      SCOPE,
    );
    const leave = w.db.exeat_requests.rows[0];
    expect(leave.status).toBe('returned');
    expect(leave.sign_in_time).toEqual(new Date(input.arrived_at));
    expect(leave.sign_in_time).not.toEqual(leave.leave_end);
    expect(leave.is_late_return).toBe(true);

    // Duplicate capture restores occupancy once.
    await w.service.recordExeatReturn(
      'leave-1',
      TENANT,
      'house-parent-1',
      input,
      SCOPE,
    );
    expect(w.db.boarding_occupancy_observations.rows).toHaveLength(1);
    expect(w.db.boarding_occupancy_observations.rows[0]).toMatchObject({
      physical_state: 'PRESENT',
      observed_at: new Date(input.arrived_at),
    });
    expect((await w.occupancy()).data[0]).toMatchObject({
      physical_state: 'PRESENT',
    });

    // A conflicting second capture is refused and stays visible as a discrepancy.
    const err = await w.service
      .recordExeatReturn(
        'leave-1',
        TENANT,
        'house-parent-2',
        {
          intent_id: 'intent-return-2',
          arrived_at: '2026-03-28T10:00:00.000Z',
        },
        SCOPE,
      )
      .catch((e: { getResponse(): unknown }) => e);
    expect((err as { getResponse(): unknown }).getResponse()).toMatchObject({
      code: 'ALREADY_RETURNED',
    });
    expect(w.db.boarding_return_discrepancies.rows).toEqual([
      expect.objectContaining({
        kind: 'DUPLICATE_RETURN',
        organization_id: ORG,
        exeat_id: 'leave-1',
      }),
    ]);
    expect(w.db.boarding_occupancy_observations.rows).toHaveLength(1);
  });
});
