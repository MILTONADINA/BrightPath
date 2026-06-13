import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { BoardingRoomsService } from './boarding-rooms.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BoardingRoomsService', () => {
  let service: BoardingRoomsService;

  const mockPrismaService = {
    dormitories: {
      findFirst: jest.fn(),
    },
    dormitory_rooms: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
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

  describe('findAllRooms tenant isolation (R6-03)', () => {
    it('keeps the tenant predicate even when dormitoryId is supplied', async () => {
      mockPrismaService.dormitory_rooms.findMany.mockResolvedValue([]);

      await service.findAllRooms('tenant-1', 'foreign-dorm-uuid');

      const arg = mockPrismaService.dormitory_rooms.findMany.mock.calls[0][0];
      // The tenant scope must always be present; supplying a (foreign)
      // dormitoryId must NOT drop the tenant_id predicate.
      expect(arg.where.dormitories).toEqual({ tenant_id: 'tenant-1' });
      expect(arg.where.dormitory_id).toBe('foreign-dorm-uuid');
      expect(arg.take).toBe(100);
    });

    it('scopes by tenant when no dormitoryId is supplied', async () => {
      mockPrismaService.dormitory_rooms.findMany.mockResolvedValue([]);

      await service.findAllRooms('tenant-1');

      const arg = mockPrismaService.dormitory_rooms.findMany.mock.calls[0][0];
      expect(arg.where.dormitories).toEqual({ tenant_id: 'tenant-1' });
      expect(arg.where.dormitory_id).toBeUndefined();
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
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue(null);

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
  });
});
