import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TransportFuelService } from './transport-fuel.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TransportFuelService', () => {
  let service: TransportFuelService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    transport_vehicles: { findFirst: jest.fn(), findMany: jest.fn() },
    fuel_logs: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransportFuelService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TransportFuelService);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'org-1' },
    ]);
    prisma.transport_vehicles.findMany.mockResolvedValue([{ id: 'v1' }]);
    prisma.transport_vehicles.findFirst.mockResolvedValue({
      id: 'v1',
      organization_id: 'org-1',
    });
  });

  afterEach(() => jest.clearAllMocks());

  // Tenant and actor come from the request (required-actor API), never a lookup.
  const actor = { tenantId: 'tenant-1', userId: 'u1' };

  const row = (over: Record<string, unknown> = {}) => ({
    id: 'fl1',
    tenant_id: 'tenant-1',
    vehicle_id: 'v1',
    date: new Date('2026-07-14'),
    liters: new Prisma.Decimal('45.50'),
    cost: new Prisma.Decimal('6800.00'),
    odometer_reading: 84210,
    fuel_type: 'diesel',
    station: 'Total',
    receipt_number: 'R1',
    recorded_by: 'u1',
    notes: null,
    created_at: new Date('2026-07-14'),
    ...over,
  });

  it('is defined', () => expect(service).toBeDefined());

  describe('list', () => {
    it('takes the tenant from the actor and never reads the profile table', async () => {
      prisma.fuel_logs.findMany.mockResolvedValue([]);
      await service.list(actor);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(prisma.fuel_logs.findMany.mock.calls[0][0].where.tenant_id).toBe(
        'tenant-1',
      );
    });

    it('pages: a total order and skip = (page - 1) * take reach older logs', async () => {
      prisma.fuel_logs.findMany.mockResolvedValue([]);
      await service.list(actor, 10, 3);
      const arg = prisma.fuel_logs.findMany.mock.calls[0][0];
      expect(arg.orderBy).toEqual([{ date: 'desc' }, { id: 'asc' }]);
      expect([arg.take, arg.skip]).toEqual([10, 20]);
    });

    it('scopes by tenant, caps take, and keeps fuel cost exact', async () => {
      prisma.fuel_logs.findMany.mockResolvedValue([row()]);
      const res = await service.list(actor, 9999);
      const arg = prisma.fuel_logs.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        vehicle_id: { in: ['v1'] },
      });
      expect(arg.take).toBe(100);
      expect(typeof res[0].liters).toBe('number');
      expect(res[0].liters).toBe(45.5);
      expect(res[0].cost).toBe('6800.00');
    });
  });

  describe('create', () => {
    it('takes the tenant from the actor and never reads the profile table', async () => {
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.fuel_logs.create.mockResolvedValue(row());
      await service.create(actor, {
        vehicle_id: 'v1',
        date: '2026-07-14',
        liters: 1,
        cost: '2.00',
      });
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(prisma.fuel_logs.create.mock.calls[0][0].data.tenant_id).toBe(
        'tenant-1',
      );
    });

    it('rejects a vehicle outside the tenant', async () => {
      prisma.transport_vehicles.findFirst.mockResolvedValue(null);
      await expect(
        service.create(actor, {
          vehicle_id: 'v-other',
          date: '2026-07-14',
          liters: 1,
          cost: '2.00',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.fuel_logs.create).not.toHaveBeenCalled();
    });

    it('refuses with 400 when the vehicle vanishes between the scope check and the write', async () => {
      prisma.transport_vehicles.findFirst
        .mockResolvedValueOnce({ organization_id: 'org-1' })
        .mockResolvedValueOnce(null);
      await expect(
        service.create(actor, {
          vehicle_id: 'v1',
          date: '2026-07-14',
          liters: 1,
          cost: '2.00',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.fuel_logs.create).not.toHaveBeenCalled();
    });

    it('stamps tenant_id + recorded_by, coerces date, and returns exact cost', async () => {
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.fuel_logs.create.mockResolvedValue(row());
      const res = await service.create(actor, {
        vehicle_id: 'v1',
        date: '2026-07-14',
        liters: 45.5,
        cost: '6800.00',
        odometer_reading: 84210,
        fuel_type: 'diesel',
        station: 'Total',
        receipt_number: 'R1',
      });
      const data = prisma.fuel_logs.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe('tenant-1');
      expect(data.recorded_by).toBe('u1');
      expect(data.date).toBeInstanceOf(Date);
      expect(res.liters).toBe(45.5);
      expect(res.cost).toBe('6800.00');
    });

    it('re-checks the vehicle against tenant AND school before the write', async () => {
      prisma.fuel_logs.create.mockResolvedValue(row());
      await service.create(actor, {
        vehicle_id: 'v1',
        date: '2026-07-14',
        liters: 1,
        cost: '2.00',
      });
      expect(prisma.transport_vehicles.findFirst).toHaveBeenLastCalledWith({
        where: { id: 'v1', tenant_id: 'tenant-1', organization_id: 'org-1' },
        select: { id: true },
      });
    });

    it('nulls optional fields when omitted', async () => {
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.fuel_logs.create.mockResolvedValue(row({ notes: null }));
      await service.create(actor, {
        vehicle_id: 'v1',
        date: '2026-07-14',
        liters: 10,
        cost: '100.00',
      });
      const data = prisma.fuel_logs.create.mock.calls[0][0].data;
      expect(data.fuel_type).toBeNull();
      expect(data.station).toBeNull();
      expect(data.odometer_reading).toBeNull();
    });
  });
});
