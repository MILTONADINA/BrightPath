import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { TransportTripsService } from './transport-trips.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TransportTripsService', () => {
  let service: TransportTripsService;

  const prisma = {
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    transport_vehicles: { findFirst: jest.fn(), findMany: jest.fn() },
    transport_routes: { findFirst: jest.fn() },
    transport_drivers: { findFirst: jest.fn() },
    transport_trips: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransportTripsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TransportTripsService);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'org-1' },
    ]);
    prisma.transport_vehicles.findMany.mockResolvedValue([{ id: 'v1' }]);
    prisma.transport_vehicles.findFirst.mockResolvedValue({
      id: 'v1',
      organization_id: 'org-1',
    });
    prisma.transport_routes.findFirst.mockResolvedValue({
      id: 'r1',
      organization_id: 'org-1',
    });
    prisma.transport_drivers.findFirst.mockResolvedValue({
      id: 'd1',
      organization_id: 'org-1',
    });
    prisma.$transaction.mockImplementation(
      async (work: (tx: typeof prisma) => unknown) => work(prisma),
    );
    prisma.$queryRaw.mockResolvedValue([{ id: 'v1', status: 'active' }]);
    prisma.transport_trips.updateMany.mockResolvedValue({ count: 1 });
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
  const noTenant = () => prisma.profiles.findUnique.mockResolvedValue(null);

  it('is defined', () => expect(service).toBeDefined());

  describe('list', () => {
    it('fails distinctly with no tenant', async () => {
      noTenant();
      await expect(service.list('u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.transport_trips.findMany).not.toHaveBeenCalled();
    });

    it('scopes by tenant and caps take', async () => {
      withTenant();
      prisma.transport_trips.findMany.mockResolvedValue([]);
      await service.list('u1', 9999);
      const arg = prisma.transport_trips.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        vehicle_id: { in: ['v1'] },
      });
      expect(arg.take).toBe(200);
      expect(arg.orderBy).toEqual({ trip_date: 'desc' });
    });
  });

  describe('today', () => {
    it('fails distinctly with no tenant', async () => {
      noTenant();
      await expect(service.today('u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.transport_trips.findMany).not.toHaveBeenCalled();
    });

    it('filters trip_date to a same-day [gte, lt) window', async () => {
      withTenant();
      prisma.transport_trips.findMany.mockResolvedValue([]);
      await service.today('u1');
      const where = prisma.transport_trips.findMany.mock.calls[0][0].where;
      expect(where.tenant_id).toBe('tenant-1');
      expect(where.trip_date.gte).toBeInstanceOf(Date);
      expect(where.trip_date.lt).toBeInstanceOf(Date);
      expect(where.trip_date.lt.getTime()).toBeGreaterThan(
        where.trip_date.gte.getTime(),
      );
    });
  });

  describe('findOne', () => {
    it('throws NotFound with no tenant', async () => {
      noTenant();
      await expect(service.findOne('u1', 't1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws NotFound when not in tenant', async () => {
      withTenant();
      prisma.transport_trips.findFirst.mockResolvedValue(null);
      await expect(service.findOne('u1', 't1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('returns the row when found', async () => {
      withTenant();
      prisma.transport_trips.findFirst.mockResolvedValue({ id: 't1' });
      expect(await service.findOne('u1', 't1')).toEqual({ id: 't1' });
    });
  });

  describe('create', () => {
    it('throws when no tenant', async () => {
      noTenant();
      await expect(
        service.create('u1', { vehicle_id: 'v1', trip_date: '2026-07-14' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects a vehicle outside the tenant', async () => {
      withTenant();
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await expect(
        service.create('u1', {
          vehicle_id: 'v-other',
          trip_date: '2026-07-14',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
    });

    it('rejects a stale vehicle that became unschedulable under a row lock', async () => {
      withTenant();
      prisma.$queryRaw.mockResolvedValueOnce([
        { id: 'v-maintenance-tag', status: 'maintenance' },
      ]);

      await expect(
        service.create('u1', {
          vehicle_id: 'v-maintenance-tag',
          trip_date: '2026-07-14',
        }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.sql).toContain('FOR UPDATE');
      expect(query.values).toEqual(['v-maintenance-tag', 'tenant-1']);
    });

    it('preserves trip creation for an available vehicle', async () => {
      withTenant();
      prisma.$queryRaw.mockResolvedValueOnce([
        { id: 'v-available-tag', status: 'available' },
      ]);
      prisma.transport_trips.create.mockResolvedValue({ id: 'trip-tag' });

      await expect(
        service.create('u1', {
          vehicle_id: 'v-available-tag',
          trip_date: '2026-07-14',
        }),
      ).resolves.toEqual({ id: 'trip-tag' });
    });

    it('creates with tenant scope, defaults status, coerces trip_date', async () => {
      withTenant();
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.transport_routes.findFirst.mockResolvedValue({ id: 'r1' });
      prisma.transport_drivers.findFirst.mockResolvedValue({ id: 'd1' });
      prisma.transport_trips.create.mockResolvedValue({ id: 'new' });
      await service.create('u1', {
        vehicle_id: 'v1',
        route_id: 'r1',
        driver_id: 'd1',
        trip_date: '2026-07-14',
        departure_time: '08:00',
        purpose: 'field trip',
        passengers: 30,
        notes: 'n',
      });
      const data = prisma.transport_trips.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe('tenant-1');
      expect(data.status).toBe('scheduled');
      expect(data.trip_date).toBeInstanceOf(Date);
      expect(data.arrival_time).toBeNull();
    });

    it('rejects a cross-tenant route_id (IDOR guard)', async () => {
      withTenant();
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.transport_routes.findFirst.mockResolvedValue(null); // foreign route
      await expect(
        service.create('u1', {
          vehicle_id: 'v1',
          route_id: 'route-of-tenant-B',
          trip_date: '2026-07-14',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant driver_id (IDOR guard)', async () => {
      withTenant();
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.transport_drivers.findFirst.mockResolvedValue(null); // foreign driver
      await expect(
        service.create('u1', {
          vehicle_id: 'v1',
          driver_id: 'driver-of-tenant-B',
          trip_date: '2026-07-14',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
    });

    it('passes an explicit status', async () => {
      withTenant();
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.transport_trips.create.mockResolvedValue({ id: 'new' });
      await service.create('u1', {
        vehicle_id: 'v1',
        trip_date: '2026-07-14',
        status: 'in_progress',
      });
      expect(prisma.transport_trips.create.mock.calls[0][0].data.status).toBe(
        'in_progress',
      );
    });
  });

  describe('update', () => {
    it('re-asserts ownership before updating', async () => {
      withTenant();
      prisma.transport_trips.findFirst.mockResolvedValue(null);
      await expect(
        service.update('u1', 't1', { status: 'completed' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.transport_trips.updateMany).not.toHaveBeenCalled();
    });

    it('R77: refuses to flip a terminal (completed) trip status backward', async () => {
      withTenant();
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 't1',
        status: 'completed',
      });
      await expect(
        service.update('u1', 't1', { status: 'scheduled' }),
      ).rejects.toThrow(/completed/i);
      expect(prisma.transport_trips.updateMany).not.toHaveBeenCalled();
    });

    it('R77: a benign non-status edit on a completed trip is still allowed', async () => {
      withTenant();
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 't1',
        status: 'completed',
      });
      await service.update('u1', 't1', { notes: 'corrected note' });
      expect(prisma.transport_trips.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 't1', tenant_id: 'tenant-1', status: 'completed' },
        }),
      );
    });

    it('rejects repointing to a cross-tenant route_id (IDOR guard)', async () => {
      withTenant();
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 't1',
        status: 'scheduled',
      });
      prisma.transport_routes.findFirst.mockResolvedValue(null); // foreign route
      await expect(
        service.update('u1', 't1', { route_id: 'route-of-tenant-B' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.transport_trips.updateMany).not.toHaveBeenCalled();
    });

    it('conflicts when another request wins the sampled status transition', async () => {
      withTenant();
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 'trip-race-tag',
        status: 'scheduled',
      });
      prisma.transport_trips.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.update('u1', 'trip-race-tag', { status: 'cancelled' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.transport_trips.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'trip-race-tag',
            tenant_id: 'tenant-1',
            status: 'scheduled',
          },
        }),
      );
    });

    it('applies partial updates + coerces trip_date + bumps updated_at', async () => {
      withTenant();
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 't1',
        status: 'scheduled',
      });
      prisma.transport_routes.findFirst.mockResolvedValue({
        id: 'r2',
        organization_id: 'org-1',
      });
      prisma.transport_drivers.findFirst.mockResolvedValue({
        id: 'd2',
        organization_id: 'org-1',
      });
      await service.update('u1', 't1', {
        status: 'completed',
        route_id: 'r2',
        driver_id: 'd2',
        trip_date: '2026-07-15',
        departure_time: '07:00',
        arrival_time: '08:00',
        purpose: 'p',
        passengers: 12,
        notes: 'done',
      });
      const data = prisma.transport_trips.updateMany.mock.calls[0][0].data;
      expect(data).toMatchObject({
        status: 'completed',
        route_id: 'r2',
        driver_id: 'd2',
        departure_time: '07:00',
        arrival_time: '08:00',
        purpose: 'p',
        passengers: 12,
        notes: 'done',
      });
      expect(data.trip_date).toBeInstanceOf(Date);
      expect(data.updated_at).toBeInstanceOf(Date);
    });
  });
});
