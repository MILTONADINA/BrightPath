import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { BoardingRoomsService } from './boarding-rooms.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BoardingRoomsService', () => {
  let service: BoardingRoomsService;

  const mockPrismaService = {
    // Dormitory and room deletes now hold the parent locked across the
    // bed_allocations count: both child FKs are ON DELETE CASCADE, so an
    // allocation committed mid-delete was uncounted and then erased.
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked-row' }]),
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrismaService)
        : Promise.all(arg as Promise<unknown>[]),
    ),

    dormitories: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    dormitory_rooms: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    bed_allocations: {
      count: jest.fn().mockResolvedValue(0),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    staff: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardingRoomsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();
    service = module.get<BoardingRoomsService>(BoardingRoomsService);
  });

  afterEach(() => jest.clearAllMocks());

  // DI instantiation above executes the constructor (line 7).
  it('should be defined', () => expect(service).toBeDefined());

  describe('dormitories', () => {
    it('createDormitory creates with the supplied data', async () => {
      mockPrismaService.dormitories.create.mockResolvedValue({ id: 'd1' });
      const data = { name: 'Block A', tenant_id: 'tenant-1' } as never;
      const result = await service.createDormitory(data, 'actor-1');
      expect(mockPrismaService.dormitories.create).toHaveBeenCalledWith({
        data,
      });
      expect(result).toEqual({ id: 'd1' });
    });

    it('createDormitory validates a supplied organization_id belongs to the tenant', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValueOnce(null);
      const data = {
        name: 'Block B',
        tenant_id: 'tenant-1',
        organization_id: 'org-foreign',
      } as never;
      await expect(service.createDormitory(data, 'actor-1')).rejects.toThrow(
        'Organization not found',
      );
      expect(mockPrismaService.dormitories.create).not.toHaveBeenCalled();
    });

    it.each(['warden_id', 'assistant_warden_id'] as const)(
      'createDormitory rejects a missing, deleted, or foreign %s',
      async (field) => {
        mockPrismaService.staff.findFirst.mockResolvedValueOnce(null);
        const data = {
          name: 'Block B',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          [field]: 'staff-foreign',
        } as never;

        await expect(
          service.createDormitory(data, 'actor-1'),
        ).rejects.toBeInstanceOf(NotFoundException);

        expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
          where: {
            id: 'staff-foreign',
            tenant_id: 'tenant-1',
            organization_id: 'org-1',
            deleted_at: null,
          },
          select: { id: true },
        });
        expect(mockPrismaService.dormitories.create).not.toHaveBeenCalled();
      },
    );

    it('createDormitory validates both non-null warden fields', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-live' });
      mockPrismaService.dormitories.create.mockResolvedValue({ id: 'd1' });
      const data = {
        name: 'Block C',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        warden_id: 'warden-1',
        assistant_warden_id: 'assistant-1',
      } as never;

      await service.createDormitory(data, 'actor-1');

      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledTimes(2);
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'warden-1',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'assistant-1',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('findAllDormitories scopes by tenant only when no filters', async () => {
      mockPrismaService.dormitories.findMany.mockResolvedValue([]);
      await service.findAllDormitories('tenant-1');
      const arg = mockPrismaService.dormitories.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({ tenant_id: 'tenant-1' });
      expect(arg.take).toBe(101);
    });

    it('findAllDormitories applies type and isActive=true filters', async () => {
      mockPrismaService.dormitories.findMany.mockResolvedValue([]);
      await service.findAllDormitories('tenant-1', {
        type: 'male',
        isActive: true,
      });
      const arg = mockPrismaService.dormitories.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        gender_restriction: 'male',
        is_active: true,
      });
    });

    it('findAllDormitories applies isActive=false filter', async () => {
      mockPrismaService.dormitories.findMany.mockResolvedValue([]);
      await service.findAllDormitories('tenant-1', { isActive: false });
      const arg = mockPrismaService.dormitories.findMany.mock.calls[0][0];
      expect(arg.where.is_active).toBe(false);
      expect(arg.where.gender_restriction).toBeUndefined();
    });

    it('findDormitoryById returns the dormitory when in tenant', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      const result = await service.findDormitoryById('d1', 'tenant-1');
      expect(result).toEqual({ id: 'd1' });
    });

    it('findDormitoryById 404s when not in tenant', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue(null);
      await expect(
        service.findDormitoryById('d1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('updateDormitory stamps updated_at after the ownership check', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({
        id: 'd1',
        organization_id: 'org-1',
      });
      mockPrismaService.dormitories.updateMany.mockResolvedValue({ count: 1 });
      await service.updateDormitory('d1', 'tenant-1', { name: 'X' } as never);
      const arg = mockPrismaService.dormitories.updateMany.mock.calls[0][0];
      expect(arg.data.updated_at).toBeInstanceOf(Date);
    });

    it('locks replacement wardens and the dormitory before updating', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({
        id: 'd1',
        organization_id: 'org-1',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-live' });
      mockPrismaService.$queryRaw
        .mockResolvedValueOnce([{ id: 'staff-live' }])
        .mockResolvedValueOnce([{ id: 'd1' }]);
      mockPrismaService.dormitories.updateMany.mockResolvedValue({ count: 1 });

      await service.updateDormitory('d1', 'tenant-1', {
        warden_id: 'staff-live',
      } as never);

      const sqls = mockPrismaService.$queryRaw.mock.calls.map(
        (call: any[]) => call[0].sql,
      );
      expect(sqls[0]).toMatch(/FROM public\.staff/);
      expect(sqls[0]).toMatch(/FOR UPDATE/);
      expect(sqls[1]).toMatch(/FROM public\.dormitories/);
      expect(sqls[1]).toMatch(/FOR UPDATE/);
    });

    it('updateDormitory propagates the 404 from the ownership check', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue(null);
      await expect(
        service.updateDormitory('d1', 'tenant-1', {} as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.dormitories.update).not.toHaveBeenCalled();
    });

    it.each(['warden_id', 'assistant_warden_id'] as const)(
      'updateDormitory rejects a missing, deleted, or foreign %s',
      async (field) => {
        mockPrismaService.dormitories.findFirst.mockResolvedValueOnce({
          id: 'd1',
          organization_id: 'org-1',
        });
        mockPrismaService.staff.findFirst.mockResolvedValueOnce(null);

        await expect(
          service.updateDormitory('d1', 'tenant-1', {
            [field]: 'staff-foreign',
          } as never),
        ).rejects.toBeInstanceOf(NotFoundException);

        expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
          where: {
            id: 'staff-foreign',
            tenant_id: 'tenant-1',
            organization_id: 'org-1',
            deleted_at: null,
          },
          select: { id: true },
        });
        expect(mockPrismaService.dormitories.update).not.toHaveBeenCalled();
      },
    );

    it('updateDormitory preserves explicit null clearing without a staff lookup', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValueOnce({
        id: 'd1',
        organization_id: 'org-1',
      });
      mockPrismaService.dormitories.updateMany.mockResolvedValueOnce({
        count: 1,
      });

      await service.updateDormitory('d1', 'tenant-1', {
        warden_id: null,
        assistant_warden_id: null,
      } as never);

      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.dormitories.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'd1', tenant_id: 'tenant-1' }),
          data: expect.objectContaining({
            warden_id: null,
            assistant_warden_id: null,
          }),
        }),
      );
    });

    it('REGRESSION: holds the dormitory locked across the allocation count', async () => {
      // bed_allocations_dormitory_id_fkey is ON DELETE CASCADE, so an
      // allocation committed between an unlocked count and the delete was never
      // counted and was then erased — with both requests reporting success. A
      // `justified: child FK is RESTRICT` comment used to assert the opposite,
      // one line below a paragraph that correctly said Cascade.
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.dormitories.deleteMany.mockResolvedValue({ count: 1 });

      await service.deleteDormitory('d1', 'tenant-1');

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(typeof mockPrismaService.$transaction.mock.calls[0][0]).toBe(
        'function',
      );
      const sql = JSON.stringify(mockPrismaService.$queryRaw.mock.calls[0][0]);
      expect(sql).toMatch(/FOR UPDATE/);
      expect(sql).toMatch(/public\.dormitories/);
    });

    it('REGRESSION: holds the ROOM locked across its allocation count', async () => {
      // Same cascade on bed_allocations.dormitory_room_id. The lock joins
      // dormitory_rooms to dormitories because dormitory_rooms.tenant_id is
      // null on legacy rows, so locking on (id, tenant_id) would 404 them.
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.dormitory_rooms.deleteMany.mockResolvedValue({
        count: 1,
      });

      await service.deleteRoom('r1', 'tenant-1');

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      const sql = JSON.stringify(mockPrismaService.$queryRaw.mock.calls[0][0]);
      expect(sql).toMatch(/FOR UPDATE/);
      expect(sql).toMatch(/dormitory_rooms/);
      expect(sql).toMatch(/JOIN public\.dormitories/);
    });

    it('deleteDormitory deletes after the ownership check and zero allocations', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.dormitories.deleteMany.mockResolvedValue({ count: 1 });
      await service.deleteDormitory('d1', 'tenant-1');
      expect(mockPrismaService.dormitories.deleteMany).toHaveBeenCalledWith({
        where: { id: 'd1', tenant_id: 'tenant-1' },
      });
    });

    it('deleteDormitory propagates the 404 from the ownership check', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue(null);
      mockPrismaService.$queryRaw.mockResolvedValueOnce([]);
      await expect(
        service.deleteDormitory('d1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.dormitories.deleteMany).not.toHaveBeenCalled();
    });

    // R28-sib: refuse to cascade-wipe student bed allocations.
    it('deleteDormitory throws ConflictException (409) when bed allocations reference it', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      mockPrismaService.bed_allocations.count.mockResolvedValue(7);
      await expect(
        service.deleteDormitory('d1', 'tenant-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrismaService.bed_allocations.count).toHaveBeenCalledWith({
        where: { dormitory_id: 'd1', tenant_id: 'tenant-1' },
      });
      expect(mockPrismaService.dormitories.deleteMany).not.toHaveBeenCalled();
    });

    // dormitory_assignments cascades from dormitories(id) in the live DDL but
    // has NO model in schema.prisma, so no tx.<table>.count() delegate can see
    // it — the guard was structurally blind, and the delete answered 200 while
    // erasing student boarding assignments that have no deleted_at.
    it('REGRESSION: 409s on model-less dormitory_assignments rows', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.$queryRaw
        .mockResolvedValueOnce([{ id: 'locked-row' }]) // FOR UPDATE lock
        .mockResolvedValueOnce([{ n: BigInt(4) }]); // dormitory_assignments
      await expect(
        service.deleteDormitory('d1', 'tenant-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrismaService.dormitories.deleteMany).not.toHaveBeenCalled();
    });

    it('counts dormitory_assignments tenant-scoped, inside the lock', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.$queryRaw
        .mockResolvedValueOnce([{ id: 'locked-row' }])
        .mockResolvedValueOnce([{ n: BigInt(0) }]);
      mockPrismaService.dormitories.deleteMany.mockResolvedValue({ count: 1 });
      await service.deleteDormitory('d1', 'tenant-1');
      // Tagged template: [strings, ...values]
      const call = mockPrismaService.$queryRaw.mock.calls[1];
      const sql = JSON.stringify(call[0]);
      expect(sql).toMatch(/dormitory_assignments/);
      expect(sql).toMatch(/tenant_id/);
      expect(call.slice(1)).toEqual(['d1', 'tenant-1']);
    });

    it('names BOTH child counts in the 409 so the admin knows what blocks it', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      mockPrismaService.bed_allocations.count.mockResolvedValue(2);
      mockPrismaService.$queryRaw
        .mockResolvedValueOnce([{ id: 'locked-row' }])
        .mockResolvedValueOnce([{ n: BigInt(3) }]);
      await expect(service.deleteDormitory('d1', 'tenant-1')).rejects.toThrow(
        /2 student bed allocation\(s\) and 3 dormitory assignment\(s\)/,
      );
    });
  });

  describe('updateRoom', () => {
    it('updates after asserting the room is in the tenant', async () => {
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.dormitory_rooms.updateMany.mockResolvedValue({
        count: 1,
      });
      await service.updateRoom('r1', 'tenant-1', { capacity: 6 } as never);
      const arg = mockPrismaService.dormitory_rooms.updateMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        id: 'r1',
        dormitories: { tenant_id: 'tenant-1' },
      });
      expect(arg.data.updated_at).toBeInstanceOf(Date);
    });

    it('404s when the room is not in the tenant', async () => {
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(null);
      await expect(
        service.updateRoom('r1', 'tenant-1', {} as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.dormitory_rooms.update).not.toHaveBeenCalled();
    });
  });

  describe('findAllRooms tenant isolation (R6-03)', () => {
    it('keeps the tenant predicate even when dormitoryId is supplied', async () => {
      mockPrismaService.dormitory_rooms.findMany.mockResolvedValue([]);

      await service.findAllRooms('tenant-1', 'foreign-dorm-uuid');

      const arg = mockPrismaService.dormitory_rooms.findMany.mock.calls[0][0];
      // The tenant scope must always be present; supplying a (foreign)
      // dormitoryId must NOT drop the tenant_id predicate.
      expect(arg.where.dormitories).toEqual({ tenant_id: 'tenant-1' });
      expect(arg.where.dormitory_id).toBe('foreign-dorm-uuid');
      expect(arg.take).toBe(101);
    });

    it('scopes by tenant when no dormitoryId is supplied', async () => {
      mockPrismaService.dormitory_rooms.findMany.mockResolvedValue([]);

      await service.findAllRooms('tenant-1');

      const arg = mockPrismaService.dormitory_rooms.findMany.mock.calls[0][0];
      expect(arg.where.dormitories).toEqual({ tenant_id: 'tenant-1' });
      expect(arg.where.dormitory_id).toBeUndefined();
    });
  });

  describe('occupancy status vocabulary (R7-15)', () => {
    // Writers (boarding-allocations) only ever persist 'occupied'/'vacated'.
    // Reads MUST count/filter by 'occupied' or every roster + the boarding
    // dashboard permanently reports 0 occupied beds.
    it('findAllDormitories counts beds by the canonical "occupied" status', async () => {
      mockPrismaService.dormitories.findMany.mockResolvedValue([]);
      await service.findAllDormitories('tenant-1');
      const arg = mockPrismaService.dormitories.findMany.mock.calls[0][0];
      expect(arg.include._count.select.bed_allocations.where.status).toBe(
        'occupied',
      );
    });

    it('findDormitoryById includes occupants filtered by "occupied"', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      await service.findDormitoryById('d1', 'tenant-1');
      const arg = mockPrismaService.dormitories.findFirst.mock.calls[0][0];
      expect(
        arg.include.dormitory_rooms.include.bed_allocations.where.status,
      ).toBe('occupied');
    });

    it('findAllRooms counts beds by the canonical "occupied" status', async () => {
      mockPrismaService.dormitory_rooms.findMany.mockResolvedValue([]);
      await service.findAllRooms('tenant-1');
      const arg = mockPrismaService.dormitory_rooms.findMany.mock.calls[0][0];
      expect(arg.include._count.select.bed_allocations.where.status).toBe(
        'occupied',
      );
    });
  });

  describe('createRoom', () => {
    it('rejects a dormitory that does not belong to the caller tenant', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue(null);

      await expect(
        service.createRoom('tenant-1', {
          dormitory_id: 'foreign-dorm',
          room_number: '101',
          capacity: 4,
        } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.dormitory_rooms.create).not.toHaveBeenCalled();
    });

    it('stamps the resolved tenant_id on the created room', async () => {
      mockPrismaService.dormitories.findFirst.mockResolvedValue({ id: 'd1' });
      mockPrismaService.dormitory_rooms.create.mockResolvedValue({ id: 'r1' });

      await service.createRoom('tenant-1', {
        dormitory_id: 'd1',
        room_number: '101',
        capacity: 4,
      } as never);

      const arg = mockPrismaService.dormitory_rooms.create.mock.calls[0][0];
      expect(arg.data.tenant_id).toBe('tenant-1');
    });
  });

  describe('deleteRoom tenant isolation', () => {
    it('404s when the room is not in the caller tenant', async () => {
      // Tenancy is now proven by the FOR UPDATE lock, which joins
      // dormitory_rooms to dormitories — a foreign room locks nothing.
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(null);
      mockPrismaService.$queryRaw.mockResolvedValueOnce([]);

      await expect(service.deleteRoom('r1', 'tenant-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(
        mockPrismaService.dormitory_rooms.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('deletes through the authoritative dormitory tenant relation', async () => {
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(0);
      mockPrismaService.dormitory_rooms.deleteMany.mockResolvedValue({
        count: 1,
      });

      await service.deleteRoom('r1', 'tenant-1');

      const arg = mockPrismaService.dormitory_rooms.deleteMany.mock.calls[0][0];
      // Must scope via the dormitory relation, not the nullable tenant_id
      // column (legacy rows may have NULL tenant_id).
      expect(arg.where).toEqual({
        id: 'r1',
        dormitories: { tenant_id: 'tenant-1' },
      });
    });

    // R28-sib: refuse to cascade-wipe a room's student bed allocations.
    it('throws ConflictException (409) when bed allocations reference the room', async () => {
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(2);

      await expect(service.deleteRoom('r1', 'tenant-1')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(mockPrismaService.bed_allocations.count).toHaveBeenCalledWith({
        where: { dormitory_room_id: 'r1', tenant_id: 'tenant-1' },
      });
      expect(
        mockPrismaService.dormitory_rooms.deleteMany,
      ).not.toHaveBeenCalled();
    });
  });
});
