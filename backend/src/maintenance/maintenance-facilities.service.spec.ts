import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MaintenanceFacilitiesService } from './maintenance-facilities.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MaintenanceFacilitiesService', () => {
  let service: MaintenanceFacilitiesService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    facilities: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaintenanceFacilitiesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MaintenanceFacilitiesService);
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
  const noTenant = () => prisma.profiles.findUnique.mockResolvedValue(null);

  it('is defined', () => expect(service).toBeDefined());

  describe('list', () => {
    it('returns [] with no tenant', async () => {
      noTenant();
      expect(await service.list('u1')).toEqual([]);
      expect(prisma.facilities.findMany).not.toHaveBeenCalled();
    });

    it('scopes by tenant and orders by name', async () => {
      withTenant();
      prisma.facilities.findMany.mockResolvedValue([{ id: 'f1' }]);
      await service.list('u1');
      expect(prisma.facilities.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: { name: 'asc' },
        take: 500,
      });
    });
  });

  describe('findOne', () => {
    it('throws NotFound with no tenant', async () => {
      noTenant();
      await expect(service.findOne('u1', 'f1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws NotFound when not in tenant', async () => {
      withTenant();
      prisma.facilities.findFirst.mockResolvedValue(null);
      await expect(service.findOne('u1', 'f1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.facilities.findFirst).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 'tenant-1' },
      });
    });

    it('returns the row when found', async () => {
      withTenant();
      prisma.facilities.findFirst.mockResolvedValue({ id: 'f1' });
      expect(await service.findOne('u1', 'f1')).toEqual({ id: 'f1' });
    });
  });

  describe('create', () => {
    it('throws when no tenant', async () => {
      noTenant();
      await expect(
        service.create('u1', { name: 'Lab' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('defaults status to active and nulls optionals', async () => {
      withTenant();
      prisma.facilities.create.mockResolvedValue({ id: 'f1' });
      await service.create('u1', { name: 'Science Block' });
      const data = prisma.facilities.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: 'tenant-1',
        name: 'Science Block',
        status: 'active',
      });
      expect(data.type).toBeNull();
      expect(data.capacity).toBeNull();
    });

    it('passes an explicit status through', async () => {
      withTenant();
      prisma.facilities.create.mockResolvedValue({ id: 'f1' });
      await service.create('u1', {
        name: 'Old Hall',
        type: 'hall',
        building: 'B',
        floor: '1',
        capacity: 200,
        status: 'maintenance',
        description: 'd',
      });
      const data = prisma.facilities.create.mock.calls[0][0].data;
      expect(data.status).toBe('maintenance');
      expect(data.capacity).toBe(200);
    });
  });

  describe('update', () => {
    it('re-asserts ownership before updating', async () => {
      withTenant();
      prisma.facilities.findFirst.mockResolvedValue(null);
      await expect(
        service.update('u1', 'f1', { status: 'inactive' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.facilities.update).not.toHaveBeenCalled();
    });

    it('applies partial updates and bumps updated_at', async () => {
      withTenant();
      prisma.facilities.findFirst.mockResolvedValue({ id: 'f1' });
      prisma.facilities.update.mockResolvedValue({ id: 'f1' });
      await service.update('u1', 'f1', {
        name: 'n',
        type: 't',
        building: 'b',
        floor: '2',
        capacity: 10,
        status: 'inactive',
        description: 'd',
      });
      const update = prisma.facilities.update.mock.calls[0][0];
      expect(update.where).toEqual({ id: 'f1', tenant_id: 'tenant-1' });
      const data = update.data;
      expect(data).toMatchObject({
        name: 'n',
        type: 't',
        building: 'b',
        floor: '2',
        capacity: 10,
        status: 'inactive',
        description: 'd',
      });
      expect(data.updated_at).toBeInstanceOf(Date);
    });
  });
});
