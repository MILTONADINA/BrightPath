import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { placementEffectDigest } from './boarding-placement-effect.helper';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

describe('BoardingAllocationsService', () => {
  let service: BoardingAllocationsService;

  const mockPrismaService = {
    bed_allocations: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    dormitory_rooms: {
      findFirst: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
    },
    boarding_placement_policy_versions: {
      findFirst: jest.fn(),
    },
    // BP-BOARDING-PLACE-001: the BOARDING_PLACE grant for the room's dormitory.
    boarding_placement_assignments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'grant-1' }),
    },
    // US-06.3: the placement list projects the latest physical observation.
    boarding_occupancy_observations: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    students: {
      findFirst: jest.fn(),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 's1' }]),
    // R7-24: allocateBed wraps the capacity recount + create in an interactive
    // transaction. Run the callback against the same mocked delegates so the
    // recount/create assertions still observe the calls.
    $transaction: jest.fn((cb) => cb(mockPrismaService)),
  };

  const allocInput = {
    studentId: 's1',
    roomId: 'r1',
    bedNumber: '1',
    startDate: new Date('2024-01-15'),
    tenantId: 'tenant-1',
    placementReason: 'House placement',
    intentId: '60000000-0000-4000-8000-0000000000a1',
    actorId: '40000000-0000-4000-8000-0000000000a1',
  };
  const ownedRoom = (capacity = 4) => ({
    id: 'r1',
    dormitory_id: 'd1',
    capacity,
    dormitories: {
      gender_restriction: null,
      organization_id: 'organization-1',
    },
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardingAllocationsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();
    service = module.get<BoardingAllocationsService>(
      BoardingAllocationsService,
    );
    // R9-04: allocateBed now tenant-validates the studentId before the create.
    // Default the guard to a tenant-owned student so the pre-existing happy-path
    // tests still reach the capacity/create logic; the FK-tenant tests below
    // override this per-case.
    mockPrismaService.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'organization-1',
    });
    mockPrismaService.$queryRaw
      .mockReset()
      .mockResolvedValue([
        { id: 'locked', dormitory_id: 'd1', organization_id: 'organization-1' },
      ]);
    // BP-BOARDING-PLACE-001: a configured policy (no review required) is the
    // default for the happy-path placement tests; policy-specific cases override it.
    mockPrismaService.boarding_placement_policy_versions.findFirst.mockResolvedValue(
      {
        version: 1,
        inclusive_placement_review: false,
        safeguarding_review_required: false,
      },
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('allocateBed capacity guard (R5-08)', () => {
    it('counts beds by the same canonical "occupied" status that create writes', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.bed_allocations.count.mockResolvedValue(1);
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await service.allocateBed(allocInput);

      // The occupancy recount and the persisted row must agree on the status
      // value, otherwise the guard is dead and reads always report 0 occupied.
      const countArg = mockPrismaService.bed_allocations.count.mock.calls[0][0];
      expect(countArg.where.status).toBe('occupied');
      expect(countArg.where.dormitory_room_id).toBe('r1');

      const createArg =
        mockPrismaService.bed_allocations.create.mock.calls[0][0];
      expect(createArg.data.status).toBe('occupied');
      expect(createArg.data.status).toBe(countArg.where.status);
    });

    it('rejects allocation when occupied beds already meet capacity', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(2),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(2);

      await expect(service.allocateBed(allocInput)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('allows allocation when occupied beds are below capacity', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.bed_allocations.count.mockResolvedValue(3);
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await expect(service.allocateBed(allocInput)).resolves.toEqual({
        id: 'a1',
      });
      expect(mockPrismaService.bed_allocations.create).toHaveBeenCalledTimes(1);
    });

    it('R7-24: recounts capacity inside a serializable $transaction (TOCTOU guard)', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.bed_allocations.count.mockResolvedValue(2);
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await service.allocateBed(allocInput);

      // The capacity recount + create must run inside an interactive
      // transaction with Serializable isolation so concurrent allocations
      // cannot both pass the guard and over-fill the room.
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      const txOpts = mockPrismaService.$transaction.mock.calls[0][1];
      expect(txOpts.isolationLevel).toBe('Serializable');
    });

    it('retries P2034 so the losing last-bed request observes full capacity instead of HTTP 500', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(4);
      mockPrismaService.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('write conflict', {
          code: 'P2034',
          clientVersion: 'test',
        }),
      );

      await expect(service.allocateBed(allocInput)).rejects.toThrow(
        'Room is at full capacity',
      );
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('maps a persistent P2034 to a retryable conflict after three attempts', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      const conflict = new Prisma.PrismaClientKnownRequestError(
        'write conflict',
        { code: 'P2034', clientVersion: 'test' },
      );
      mockPrismaService.$transaction
        .mockRejectedValueOnce(conflict)
        .mockRejectedValueOnce(conflict)
        .mockRejectedValueOnce(conflict);

      await expect(service.allocateBed(allocInput)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(3);
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('R7-24: the capacity overflow check happens inside the transaction (after the recount)', async () => {
      // Simulate a concurrent insert landing between the pre-tx room lookup and
      // the in-tx recount: the recount now sees the room full and must abort
      // before create — proving the guard is enforced atomically, not by the
      // stale pre-read.
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      // Recount inside the tx returns a full room.
      mockPrismaService.bed_allocations.count.mockResolvedValue(4);

      await expect(service.allocateBed(allocInput)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('blocks a student who already holds an occupied allocation', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'existing',
      });

      await expect(service.allocateBed(allocInput)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      // The duplicate-check filter must use the canonical "occupied" status.
      // FR-012: the intent replay read runs first, so select the duplicate check.
      const calls: Array<[{ where: { status?: string; tenant_id?: string } }]> =
        mockPrismaService.bed_allocations.findFirst.mock.calls;
      const dupArg = calls
        .map(([arg]) => arg)
        .find((arg) => arg.where.status === 'occupied');
      expect(dupArg?.where.status).toBe('occupied');
      expect(dupArg?.where.tenant_id).toBe('tenant-1');
    });

    it('scopes the room lookup to the caller tenant', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(null);

      await expect(service.allocateBed(allocInput)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      const roomArg =
        mockPrismaService.dormitory_rooms.findFirst.mock.calls[0][0];
      expect(roomArg.where.dormitories.tenant_id).toBe('tenant-1');
    });
  });

  describe('allocateBed student FK tenant guard (R9-04)', () => {
    it('rejects a studentId that is not in the caller tenant (cross-tenant FK)', async () => {
      // The student belongs to tenant-2 (or is soft-deleted): the tenant-scoped
      // lookup returns null, so the allocation must 404 BEFORE any duplicate /
      // room / capacity work and BEFORE the create — closing the FK-on-create
      // cross-tenant PII leak through findBedAllocations's include:{students}.
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(service.allocateBed(allocInput)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      const studentArg = mockPrismaService.students.findFirst.mock.calls[0][0];
      expect(studentArg.where.id).toBe('s1');
      expect(studentArg.where.tenant_id).toBe('tenant-1');
      expect(studentArg.where.deleted_at).toBeNull();
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
      // The guard runs before the duplicate-allocation read and the room lookup.
      expect(
        mockPrismaService.dormitory_rooms.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('validates the student tenant before allocating for an owned student', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'organization-1',
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await expect(service.allocateBed(allocInput)).resolves.toEqual({
        id: 'a1',
      });
      // Preflight plus transaction-current organization/live-state recheck.
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledTimes(2);
      const createArg =
        mockPrismaService.bed_allocations.create.mock.calls[0][0];
      expect(createArg.data.student_id).toBe('s1');
    });

    it('rechecks and locks the live student inside the write transaction', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'organization-1',
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      // Withdrawal committed after the outer guard but before the transaction.
      mockPrismaService.$queryRaw.mockResolvedValueOnce([]);
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await expect(service.allocateBed(allocInput)).rejects.toThrow(
        'Student not found',
      );

      const lockSql =
        mockPrismaService.$queryRaw.mock.calls[0][0].strings.join('');
      expect(lockSql).toContain('deleted_at IS NULL');
      expect(lockSql).toContain('FOR UPDATE');
      expect(mockPrismaService.bed_allocations.count).not.toHaveBeenCalled();
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('rechecks an active allocation after taking the student row lock', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'organization-1',
      });
      mockPrismaService.bed_allocations.findFirst
        .mockResolvedValueOnce(null) // outer preflight missed the racing insert
        .mockResolvedValueOnce({ id: 'winner' }); // in-tx recheck sees it
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });

      await expect(service.allocateBed(allocInput)).rejects.toThrow(
        'Student already has an active bed allocation',
      );

      expect(mockPrismaService.bed_allocations.findFirst).toHaveBeenCalledTimes(
        2,
      );
      expect(mockPrismaService.bed_allocations.count).not.toHaveBeenCalled();
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('locks and rechecks the selected current year inside the transaction', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'organization-1',
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.$queryRaw
        .mockResolvedValueOnce([{ id: 's1' }])
        // Rollover committed after the service lookup but before the tx write.
        .mockResolvedValueOnce([]);

      await expect(service.allocateBed(allocInput)).rejects.toThrow(
        'Academic year changed; retry the request',
      );

      const yearLockSql =
        mockPrismaService.$queryRaw.mock.calls[1][0].strings.join('');
      expect(yearLockSql).toContain('is_current = true');
      expect(yearLockSql).toContain('FOR UPDATE');
      expect(mockPrismaService.bed_allocations.count).not.toHaveBeenCalled();
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });
  });

  describe('allocateBed dormitory gender_restriction guard', () => {
    const roomWith = (gender_restriction: string | null) => ({
      id: 'r1',
      dormitory_id: 'd1',
      capacity: 4,
      dormitories: {
        gender_restriction,
        organization_id: 'organization-1',
      },
    });

    beforeEach(() => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });
    });

    it('rejects allocating a female student into a male-restricted dormitory', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        gender: 'female',
        organization_id: 'organization-1',
      });
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        roomWith('male'),
      );

      await expect(service.allocateBed(allocInput)).rejects.toThrow(
        'Dormitory is restricted to male students',
      );
      // Blocked inside the locked transaction before any write.
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      // The guard must be fed transaction-current data: the room re-read pulls
      // the dormitory's gender restriction and the gender read is tenant-scoped.
      const roomArg =
        mockPrismaService.dormitory_rooms.findFirst.mock.calls[0][0];
      expect(roomArg.include.dormitories.select.gender_restriction).toBe(true);
      const genderArg = mockPrismaService.students.findFirst.mock.calls[1][0];
      expect(genderArg.select).toEqual({
        gender: true,
        organization_id: true,
      });
      expect(genderArg.where.tenant_id).toBe('tenant-1');
      expect(genderArg.where.id).toBe('s1');
    });

    it('rejects a male student in a female-restricted dormitory (BadRequest)', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        gender: 'male',
        organization_id: 'organization-1',
      });
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        roomWith('female'),
      );
      await expect(service.allocateBed(allocInput)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('allows a matching gender, case-insensitively (legacy "Male" row)', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        gender: 'MALE',
        organization_id: 'organization-1',
      });
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        roomWith('Male'),
      );
      await expect(service.allocateBed(allocInput)).resolves.toEqual({
        id: 'a1',
      });
    });

    it('treats a mixed dormitory as unrestricted', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        gender: 'female',
        organization_id: 'organization-1',
      });
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        roomWith('mixed'),
      );
      await expect(service.allocateBed(allocInput)).resolves.toEqual({
        id: 'a1',
      });
    });

    it('treats a NULL gender_restriction as unrestricted', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        gender: 'other',
        organization_id: 'organization-1',
      });
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        roomWith(null),
      );
      await expect(service.allocateBed(allocInput)).resolves.toEqual({
        id: 'a1',
      });
    });
  });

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
    it('AS-PR-AC10: an actor with no BOARDING_PLACE grant ends nothing', async () => {
      Object.assign(mockPrismaService, {
        boarding_placement_assignments: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
      });
      mockPrismaService.bed_allocations.updateMany.mockClear();

      await expect(
        service.endBedAllocation(
          'a1',
          'tenant-1',
          new Date('2024-06-30'),
          scope,
          'actor-without-grant',
        ),
      ).rejects.toMatchObject({
        response: { code: 'BOARDING_CAPABILITY_REQUIRED' },
      });
      expect(
        mockPrismaService.bed_allocations.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('vacates a tenant-owned allocation', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'a1',
        status: 'vacated',
      });

      const end = new Date('2024-06-30');
      await service.endBedAllocation('a1', 'tenant-1', end, scope, 'actor-1');

      expect(mockPrismaService.bed_allocations.findFirst).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 'tenant-1' },
      });
      const updateArg =
        mockPrismaService.bed_allocations.updateMany.mock.calls[0][0];
      expect(updateArg.where.status).toBe('occupied');
      expect(updateArg.where.allocation_date).toEqual({ lte: end });
      expect(updateArg.data.status).toBe('vacated');
      expect(updateArg.data.deallocation_date).toBe(end);
    });

    it('throws when the allocation is not in the caller tenant', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      await expect(
        service.endBedAllocation(
          'a1',
          'tenant-1',
          new Date(),
          scope,
          'actor-1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.bed_allocations.updateMany).toHaveBeenCalled();
    });
  });

  describe('transitionAllocationStatus', () => {
    it('compare-and-sets a pending allocation to active (tenant-scoped)', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'a1',
        status: 'active',
      });

      const result = await service.transitionAllocationStatus(
        'a1',
        'tenant-1',
        'active',
      );

      const arg = mockPrismaService.bed_allocations.updateMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        id: 'a1',
        tenant_id: 'tenant-1',
        status: 'pending',
      });
      expect(arg.data.status).toBe('active');
      expect(arg.data.allocation_date).toBeInstanceOf(Date);
      expect(result).toEqual({ id: 'a1', status: 'active' });
    });

    it('stamps allocation_date as the tenant-local UTC-midnight date, not the raw instant (UTC+3 near midnight)', async () => {
      // allocation_date is @db.Date. At 2026-07-18T23:00Z a UTC+3 tenant's local
      // day has already rolled to 2026-07-19; the approved allocation_date must be
      // that tenant-local calendar date at UTC midnight, NOT new Date() which
      // Postgres would truncate to the UTC 18th (off-by-one east of UTC).
      jest.useFakeTimers().setSystemTime(new Date('2026-07-18T23:00:00.000Z'));
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'a1',
        status: 'active',
      });

      await service.transitionAllocationStatus('a1', 'tenant-1', 'active');

      const arg = mockPrismaService.bed_allocations.updateMany.mock.calls[0][0];
      expect(arg.data.allocation_date.getTime()).toBe(
        Date.parse('2026-07-19T00:00:00.000Z'),
      );
      jest.useRealTimers();
    });

    it('does not stamp allocation_date when rejecting', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'a1',
        status: 'rejected',
      });

      await service.transitionAllocationStatus('a1', 'tenant-1', 'rejected');
      const arg = mockPrismaService.bed_allocations.updateMany.mock.calls[0][0];
      expect(arg.data.status).toBe('rejected');
      expect(arg.data.allocation_date).toBeUndefined();
    });

    it('throws NotFound when no such allocation in the caller tenant', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      await expect(
        service.transitionAllocationStatus('a1', 'tenant-1', 'active'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws Conflict when the allocation is no longer pending', async () => {
      mockPrismaService.bed_allocations.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'a1',
      });
      await expect(
        service.transitionAllocationStatus('a1', 'tenant-1', 'active'),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('findBedAllocations', () => {
    it('scopes by tenant and bounds the result set to the default page size', async () => {
      mockPrismaService.bed_allocations.findMany.mockResolvedValue([]);
      await service.findBedAllocations('tenant-1', { roomId: 'r1' });
      const arg = mockPrismaService.bed_allocations.findMany.mock.calls[0][0];
      expect(arg.where.tenant_id).toBe('tenant-1');
      expect(arg.where.dormitory_room_id).toBe('r1');
      expect(arg.take).toBe(21);
    });

    it('rejects a requested limit above 100', async () => {
      mockPrismaService.bed_allocations.findMany.mockResolvedValue([]);
      await expect(
        service.findBedAllocations('tenant-1', { limit: 500 }),
      ).rejects.toThrow('limit must be an integer from 1 to 100');
    });

    it('applies a case-insensitive students relation filter when search is provided', async () => {
      mockPrismaService.bed_allocations.findMany.mockResolvedValue([]);
      await service.findBedAllocations('tenant-1', {
        search: 'ada',
        limit: 50,
      });
      const arg = mockPrismaService.bed_allocations.findMany.mock.calls[0][0];
      expect(arg.take).toBe(51);
      // R67: soft-deleted students are always excluded, alongside the search OR.
      expect(arg.where.students).toEqual({
        deleted_at: null,
        tenant_id: 'tenant-1',
        OR: [
          { first_name: { contains: 'ada', mode: 'insensitive' } },
          { last_name: { contains: 'ada', mode: 'insensitive' } },
          { admission_number: { contains: 'ada', mode: 'insensitive' } },
        ],
      });
    });

    it('R67: always excludes soft-deleted students (no resurfaced roster PII)', async () => {
      mockPrismaService.bed_allocations.findMany.mockResolvedValue([]);
      await service.findBedAllocations('tenant-1', { search: '   ' });
      const arg = mockPrismaService.bed_allocations.findMany.mock.calls[0][0];
      // Blank search → no OR, but the deleted_at:null guard still applies.
      expect(arg.where.students).toEqual({
        deleted_at: null,
        tenant_id: 'tenant-1',
      });
      expect(arg.where.dormitories).toEqual({ tenant_id: 'tenant-1' });
      expect(arg.where.dormitory_rooms).toEqual({
        tenant_id: 'tenant-1',
        dormitories: { tenant_id: 'tenant-1' },
      });
    });

    it('PII clamp: projects identity fields only, never banned student columns', async () => {
      mockPrismaService.bed_allocations.findMany.mockResolvedValue([]);
      await service.findBedAllocations('tenant-1', { roomId: 'r1' });
      const arg = mockPrismaService.bed_allocations.findMany.mock.calls[0][0];
      expect(arg.include.students).toEqual({ select: STUDENT_IDENTITY_SELECT });
      const studentSelect = arg.include.students.select;
      expect(studentSelect.national_id).toBeUndefined();
      expect(studentSelect.date_of_birth).toBeUndefined();
      expect(
        Object.keys(studentSelect).some((k: string) =>
          k.startsWith('guardian_'),
        ),
      ).toBe(false);
    });
  });

  describe('BPA-BOARDING D3', () => {
    const codeOf = async (promise: Promise<unknown>) => {
      const err = await promise.catch((e: unknown) => e);
      return err as BadRequestException | ConflictException;
    };

    it('US-06.2 / BP-BOARDING-PLACE-AC-001: Placement: a generic school role or availability count cannot assign a bed', async () => {
      // A bed already held by a live occupant is refused with BED_TAKEN, even
      // when the room still has a free-count (availability) and the student is
      // unplaced. The count alone must never decide the bed.
      mockPrismaService.bed_allocations.findFirst.mockImplementation(
        ({ where }: { where: { bed_number?: string } }) =>
          Promise.resolve(where.bed_number ? { id: 'a0' } : null),
      );
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(4),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(1);

      const err = await codeOf(service.allocateBed(allocInput));
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({ code: 'BED_TAKEN' });
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('US-06.2 / BP-BOARDING-PLACE-AC-001: a gender-restricted or already-placed learner is refused with NOT_ELIGIBLE', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        gender: 'female',
        organization_id: 'organization-1',
      });
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue({
        ...ownedRoom(4),
        dormitories: {
          gender_restriction: 'male',
          organization_id: 'organization-1',
        },
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });

      const err = await codeOf(service.allocateBed(allocInput));
      expect(err).toBeInstanceOf(BadRequestException);
      expect(err.getResponse()).toMatchObject({ code: 'NOT_ELIGIBLE' });
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('US-06.2 / BP-BOARDING-PLACE-AC-001: a database live-bed unique violation maps to BED_TAKEN, not HTTP 500', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(4),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
          meta: { target: 'uq_bed_allocations_live_bed' },
        }),
      );

      const err = await codeOf(service.allocateBed(allocInput));
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({ code: 'BED_TAKEN' });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });
  });
  describe('FR-002 placement policy (BP-BOARDING-PLACE-001)', () => {
    const codeOfPlacement = async (promise: Promise<unknown>) => {
      const err = await promise.catch((e: unknown) => e);
      return err as ConflictException | BadRequestException;
    };

    beforeEach(() => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(4),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
    });

    it('US-06.2 / BP-BOARDING-PLACE-AC-001: a school with no configured placement policy refuses the placement with PLACEMENT_POLICY_NOT_CONFIGURED and writes nothing', async () => {
      mockPrismaService.boarding_placement_policy_versions.findFirst.mockResolvedValue(
        null,
      );

      const err = await codeOfPlacement(service.allocateBed(allocInput));
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({
        code: 'PLACEMENT_POLICY_NOT_CONFIGURED',
      });
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('US-06.2 / BP-BOARDING-PLACE-AC-001: a placement under a review-requiring policy without a review note is refused with SAFEGUARDING_REVIEW_REQUIRED', async () => {
      mockPrismaService.boarding_placement_policy_versions.findFirst.mockResolvedValue(
        {
          version: 3,
          inclusive_placement_review: false,
          safeguarding_review_required: true,
        },
      );

      const err = await codeOfPlacement(service.allocateBed(allocInput));
      expect(err).toBeInstanceOf(BadRequestException);
      expect(err.getResponse()).toMatchObject({
        code: 'SAFEGUARDING_REVIEW_REQUIRED',
      });
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('US-06.2 / BP-BOARDING-PLACE-AC-001: a reviewed placement stores its reason, the policy version in force and the review note, and no welfare detail', async () => {
      mockPrismaService.boarding_placement_policy_versions.findFirst.mockResolvedValue(
        {
          version: 3,
          inclusive_placement_review: false,
          safeguarding_review_required: true,
        },
      );
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await service.allocateBed({
        ...allocInput,
        safeguardingReviewNote: 'Reviewed by safeguarding lead',
      });

      expect(mockPrismaService.bed_allocations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          placement_reason: 'House placement',
          placement_policy_version: 3,
          safeguarding_review_note: 'Reviewed by safeguarding lead',
        }),
      });
      const data = mockPrismaService.bed_allocations.create.mock.calls[0][0]
        .data as Record<string, unknown>;
      expect(Object.keys(data)).not.toEqual(
        expect.arrayContaining(['welfare', 'health', 'conduct', 'counselling']),
      );
    });
  });

  describe('FR-012 intent-bound placement effect (BP-BOARDING-PLACE-001)', () => {
    const digestOf = () => placementEffectDigest(allocInput);
    const codeOfPlacement = async (promise: Promise<unknown>) => {
      const err = await promise.catch((e: unknown) => e);
      return err as ConflictException | BadRequestException;
    };

    beforeEach(() => {
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
    });

    it('FR-012 a new placement declares ZERO_OR_ONE under its intent, digest and actor', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await service.allocateBed(allocInput);

      expect(mockPrismaService.bed_allocations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          intent_id: allocInput.intentId,
          effect_digest: digestOf(),
          effect_cardinality: 'ZERO_OR_ONE',
          allocated_by: allocInput.actorId,
        }),
      });
    });

    it('FR-012 a replay of the same intent and payload returns the stored placement and writes nothing', async () => {
      const stored = {
        id: 'a1',
        intent_id: allocInput.intentId,
        effect_digest: digestOf(),
      };
      mockPrismaService.bed_allocations.findFirst.mockImplementation(
        async (args: { where: { intent_id?: string } }) =>
          args.where.intent_id ? stored : null,
      );

      await expect(service.allocateBed(allocInput)).resolves.toBe(stored);
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
      expect(mockPrismaService.bed_allocations.count).not.toHaveBeenCalled();
    });

    it('FR-012 the same intent with a different payload is INTENT_CONFLICT and writes nothing', async () => {
      mockPrismaService.bed_allocations.findFirst.mockImplementation(
        async (args: { where: { intent_id?: string } }) =>
          args.where.intent_id
            ? {
                id: 'a1',
                intent_id: allocInput.intentId,
                effect_digest: 'other',
              }
            : null,
      );

      const err = await codeOfPlacement(service.allocateBed(allocInput));
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({ code: 'INTENT_CONFLICT' });
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('FR-012 the intent replay read is tenant-predicated', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await service.allocateBed(allocInput);

      const reads: Array<{
        where: { intent_id?: string; tenant_id?: string };
      }> = mockPrismaService.bed_allocations.findFirst.mock.calls.map(
        (call: [{ where: { intent_id?: string; tenant_id?: string } }]) =>
          call[0],
      );
      const replayRead = reads.find(
        (arg) => arg.where.intent_id === allocInput.intentId,
      );
      expect(replayRead?.where.tenant_id).toBe('tenant-1');
    });

    it('FR-012 a racing duplicate under the same intent resolves to the winner when the payload matches', async () => {
      const expected = {
        id: 'w1',
        intent_id: allocInput.intentId,
        effect_digest: digestOf(),
      };
      let winner: typeof expected | null = null;
      mockPrismaService.bed_allocations.findFirst.mockImplementation(
        async (args: { where: { intent_id?: string } }) =>
          args.where.intent_id ? winner : null,
      );
      mockPrismaService.bed_allocations.create.mockImplementationOnce(
        async () => {
          winner = expected;
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
            meta: { target: 'uq_bed_allocations_tenant_intent' },
          });
        },
      );

      await expect(service.allocateBed(allocInput)).resolves.toBe(expected);
    });
  });

  describe('FR-013 physical state projection (BP-BOARDING-OCCUPANCY-001)', () => {
    it('FR-013 a placement row never reports presence: physical_state is NOT_RECORDED', async () => {
      mockPrismaService.bed_allocations.findMany.mockResolvedValue([
        {
          id: 'a1',
          status: 'occupied',
          created_at: new Date('2026-11-10T00:00:00Z'),
        },
      ]);
      mockPrismaService.bed_allocations.count.mockResolvedValue(1);

      const page = await service.findBedAllocations('tenant-1', {});

      expect(page.data).toHaveLength(1);
      expect(page.data[0]).toMatchObject({
        id: 'a1',
        physical_state: 'NOT_RECORDED',
      });
      expect(page.data[0].physical_state).not.toBe('PRESENT');
      expect(page.data[0].physical_state).not.toBe('ABSENT');
    });
  });

  describe('INV-TENANCY-001 FR-011 / INV-CONC-001 INV-CONC-002 INV-CONC-008 FR-012 placement proofs', () => {
    const SCHOOL = 'organization-1';
    const schoolScope = { tenantWide: false, organizationIds: [SCHOOL] };
    const scopedInput = { ...allocInput, organizationScope: schoolScope };
    const rawSql = () =>
      mockPrismaService.$queryRaw.mock.calls.map(
        (c: [{ strings: string[]; values: unknown[] }]) => ({
          sql: c[0].strings.join('?'),
          values: c[0].values,
        }),
      );

    beforeEach(() => {
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(
        ownedRoom(),
      );
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });
    });

    it('INV-TENANCY-001 FR-011: every placement query and write is pinned to the caller tenant and the leaf school', async () => {
      await service.allocateBed(scopedInput);

      const reads = [
        ...mockPrismaService.bed_allocations.findFirst.mock.calls,
        ...mockPrismaService.bed_allocations.count.mock.calls,
      ].map((c: [{ where: Record<string, unknown> }]) => c[0].where);
      expect(reads.length).toBeGreaterThanOrEqual(3);
      for (const where of reads) {
        expect(where.tenant_id).toBe('tenant-1');
        expect(JSON.stringify(where)).toContain(SCHOOL);
      }
      const roomRead =
        mockPrismaService.dormitory_rooms.findFirst.mock.calls[0][0].where;
      expect(roomRead.dormitories).toEqual({
        tenant_id: 'tenant-1',
        organization_id: SCHOOL,
      });
      const studentRead =
        mockPrismaService.students.findFirst.mock.calls[0][0].where;
      expect(studentRead).toMatchObject({
        tenant_id: 'tenant-1',
        organization_id: { in: [SCHOOL] },
      });
      const write = mockPrismaService.bed_allocations.create.mock.calls[0][0];
      expect(write.data.tenant_id).toBe('tenant-1');
      // The write's dormitory leaf comes from the room read pinned to SCHOOL.
      expect(write.data.dormitory_id).toBe(ownedRoom().dormitory_id);
      expect(ownedRoom().dormitories.organization_id).toBe(SCHOOL);
      expect(roomRead.dormitories.organization_id).toBe(SCHOOL);
      const roomLock = rawSql().find((q) => /FOR UPDATE OF r, d/.test(q.sql));
      expect(roomLock).toBeDefined();
      expect(roomLock?.values).toContain('tenant-1');
      expect(roomLock?.values).toContain(SCHOOL);
      expect(roomLock?.sql).toMatch(/AND d\.organization_id IN \(/);
      for (const { sql, values } of rawSql()) {
        expect(values).toContain('tenant-1');
        expect(sql).toMatch(/tenant_id/);
      }
    });

    it('INV-TENANCY-001 FR-011: a caller scoped to another school cannot see or place into the room and nothing is written', async () => {
      // Emulate the database: the room lock matches only when the scope SQL
      // value equals the room's school; every other lock row is found.
      mockPrismaService.$queryRaw
        .mockReset()
        .mockImplementation((q: { strings: string[]; values: unknown[] }) =>
          Promise.resolve(
            /FOR UPDATE OF r, d/.test(q.strings.join('?')) &&
              !q.values.includes(SCHOOL)
              ? []
              : [{ id: 's1' }],
          ),
        );

      await expect(
        service.allocateBed({
          ...scopedInput,
          organizationScope: {
            tenantWide: false,
            organizationIds: ['organization-2'],
          },
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      const lock = rawSql().find((q) => /FOR UPDATE OF r, d/.test(q.sql));
      expect(lock).toBeDefined();
      expect(lock?.values).toContain('organization-2');
      expect(lock?.values).not.toContain(SCHOOL);
      expect(lock?.sql).toMatch(/AND d\.organization_id IN \(/);
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('INV-CONC-001 FR-012: placement is serialized by the database (Serializable tx, room row lock, unique bed key mapped to BED_TAKEN)', async () => {
      await service.allocateBed(scopedInput);
      const txOptions = mockPrismaService.$transaction.mock.calls[0][1];
      expect(txOptions).toEqual({ isolationLevel: 'Serializable' });
      expect(rawSql().some((q) => /FOR UPDATE OF r, d/.test(q.sql))).toBe(true);

      mockPrismaService.bed_allocations.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Unique constraint', {
          code: 'P2002',
          clientVersion: 'test',
          meta: { target: 'uq_bed_allocations_live_bed' },
        }),
      );
      const err = await service
        .allocateBed({
          ...scopedInput,
          intentId: '60000000-0000-4000-8000-0000000000b2',
        })
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect((err as ConflictException).getResponse()).toMatchObject({
        code: 'BED_TAKEN',
      });
    });

    it('INV-CONC-001 FR-012: a lost serialization race (P2034) is retried to the winner state and bounded to a 409', async () => {
      const serialization = () =>
        new Prisma.PrismaClientKnownRequestError('conflict', {
          code: 'P2034',
          clientVersion: 'test',
        });
      mockPrismaService.bed_allocations.create
        .mockRejectedValueOnce(serialization())
        .mockResolvedValueOnce({ id: 'a2' });
      await expect(service.allocateBed(scopedInput)).resolves.toEqual({
        id: 'a2',
      });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(2);

      mockPrismaService.$transaction.mockClear();
      mockPrismaService.bed_allocations.create.mockRejectedValue(
        serialization(),
      );
      await expect(service.allocateBed(scopedInput)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(3);
      mockPrismaService.bed_allocations.create.mockReset();
    });

    it('INV-CONC-001 FR-012: the guarded capacity counter refuses a full room and writes nothing', async () => {
      mockPrismaService.bed_allocations.count.mockResolvedValue(4);
      await expect(service.allocateBed(scopedInput)).rejects.toThrow(
        'Room is at full capacity',
      );
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('INV-CONC-002 FR-012: the idempotency intent is recorded on the same write as the effect and replay precedes the capacity read', async () => {
      await service.allocateBed(scopedInput);
      const data =
        mockPrismaService.bed_allocations.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        intent_id: allocInput.intentId,
        effect_cardinality: 'ZERO_OR_ONE',
        effect_digest: placementEffectDigest(allocInput),
      });
      const replayOrder =
        mockPrismaService.bed_allocations.findFirst.mock.invocationCallOrder[0];
      const countOrder =
        mockPrismaService.bed_allocations.count.mock.invocationCallOrder[0];
      expect(replayOrder).toBeLessThan(countOrder);
      expect(
        mockPrismaService.bed_allocations.findFirst.mock.calls[0][0].where
          .intent_id,
      ).toBe(allocInput.intentId);
    });

    it('INV-CONC-008 FR-012: the effect digest binds actor, student, room, bed, date and reason so any change under the same intent is INTENT_CONFLICT', async () => {
      const base = placementEffectDigest(allocInput);
      const variants = [
        { actorId: '40000000-0000-4000-8000-0000000000ff' },
        { studentId: 's2' },
        { roomId: 'r2' },
        { bedNumber: '2' },
        { startDate: new Date('2024-02-01') },
        { placementReason: 'Different reason' },
        { safeguardingReviewNote: 'note' },
      ];
      for (const v of variants) {
        expect(placementEffectDigest({ ...allocInput, ...v })).not.toBe(base);
      }
      mockPrismaService.bed_allocations.findFirst.mockImplementation(
        async (args: { where: { intent_id?: string } }) =>
          args.where.intent_id
            ? { id: 'a1', intent_id: allocInput.intentId, effect_digest: base }
            : null,
      );
      const err = await service
        .allocateBed({ ...scopedInput, bedNumber: '2' })
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect((err as ConflictException).getResponse()).toMatchObject({
        code: 'INTENT_CONFLICT',
      });
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });
  });
});

/**
 * BPA-BOARDING D3 (feature 06) placement: the real BoardingAllocationsService
 * against stateful in-memory placement, grant and policy tables, so the
 * BOARDING_PLACE grant (not a school role or a free-bed count) decides.
 */
describe('BPA-BOARDING D3', () => {
  const TENANT = 'tenant-1';
  const ORG = 'organization-1';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  const REVIEWER = '40000000-0000-4000-8000-0000000000a1';
  const SCHOOL_ADMIN = '40000000-0000-4000-8000-0000000000b2';
  type Row = Record<string, unknown>;

  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value !== null && typeof value === 'object') {
        if ('in' in (value as Row)) {
          return ((value as Row).in as unknown[]).includes(row[key]);
        }
        return true; // relation filters: fixture rows are in tenant and scope
      }
      if (value === null) return row[key] === null || row[key] === undefined;
      return row[key] === value;
    });

  function table(rows: Row[]) {
    return {
      rows,
      findFirst: jest.fn(
        async ({ where }: { where?: Row } = {}) =>
          rows.find((r) => matches(r, where)) ?? null,
      ),
      count: jest.fn(
        async ({ where }: { where?: Row } = {}) =>
          rows.filter((r) => matches(r, where)).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { id: `alloc-${rows.length + 1}`, ...data };
        rows.push(row);
        return { ...row };
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    };
  }

  function world() {
    const priorPlacement = {
      id: 'alloc-history',
      tenant_id: TENANT,
      student_id: 'learner-1',
      dormitory_room_id: 'room-old',
      bed_number: '7',
      status: 'ended',
      placement_reason: 'Form 1 house',
    };
    const db = {
      students: table([
        {
          id: 'learner-1',
          tenant_id: TENANT,
          organization_id: ORG,
          gender: 'female',
        },
      ]),
      dormitory_rooms: table([
        {
          id: 'room-1',
          dormitory_id: 'dorm-1',
          capacity: 4,
          is_active: true,
          dormitories: { gender_restriction: 'female', organization_id: ORG },
        },
      ]),
      bed_allocations: table([
        { ...priorPlacement },
        {
          id: 'alloc-other',
          tenant_id: TENANT,
          student_id: 'learner-9',
          dormitory_room_id: 'room-1',
          bed_number: '1',
          status: 'occupied',
        },
      ]),
      academic_years: table([
        { id: 'year-1', tenant_id: TENANT, is_current: true },
      ]),
      boarding_placement_assignments: table([
        {
          id: 'grant-1',
          tenant_id: TENANT,
          dormitory_id: 'dorm-1',
          organization_id: ORG,
          staff_user_id: REVIEWER,
          capability: 'BOARDING_PLACE',
          revoked_at: null,
        },
      ]),
      boarding_placement_policy_versions: table([
        {
          tenant_id: TENANT,
          organization_id: ORG,
          version: 3,
          inclusive_placement_review: false,
          safeguarding_review_required: false,
        },
      ]),
      $queryRaw: jest.fn(async () => [
        { id: 'locked', dormitory_id: 'dorm-1', organization_id: ORG },
      ]),
    };
    const prisma = {
      ...db,
      $transaction: jest.fn(async (fn: (tx: typeof db) => unknown) => fn(db)),
    } as unknown as PrismaService;
    return {
      db,
      priorPlacement,
      service: new BoardingAllocationsService(prisma),
    };
  }

  const input = (over: Partial<Row> = {}) =>
    ({
      studentId: 'learner-1',
      roomId: 'room-1',
      bedNumber: '2',
      startDate: new Date('2026-01-15'),
      tenantId: TENANT,
      organizationScope: SCOPE,
      placementReason: 'House placement',
      intentId: '60000000-0000-4000-8000-0000000000a1',
      actorId: REVIEWER,
      ...over,
    }) as Parameters<BoardingAllocationsService['allocateBed']>[0];
  const refusal = async (p: Promise<unknown>) =>
    (await p.catch((e: unknown) => e)) as {
      getStatus(): number;
      getResponse(): unknown;
    };

  it('BP-BOARDING-PLACE-AC-001: Placement: a generic school role or availability count cannot assign a bed', async () => {
    const w = world();
    const liveRows = () =>
      w.db.bed_allocations.rows.filter((r) => r.status === 'occupied');

    // A generic school admin without the BOARDING_PLACE grant cannot place,
    // although the room has free beds (1 of 4 occupied).
    const role = await refusal(
      w.service.allocateBed(input({ actorId: SCHOOL_ADMIN })),
    );
    expect(role.getStatus()).toBe(403);
    expect(role.getResponse()).toMatchObject({
      code: 'BOARDING_CAPABILITY_REQUIRED',
    });

    // The availability count never decides the bed: an occupied bed refuses.
    const taken = await refusal(
      w.service.allocateBed(input({ bedNumber: '1' })),
    );
    expect(taken.getResponse()).toMatchObject({ code: 'BED_TAKEN' });
    expect(liveRows()).toHaveLength(1);

    // The reviewer holding the grant makes the reviewed placement.
    const placed = (await w.service.allocateBed(input())) as Row;
    expect(placed).toMatchObject({
      student_id: 'learner-1',
      bed_number: '2',
      status: 'occupied',
      allocated_by: REVIEWER,
      placement_reason: 'House placement',
      placement_policy_version: 3,
    });
    // Private welfare data is minimized: the learner is read for identity,
    // gender and school only, and the stored placement carries a short reason.
    for (const [args] of w.db.students.findFirst.mock.calls as Array<
      [{ select: Row }]
    >) {
      expect(
        Object.keys(args.select).every((k) =>
          ['id', 'gender', 'organization_id'].includes(k),
        ),
      ).toBe(true);
    }
    expect(
      Object.keys(placed).filter((k) => /welfare|medical|health/.test(k)),
    ).toEqual([]);

    // A conflicting second placement for the same learner refuses.
    const conflict = await refusal(
      w.service.allocateBed(
        input({
          bedNumber: '3',
          intentId: '60000000-0000-4000-8000-0000000000a2',
        }),
      ),
    );
    expect(conflict.getResponse()).toMatchObject({ code: 'NOT_ELIGIBLE' });
    expect(liveRows()).toHaveLength(2);

    // Prior placement history persists untouched.
    expect(w.db.bed_allocations.rows[0]).toEqual(w.priorPlacement);
    expect(w.db.bed_allocations.update).not.toHaveBeenCalled();
    expect(w.db.bed_allocations.updateMany).not.toHaveBeenCalled();
    expect(w.db.bed_allocations.delete).not.toHaveBeenCalled();
    expect(w.db.bed_allocations.deleteMany).not.toHaveBeenCalled();
  });
});
