import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BoardingAllocationsService', () => {
  let service: BoardingAllocationsService;

  const mockPrismaService = {
    bed_allocations: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    dormitory_rooms: {
      findFirst: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
    },
  };

  const allocInput = {
    studentId: 's1',
    roomId: 'r1',
    bedNumber: 'B1',
    startDate: new Date('2024-01-15'),
    tenantId: 'tenant-1',
  };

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
  });

  afterEach(() => jest.clearAllMocks());

  describe('allocateBed capacity guard (R5-08)', () => {
    it('counts beds by the same canonical "occupied" status that create writes', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue({
        id: 'r1',
        dormitory_id: 'd1',
        capacity: 4,
        _count: { bed_allocations: 1 },
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await service.allocateBed(allocInput);

      // The occupancy _count and the persisted row must agree on the status
      // value, otherwise the guard is dead and reads always report 0 occupied.
      const countArg =
        mockPrismaService.dormitory_rooms.findFirst.mock.calls[0][0];
      expect(countArg.include._count.select.bed_allocations.where.status).toBe(
        'occupied',
      );

      const createArg =
        mockPrismaService.bed_allocations.create.mock.calls[0][0];
      expect(createArg.data.status).toBe('occupied');
      expect(createArg.data.status).toBe(
        countArg.include._count.select.bed_allocations.where.status,
      );
    });

    it('rejects allocation when occupied beds already meet capacity', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue({
        id: 'r1',
        dormitory_id: 'd1',
        capacity: 2,
        _count: { bed_allocations: 2 },
      });

      await expect(service.allocateBed(allocInput)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mockPrismaService.bed_allocations.create).not.toHaveBeenCalled();
    });

    it('allows allocation when occupied beds are below capacity', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      mockPrismaService.dormitory_rooms.findFirst.mockResolvedValue({
        id: 'r1',
        dormitory_id: 'd1',
        capacity: 4,
        _count: { bed_allocations: 3 },
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'y1',
      });
      mockPrismaService.bed_allocations.create.mockResolvedValue({ id: 'a1' });

      await expect(service.allocateBed(allocInput)).resolves.toEqual({
        id: 'a1',
      });
      expect(mockPrismaService.bed_allocations.create).toHaveBeenCalledTimes(1);
    });

    it('blocks a student who already holds an occupied allocation', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'existing',
      });

      await expect(service.allocateBed(allocInput)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      // The duplicate-check filter must use the canonical "occupied" status.
      const dupArg =
        mockPrismaService.bed_allocations.findFirst.mock.calls[0][0];
      expect(dupArg.where.status).toBe('occupied');
      expect(dupArg.where.tenant_id).toBe('tenant-1');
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

  describe('endBedAllocation', () => {
    it('vacates a tenant-owned allocation', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue({
        id: 'a1',
      });
      mockPrismaService.bed_allocations.update.mockResolvedValue({
        id: 'a1',
        status: 'vacated',
      });

      const end = new Date('2024-06-30');
      await service.endBedAllocation('a1', 'tenant-1', end);

      expect(mockPrismaService.bed_allocations.findFirst).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 'tenant-1' },
      });
      const updateArg =
        mockPrismaService.bed_allocations.update.mock.calls[0][0];
      expect(updateArg.data.status).toBe('vacated');
      expect(updateArg.data.deallocation_date).toBe(end);
    });

    it('throws when the allocation is not in the caller tenant', async () => {
      mockPrismaService.bed_allocations.findFirst.mockResolvedValue(null);
      await expect(
        service.endBedAllocation('a1', 'tenant-1', new Date()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.bed_allocations.update).not.toHaveBeenCalled();
    });
  });

  describe('findBedAllocations', () => {
    it('scopes by tenant and bounds the result set', async () => {
      mockPrismaService.bed_allocations.findMany.mockResolvedValue([]);
      await service.findBedAllocations('tenant-1', { roomId: 'r1' });
      const arg = mockPrismaService.bed_allocations.findMany.mock.calls[0][0];
      expect(arg.where.tenant_id).toBe('tenant-1');
      expect(arg.where.dormitory_room_id).toBe('r1');
      expect(arg.take).toBe(100);
    });
  });
});
