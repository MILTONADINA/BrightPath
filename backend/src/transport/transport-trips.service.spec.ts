// PENDING-MIGRATION-COVERAGE: transport_route_versions @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_trip_assignments @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_handover_authorities @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_custody_events @ 20261020000100_bpa_transport.sql
import { type AlightingInput } from './transport-custody-events.helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { TransportTripsService } from './transport-trips.service';
import {
  MANIFEST_EVENT_LIMIT,
  MANIFEST_LIMIT,
  isTransitionRefusal,
} from './transport.helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  TRANSPORT_COPY,
  containsAssuranceClaim,
  findForbiddenFields,
} from '../common/graph-transport-policy-helper';

const INTENT = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';

// Tenant and actor come from the request (required-actor API), never a lookup.
const as = (userId: string) => ({ tenantId: 'tenant-1', userId });

describe('TransportTripsService [PENDING MIGRATION — NOT DEPLOYED: transport_route_versions] [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] [PENDING MIGRATION — NOT DEPLOYED: transport_handover_authorities] [PENDING MIGRATION — NOT DEPLOYED: transport_custody_events]', () => {
  let service: TransportTripsService;

  const prisma = {
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    transport_vehicles: { findFirst: jest.fn(), findMany: jest.fn() },
    transport_routes: { findFirst: jest.fn() },
    transport_route_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    transport_drivers: { findFirst: jest.fn() },
    transport_trips: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findFirstOrThrow: jest.fn(),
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

  describe('list', () => {
    it('takes the tenant from the actor and never reads the profile table', async () => {
      prisma.transport_trips.findMany.mockResolvedValue([]);
      await service.list(as('u1'));
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(
        prisma.transport_trips.findMany.mock.calls[0][0].where.tenant_id,
      ).toBe('tenant-1');
    });

    it('scopes by tenant and caps take', async () => {
      prisma.transport_trips.findMany.mockResolvedValue([]);
      await service.list(as('u1'), 9999);
      const arg = prisma.transport_trips.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        vehicle_id: { in: ['v1'] },
      });
      expect(arg.take).toBe(100);
      expect(arg.orderBy).toEqual([{ trip_date: 'desc' }, { id: 'asc' }]);
      expect(arg.skip).toBe(0);
    });

    it('pages: page N skips (N-1) pages of the capped size', async () => {
      prisma.transport_trips.findMany.mockResolvedValue([]);
      await service.list(as('u1'), 30, 3);
      const arg = prisma.transport_trips.findMany.mock.calls[0][0];
      expect([arg.take, arg.skip]).toEqual([30, 60]);
      await service.list(as('u1'), 9999, 2);
      const capped = prisma.transport_trips.findMany.mock.calls[1][0];
      expect([capped.take, capped.skip]).toEqual([100, 100]);
    });
  });

  describe('today', () => {
    it('filters trip_date to a same-day [gte, lt) window', async () => {
      prisma.transport_trips.findMany.mockResolvedValue([]);
      await service.today(as('u1'));
      const where = prisma.transport_trips.findMany.mock.calls[0][0].where;
      expect(where.tenant_id).toBe('tenant-1');
      expect(where.trip_date.gte).toBeInstanceOf(Date);
      expect(where.trip_date.lt).toBeInstanceOf(Date);
      expect(where.trip_date.lt.getTime()).toBeGreaterThan(
        where.trip_date.gte.getTime(),
      );
    });

    it('pages with a stable total order and never exceeds 100 rows', async () => {
      prisma.transport_trips.findMany.mockResolvedValue([]);
      await service.today(as('u1'));
      await service.today(as('u1'), 9999, 3);
      const [[first], [second]] = prisma.transport_trips.findMany.mock.calls;
      expect(first.take).toBe(100);
      expect(first.skip).toBe(0);
      expect(second.take).toBe(100);
      expect(second.skip).toBe(200);
      expect(second.orderBy).toEqual([
        { departure_time: 'asc' },
        { id: 'asc' },
      ]);
    });
  });

  describe('findOne', () => {
    it('throws NotFound when not in tenant', async () => {
      prisma.transport_trips.findFirst.mockResolvedValue(null);
      await expect(service.findOne(as('u1'), 't1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('returns the row when found', async () => {
      prisma.transport_trips.findFirst.mockResolvedValue({ id: 't1' });
      expect(await service.findOne(as('u1'), 't1')).toEqual({ id: 't1' });
    });
  });

  describe('create', () => {
    beforeEach(() => {
      // No trip is committed for the intent unless a test says so.
      prisma.transport_trips.findFirst.mockReset();
      prisma.transport_trips.findFirst.mockResolvedValue(null);
    });

    it('rejects a vehicle outside the tenant', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await expect(
        service.create(as('u1'), {
          intent_id: INTENT,
          vehicle_id: 'v-other',
          trip_date: '2026-07-14',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
    });

    it('pins the route and driver to the vehicle school before creating', async () => {
      prisma.transport_trips.create.mockResolvedValue({ id: 'new' });
      await service.create(as('u1'), {
        intent_id: INTENT,
        vehicle_id: 'v1',
        route_id: 'r1',
        driver_id: 'd1',
        trip_date: '2026-07-14',
      });
      const scoped = (id: string) => ({
        where: { id, tenant_id: 'tenant-1', organization_id: 'org-1' },
        select: { id: true },
      });
      expect(prisma.transport_routes.findFirst).toHaveBeenCalledWith(
        scoped('r1'),
      );
      expect(prisma.transport_drivers.findFirst).toHaveBeenCalledWith(
        scoped('d1'),
      );
    });

    it('rejects a stale vehicle that became unschedulable under a row lock', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([
        { id: 'v-maintenance-tag', status: 'maintenance' },
      ]);

      await expect(
        service.create(as('u1'), {
          intent_id: INTENT,
          vehicle_id: 'v-maintenance-tag',
          trip_date: '2026-07-14',
        }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.sql).toContain('FOR UPDATE');
      // The lock carries the authorized school as well as the tenant.
      expect(query.sql).toContain('AND organization_id = ');
      expect(query.sql).not.toContain('IS NOT DISTINCT FROM');
      expect(query.values).toEqual(['v-maintenance-tag', 'tenant-1', 'org-1']);
    });

    it('preserves trip creation for an available vehicle', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([
        { id: 'v-available-tag', status: 'available' },
      ]);
      prisma.transport_trips.create.mockResolvedValue({ id: 'trip-tag' });

      await expect(
        service.create(as('u1'), {
          intent_id: INTENT,
          vehicle_id: 'v-available-tag',
          trip_date: '2026-07-14',
        }),
      ).resolves.toEqual({ id: 'trip-tag' });
    });

    it('creates with tenant scope, defaults status, coerces trip_date', async () => {
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.transport_routes.findFirst.mockResolvedValue({ id: 'r1' });
      prisma.transport_drivers.findFirst.mockResolvedValue({ id: 'd1' });
      prisma.transport_trips.create.mockResolvedValue({ id: 'new' });
      await service.create(as('u1'), {
        intent_id: INTENT,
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

    describe('durable idempotency (intent_id)', () => {
      const request = (extra: Record<string, unknown> = {}) => ({
        intent_id: INTENT,
        vehicle_id: 'v1',
        route_id: 'r1',
        trip_date: '2026-07-14',
        purpose: 'field trip',
        ...extra,
      });
      /** Create once and return the digest the intent was committed with. */
      const commit = async () => {
        prisma.transport_trips.create.mockResolvedValue({ id: 'trip-1' });
        await service.create(as('u1'), request());
        const data = prisma.transport_trips.create.mock.calls[0][0].data;
        prisma.transport_trips.create.mockClear();
        prisma.$transaction.mockClear();
        return data.intent_digest as string;
      };
      const committed = (digest: string) => {
        prisma.transport_trips.findFirst.mockResolvedValue({
          id: 'trip-1',
          intent_digest: digest,
        });
        prisma.transport_trips.findFirstOrThrow.mockResolvedValue({
          id: 'trip-1',
          purpose: 'edited since',
        });
      };

      it('replays the committed trip, even after it was edited and its vehicle stopped being schedulable', async () => {
        const digest = await commit();
        committed(digest);
        prisma.$queryRaw.mockResolvedValue([
          { id: 'v1', status: 'maintenance' },
        ]);
        await expect(service.create(as('u1'), request())).resolves.toEqual({
          id: 'trip-1',
          purpose: 'edited since',
        });
        expect(prisma.transport_trips.create).not.toHaveBeenCalled();
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(prisma.transport_trips.findFirst.mock.calls[0][0].where).toEqual(
          {
            tenant_id: 'tenant-1',
            organization_id: 'org-1',
            intent_id: INTENT,
          },
        );
      });

      it('answers the same intent with a different payload as a 409 TRANSPORT.INTENT.CONFLICT', async () => {
        const digest = await commit();
        committed(digest);
        for (const changed of [
          { purpose: 'another purpose' },
          { trip_date: '2026-07-15' },
          { vehicle_id: 'v2' },
          { passengers: 3 },
          { status: 'in_progress' },
        ]) {
          const refused: any = await service
            .create(as('u1'), request(changed))
            .catch((e) => e);
          expect(refused).toBeInstanceOf(ConflictException);
          expect(refused.getResponse()).toMatchObject({
            code: 'TRANSPORT.INTENT.CONFLICT',
          });
        }
        expect(prisma.transport_trips.create).not.toHaveBeenCalled();
      });

      it('returns the winner of a concurrent create of the same intent, or a conflict when its payload differs', async () => {
        const digest = await commit();
        const unique = () =>
          new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'test',
          });
        prisma.transport_trips.create.mockRejectedValue(unique());
        prisma.transport_trips.findFirst
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(null) // the other-school probe
          .mockResolvedValueOnce({ id: 'trip-1', intent_digest: digest });
        prisma.transport_trips.findFirstOrThrow.mockResolvedValue({
          id: 'trip-1',
        });
        await expect(service.create(as('u1'), request())).resolves.toEqual({
          id: 'trip-1',
        });

        prisma.transport_trips.findFirst
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(null) // the other-school probe
          .mockResolvedValueOnce({ id: 'trip-1', intent_digest: 'other' });
        const refused: any = await service
          .create(as('u1'), request())
          .catch((e) => e);
        expect(refused).toBeInstanceOf(ConflictException);
        expect(refused.getResponse()).toMatchObject({
          code: 'TRANSPORT.INTENT.CONFLICT',
        });

        // A unique violation with no committed winner is a conflict, never a 500.
        prisma.transport_trips.findFirst.mockResolvedValue(null);
        const orphan: any = await service
          .create(as('u1'), request())
          .catch((e) => e);
        expect(orphan).toBeInstanceOf(ConflictException);
      });

      it('lets any other database error through untouched', async () => {
        await commit();
        prisma.transport_trips.create.mockRejectedValue(new TypeError('bug'));
        await expect(
          service.create(as('u1'), request()),
        ).rejects.toBeInstanceOf(TypeError);
      });
    });

    it('rejects a cross-tenant route_id (IDOR guard)', async () => {
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.transport_routes.findFirst.mockResolvedValue(null); // foreign route
      await expect(
        service.create(as('u1'), {
          intent_id: INTENT,
          vehicle_id: 'v1',
          route_id: 'route-of-tenant-B',
          trip_date: '2026-07-14',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant driver_id (IDOR guard)', async () => {
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.transport_drivers.findFirst.mockResolvedValue(null); // foreign driver
      await expect(
        service.create(as('u1'), {
          intent_id: INTENT,
          vehicle_id: 'v1',
          driver_id: 'driver-of-tenant-B',
          trip_date: '2026-07-14',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
    });

    it('passes an explicit status', async () => {
      prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.transport_trips.create.mockResolvedValue({ id: 'new' });
      await service.create(as('u1'), {
        intent_id: INTENT,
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
      prisma.transport_trips.findFirst.mockResolvedValue(null);
      await expect(
        service.update(as('u1'), 't1', { status: 'completed' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.transport_trips.updateMany).not.toHaveBeenCalled();
    });

    it('R77: refuses to flip a terminal (completed) trip status backward', async () => {
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 't1',
        status: 'completed',
      });
      await expect(
        service.update(as('u1'), 't1', { status: 'scheduled' }),
      ).rejects.toThrow(/completed/i);
      expect(prisma.transport_trips.updateMany).not.toHaveBeenCalled();
    });

    it('R77: a benign non-status edit on a completed trip is still allowed', async () => {
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 't1',
        status: 'completed',
      });
      await service.update(as('u1'), 't1', { notes: 'corrected note' });
      expect(prisma.transport_trips.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 't1', tenant_id: 'tenant-1', status: 'completed' },
        }),
      );
    });

    it('repoints route and driver only within the trip vehicle school', async () => {
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 't1',
        vehicle_id: 'v1',
        status: 'scheduled',
      });
      await service.update(as('u1'), 't1', {
        route_id: 'r1',
        driver_id: 'd1',
      });
      const scoped = (id: string) => ({
        where: { id, tenant_id: 'tenant-1', organization_id: 'org-1' },
        select: { id: true },
      });
      expect(prisma.transport_routes.findFirst).toHaveBeenCalledWith(
        scoped('r1'),
      );
      expect(prisma.transport_drivers.findFirst).toHaveBeenCalledWith(
        scoped('d1'),
      );
    });

    it('rejects repointing to a cross-tenant route_id (IDOR guard)', async () => {
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 't1',
        status: 'scheduled',
      });
      prisma.transport_routes.findFirst.mockResolvedValue(null); // foreign route
      await expect(
        service.update(as('u1'), 't1', { route_id: 'route-of-tenant-B' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.transport_trips.updateMany).not.toHaveBeenCalled();
    });

    it('conflicts when another request wins the sampled status transition', async () => {
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 'trip-race-tag',
        vehicle_id: 'v1',
        status: 'scheduled',
      });
      prisma.transport_trips.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.update(as('u1'), 'trip-race-tag', { status: 'cancelled' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.transport_trips.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'trip-race-tag',
            tenant_id: 'tenant-1',
            vehicle_id: 'v1',
            status: 'scheduled',
          },
        }),
      );
    });

    it('applies partial updates + coerces trip_date + bumps updated_at', async () => {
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
      await service.update(as('u1'), 't1', {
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

  // INV-CONTRACT-008: the legacy trip API must keep working on a deployment
  // that has not applied the transport migration yet, and must say so honestly
  // (a 503 naming the migration) where a feature truly needs it.
  describe('applied-schema boundary (legacy trip API)', () => {
    const UNAPPLIED = {
      organization_id: true,
      route_version_id: true,
      intent_id: true,
      intent_digest: true,
    };
    beforeEach(() => {
      prisma.transport_trips.findFirst.mockReset();
      prisma.transport_trips.findFirst.mockResolvedValue(null);
    });
    const missingTable = (name: string) =>
      Object.assign(new Error(`relation "public.${name}" does not exist`), {
        code: '42P01',
      });

    it('projects every legacy read around the columns the migration adds', async () => {
      prisma.transport_trips.findMany.mockResolvedValue([]);
      prisma.transport_trips.findFirst.mockResolvedValue({
        id: 't1',
        status: 'scheduled',
      });
      await service.list(as('u1'));
      await service.today(as('u1'));
      await service.findOne(as('u1'), 't1');
      await service.update(as('u1'), 't1', { notes: 'n' });
      for (const call of prisma.transport_trips.findMany.mock.calls) {
        expect(call[0].omit).toEqual(UNAPPLIED);
      }
      for (const call of prisma.transport_trips.findFirst.mock.calls) {
        expect(call[0].omit).toEqual(UNAPPLIED);
      }
      expect(prisma.transport_trips.findMany).toHaveBeenCalledTimes(2);
      expect(prisma.transport_trips.findFirst).toHaveBeenCalledTimes(3);
    });

    it('creates a trip with its intent, without writing the school or a route version for an unpublished route', async () => {
      prisma.transport_trips.findFirst.mockResolvedValue(null);
      prisma.transport_trips.create.mockResolvedValue({ id: 'new' });
      await service.create(as('u1'), {
        intent_id: INTENT,
        vehicle_id: 'v1',
        route_id: 'r1',
        trip_date: '2026-07-14',
      });
      const call = prisma.transport_trips.create.mock.calls[0][0];
      // The school is derived from the vehicle by the migration's trigger.
      expect(call.data).not.toHaveProperty('organization_id');
      expect(call.data).not.toHaveProperty('route_version_id');
      expect(call.data.intent_id).toBe(INTENT);
      expect(call.data.intent_digest).toMatch(/^[0-9a-f]{64}$/);
      expect(call.omit).toEqual(UNAPPLIED);
    });

    it('pins the published route version a trip is scheduled on (and only then needs the migration)', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { id: 'v1', status: 'active', organization_id: 'org-1' },
      ]);
      prisma.transport_route_versions.findFirst.mockResolvedValueOnce({
        id: 'rv-9',
        version: 3,
        organization_id: 'org-1',
      });
      prisma.transport_trips.create.mockResolvedValue({ id: 'new' });
      await service.create(as('u1'), {
        intent_id: INTENT,
        vehicle_id: 'v1',
        route_id: 'r1',
        trip_date: '2026-07-14',
      });
      const call = prisma.transport_trips.create.mock.calls[0][0];
      expect(call.data.route_version_id).toBe('rv-9');
      expect(call.omit).toEqual(UNAPPLIED);
    });

    it('refuses with a 400, not a trigger 500, when the route version and the vehicle belong to different schools', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { id: 'v1', status: 'active', organization_id: 'org-1' },
      ]);
      prisma.transport_route_versions.findFirst.mockResolvedValueOnce({
        id: 'rv-9',
        version: 3,
        organization_id: 'org-2',
      });
      await expect(
        service.create(as('u1'), {
          intent_id: INTENT,
          vehicle_id: 'v1',
          route_id: 'r1',
          trip_date: '2026-07-14',
        }),
      ).rejects.toThrow('Route belongs to a different school');
      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
    });

    it('answers a 503 naming the migration when a routed trip needs a table the deployment lacks', async () => {
      prisma.transport_route_versions.findFirst.mockRejectedValueOnce(
        missingTable('transport_route_versions'),
      );
      const unavailable: any = await service
        .create(as('u1'), {
          intent_id: INTENT,
          vehicle_id: 'v1',
          route_id: 'r1',
          trip_date: '2026-07-14',
        })
        .catch((e) => e);
      expect(unavailable).toBeInstanceOf(ServiceUnavailableException);
      expect(unavailable.message).toContain('20261020000100_bpa_transport.sql');
      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
    });

    it('answers a 503 naming the migration when creating a trip needs the intent column the deployment lacks', async () => {
      prisma.transport_trips.findFirst.mockRejectedValueOnce(
        Object.assign(new Error('column "intent_id" does not exist'), {
          code: '42703',
        }),
      );
      const unavailable: any = await service
        .create(as('u1'), {
          intent_id: INTENT,
          vehicle_id: 'v1',
          trip_date: '2026-07-14',
        })
        .catch((e) => e);
      expect(unavailable).toBeInstanceOf(ServiceUnavailableException);
      expect(unavailable.message).toContain('20261020000100_bpa_transport.sql');
      expect(prisma.transport_trips.create).not.toHaveBeenCalled();
    });

    it('refuses to repoint a trip scheduled on a route version (typed 409), but not a re-sent route or an unpinned trip', async () => {
      prisma.transport_trips.findFirst.mockImplementation(
        async ({ select }: any) =>
          select
            ? { route_version_id: 'rv-1' }
            : { id: 't1', status: 'scheduled', route_id: 'r1' },
      );
      prisma.transport_routes.findFirst.mockResolvedValue({
        id: 'r2',
        organization_id: 'org-1',
      });
      const refused: any = await service
        .update(as('u1'), 't1', { route_id: 'r2' })
        .catch((e) => e);
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.getResponse()).toMatchObject({
        code: 'TRANSPORT.TRIP.ROUTE_VERSION_PINNED',
      });
      expect(prisma.transport_trips.updateMany).not.toHaveBeenCalled();
      // The same route again is not a change, so the pin is not even read.
      prisma.transport_trips.findFirst.mockClear();
      await service.update(as('u1'), 't1', { route_id: 'r1' });
      expect(
        prisma.transport_trips.findFirst.mock.calls.some(
          (c: any) => c[0].select,
        ),
      ).toBe(false);
      // A null route_id that bypassed validation must hit the same typed 409,
      // never the database trigger's raw 23514.
      prisma.transport_trips.updateMany.mockClear();
      const cleared: any = await service
        .update(as('u1'), 't1', { route_id: null } as never)
        .catch((e) => e);
      expect(cleared).toBeInstanceOf(ConflictException);
      expect(cleared.getResponse()).toMatchObject({
        code: 'TRANSPORT.TRIP.ROUTE_VERSION_PINNED',
      });
      expect(prisma.transport_trips.updateMany).not.toHaveBeenCalled();
      prisma.transport_trips.updateMany.mockClear();
      // A trip that was never pinned can still move to another route.
      prisma.transport_trips.findFirst.mockImplementation(
        async ({ select }: any) =>
          select
            ? { route_version_id: null }
            : { id: 't1', status: 'scheduled', route_id: 'r1' },
      );
      await service.update(as('u1'), 't1', { route_id: 'r2' });
      expect(prisma.transport_trips.updateMany).toHaveBeenCalledTimes(1);
    });
  });
});

// ---------------------------------------------------------------------------
// BPA-TRANSPORT D3: custody transitions (boarding, alighting, uncertain
// handover, manifest). A separate top-level describe so the Jest full name is
// exactly "BPA-TRANSPORT D3 <acceptance id>: ...".
// ---------------------------------------------------------------------------
describe('BPA-TRANSPORT D3', () => {
  const uid = (n: number) =>
    `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const TRIP_ID = uid(100);
  const STUDENT = uid(201);
  const STUDENT_2 = uid(202);
  const PAST = new Date(Date.now() - 30 * 86_400_000);
  const FUTURE = new Date(Date.now() + 30 * 86_400_000);
  const authority = (
    studentId: string,
    overrides: Record<string, unknown> = {},
  ) => ({
    tenant_id: 'tenant-1',
    organization_id: 'org-1',
    student_id: studentId,
    recipient_ref: 'guardian-1',
    valid_from: PAST,
    valid_to: FUTURE,
    revoked_at: null,
    ...overrides,
  });
  // The Prisma operators the transport queries use, evaluated for real so a
  // dropped or mangled predicate (revocation, window, school) is DETECTED by
  // the rows the double returns rather than hidden by an ignore-everything stub.
  const time = (value: unknown) => (value as Date).getTime();
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown> = {},
  ): boolean =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (key === 'OR') {
        return (value as Array<Record<string, unknown>>).some((w) =>
          matches(row, w),
        );
      }
      const cell = row[key] ?? null;
      if (value instanceof Date) {
        return cell !== null && time(cell) === time(value);
      }
      if (value && typeof value === 'object') {
        const op = value as Record<string, any>;
        return (
          (!('in' in op) || op.in.includes(cell)) &&
          (!('not' in op) || cell !== op.not) &&
          (!('lte' in op) || (cell !== null && time(cell) <= time(op.lte))) &&
          (!('lt' in op) || (cell !== null && time(cell) < time(op.lt))) &&
          (!('gt' in op) || (cell !== null && time(cell) > time(op.gt)))
        );
      }
      return cell === value;
    });

  /** Prisma double: stateful custody events and assignments, scripted rest. */
  function makeDb() {
    const events: Array<Record<string, any>> = [];
    const assignments: Array<Record<string, any>> = [
      {
        id: 'asg-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        trip_id: TRIP_ID,
        student_id: STUDENT,
        status: 'assigned',
      },
      {
        id: 'asg-2',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        trip_id: TRIP_ID,
        student_id: STUDENT_2,
        status: 'assigned',
      },
    ];
    const authorities: Array<Record<string, any>> = [
      authority(STUDENT),
      authority(STUDENT_2),
    ];
    const db: any = {
      events,
      assignments,
      authorities,
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) => work(db)),
      // The FOR SHARE authority lock taken inside the custody write transaction.
      $queryRaw: jest.fn(async () => [{ id: 'student', ok: true }]),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'transport_officer', organization_id: 'org-1' },
          ]),
      },
      driver_vehicle_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      transport_trips: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.id === TRIP_ID && where.tenant_id === 'tenant-1'
            ? {
                id: TRIP_ID,
                tenant_id: 'tenant-1',
                vehicle_id: 'veh-1',
                route_id: 'r-1',
                route_version_id: 'rv-1',
                trip_date: new Date('2026-10-12'),
              }
            : null,
        ),
      },
      transport_vehicles: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.id === 'veh-1' && where.tenant_id === 'tenant-1'
            ? { id: 'veh-1', organization_id: 'org-1', capacity: 30 }
            : null,
        ),
      },
      transport_trip_assignments: {
        findFirst: jest.fn(
          async ({ where }: any) =>
            assignments.find((a) => matches(a, where)) ?? null,
        ),
        findMany: jest.fn(async ({ where }: any) =>
          assignments.filter((a) => matches(a, where)),
        ),
      },
      transport_custody_events: {
        findFirst: jest.fn(
          async ({ where }: any) =>
            events.find((e) => matches(e, where)) ?? null,
        ),
        findMany: jest.fn(async ({ where }: any) =>
          events.filter((e) => matches(e, where)),
        ),
        create: jest.fn(async ({ data }: any) => {
          const row = { synced_at: new Date(), ...data };
          events.push(row);
          return row;
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      transport_handover_authorities: {
        findMany: jest.fn(async ({ where, orderBy, take }: any) =>
          authorities
            .filter((a) => matches(a, where))
            .sort((a, b) =>
              orderBy ? time(b.valid_from) - time(a.valid_from) : 0,
            )
            .slice(0, take ?? authorities.length),
        ),
      },
      students: {
        findMany: jest.fn(async () => [
          {
            id: STUDENT,
            first_name: 'Amina',
            last_name: 'Otieno',
            admission_number: 'A-1',
            profiles: { full_name: 'Amina Otieno' },
          },
          {
            id: STUDENT_2,
            first_name: 'Baraka',
            last_name: 'Mwangi',
            admission_number: 'A-2',
            profiles: { full_name: 'Baraka Mwangi' },
          },
        ]),
      },
      // Legacy flags that must NEVER be consulted for release authority.
      student_guardians: {
        findMany: jest.fn().mockResolvedValue([{ can_pickup: true }]),
      },
      guardians: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ phone_primary: '+254700000001' }]),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    return db;
  }
  const serviceFor = (db: unknown) =>
    new TransportTripsService(db as PrismaService);
  const capturedAt = '2026-10-12T06:40:00.000Z';

  it('BP-TRANSPORT-BOARD-AC-001: assignment is not boarding; duplicate, wrong-trip and stale authority reconcile', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const board = (eventId: string, studentId = STUDENT, tripId = TRIP_ID) =>
      service.recordBoarding(as('u-officer'), tripId, {
        event_id: eventId,
        student_id: studentId,
        captured_at: capturedAt,
        location_present: true,
        stop_label: 'Main gate',
      });

    // An assignment alone is not boarding: the manifest says "assigned".
    const before = await service.getManifest(as('u-officer'), TRIP_ID);
    expect(before.learners.map((l: any) => l.state)).toEqual([
      'assigned',
      'assigned',
    ]);
    expect(before.counts).toEqual({
      total: 2,
      assigned: 2,
      boarded: 0,
      alighted: 0,
      uncertain: 0,
    });
    expect(db.transport_custody_events.create).not.toHaveBeenCalled();

    // Wrong trip: the learner is not assigned to the scanned trip. Refused with
    // a typed reason only; nothing written, nothing about the learner revealed.
    db.assignments.splice(
      0,
      db.assignments.length,
      ...db.assignments.filter((a: any) => a.student_id !== STUDENT),
    );
    const wrong: any = await board(uid(1)).catch((e) => e);
    expect(wrong).toBeInstanceOf(ConflictException);
    expect(wrong.getResponse()).toEqual({
      code: 'TRANSPORT.TRIP.WRONG',
      message: expect.any(String),
    });
    expect(JSON.stringify(wrong.getResponse())).not.toContain(STUDENT);
    expect(db.transport_custody_events.create).not.toHaveBeenCalled();
    db.assignments.unshift({
      id: 'asg-1',
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      trip_id: TRIP_ID,
      student_id: STUDENT,
      status: 'assigned',
    });

    // Right trip with current authority: recorded once, scoped, minimal.
    const first = await board(uid(2));
    expect(first).toMatchObject({
      duplicate: false,
      physicalHeadcountRequired: true,
    });
    expect(first.event).toMatchObject({
      id: uid(2),
      kind: 'boarded',
      tripId: TRIP_ID,
      studentId: STUDENT,
    });
    expect(db.transport_custody_events.create).toHaveBeenCalledTimes(1);
    const written = db.transport_custody_events.create.mock.calls[0][0].data;
    expect(written).toMatchObject({
      id: uid(2),
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      trip_id: TRIP_ID,
      student_id: STUDENT,
      kind: 'boarded',
      recorded_by: 'u-officer',
      location_present: true,
      stop_label: 'Main gate',
    });
    expect(findForbiddenFields(written)).toEqual([]);
    expect(db.audit_logs.create).toHaveBeenCalled();

    // Duplicate capture with a new client id, then a replay of the first id:
    // the recorded boarding comes back and no second event is created.
    const duplicate = await board(uid(3));
    expect(duplicate).toMatchObject({ duplicate: true, event: { id: uid(2) } });
    const replay = await board(uid(2));
    expect(replay).toMatchObject({ duplicate: true, event: { id: uid(2) } });
    expect(db.transport_custody_events.create).toHaveBeenCalledTimes(1);

    // Stale authority: a learner whose pickup authority lapsed is refused.
    db.authorities.splice(
      0,
      db.authorities.length,
      authority(STUDENT, { valid_to: PAST }),
      authority(STUDENT_2, { valid_to: PAST }),
    );
    const stale: any = await board(uid(4), STUDENT_2).catch((e) => e);
    expect(stale).toBeInstanceOf(ConflictException);
    expect(stale.getResponse()).toMatchObject({
      code: 'TRANSPORT.AUTHORITY.STALE',
    });
    expect(db.transport_custody_events.create).toHaveBeenCalledTimes(1);

    // A missing app capture is never the headcount: one of two recorded.
    const after = await service.getManifest(as('u-officer'), TRIP_ID);
    expect(after.counts).toEqual({
      total: 2,
      assigned: 1,
      boarded: 1,
      alighted: 0,
      uncertain: 0,
    });
    expect(after).toMatchObject({
      progressText: '1 of 2 learners recorded',
      physicalHeadcountRequired: true,
      headcountPrompt: TRANSPORT_COPY.headcountPrompt,
    });
    expect(containsAssuranceClaim(after.progressText)).toBe(false);
    expect(findForbiddenFields(after)).toEqual([]);

    // A foreign or unknown trip id is a 404: the scanner learns nothing.
    await expect(board(uid(5), STUDENT, uid(999))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(db.transport_trips.findFirst.mock.calls.at(-1)[0].where).toEqual({
      id: uid(999),
      tenant_id: 'tenant-1',
    });
  });

  it('BP-TRANSPORT-ALIGHT-AC-001: boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const boardedEvent = (studentId: string, n: number) => ({
      id: uid(n),
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      trip_id: TRIP_ID,
      student_id: studentId,
      kind: 'boarded',
      recorded_by: 'u-driver',
      captured_at: new Date(capturedAt),
    });
    db.events.push(boardedEvent(STUDENT, 300), boardedEvent(STUDENT_2, 301));
    const alight = (
      dto: Pick<AlightingInput, 'event_id' | 'student_id' | 'outcome'> &
        Partial<AlightingInput> &
        Record<string, unknown>,
      userId = 'u-officer',
    ) =>
      service.recordAlighting(as(userId), TRIP_ID, {
        captured_at: capturedAt,
        location_present: false,
        ...dto,
      });
    const created = () =>
      db.transport_custody_events.create.mock.calls.map((c: any) => c[0].data);

    // The boarded flag and a stored phone number (legacy can_pickup = true)
    // authorize nothing: refused, and the legacy tables are never consulted.
    const phoneOnly: any = await alight({
      event_id: uid(10),
      student_id: STUDENT,
      outcome: 'confirmed',
      recipient_phone: '+254700000001',
    }).catch((e) => e);
    expect(phoneOnly).toBeInstanceOf(ForbiddenException);
    expect(phoneOnly.getResponse()).toMatchObject({
      code: 'TRANSPORT.HANDOVER.UNVERIFIED',
    });
    expect(created()).toEqual([]);
    expect(db.student_guardians.findMany).not.toHaveBeenCalled();
    expect(db.guardians.findMany).not.toHaveBeenCalled();

    // A verified recipient on the current authority releases the learner once.
    const released = await alight({
      event_id: uid(11),
      student_id: STUDENT,
      outcome: 'confirmed',
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
    });
    expect(released).toMatchObject({
      state: 'alighted',
      duplicate: false,
      event: { id: uid(11), kind: 'alighted' },
    });
    expect(created()).toHaveLength(1);
    expect(created()[0]).toMatchObject({
      kind: 'alighted',
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
      recorded_by: 'u-officer',
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      trip_id: TRIP_ID,
      student_id: STUDENT,
    });
    expect(findForbiddenFields(created()[0])).toEqual([]);

    // Replay after a lost response (same client id) and a second attempt under a
    // new id both return the one prior transition: no second custody change.
    const replay = await alight({
      event_id: uid(11),
      student_id: STUDENT,
      outcome: 'confirmed',
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
    });
    const again = await alight({
      event_id: uid(12),
      student_id: STUDENT,
      outcome: 'confirmed',
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
    });
    expect(replay).toMatchObject({
      duplicate: true,
      state: 'alighted',
      event: { id: uid(11) },
    });
    expect(again).toMatchObject({
      duplicate: true,
      state: 'alighted',
      event: { id: uid(11) },
    });
    expect(created()).toHaveLength(1);

    // A new request id naming ANOTHER recipient for the released learner is a
    // conflict, never a 200 "duplicate"; the recorded handover is unchanged.
    const other: any = await alight({
      event_id: uid(13),
      student_id: STUDENT,
      outcome: 'confirmed',
      recipient_ref: 'someone-else',
      verification_ref: 'id-check-78',
    }).catch((e) => e);
    expect(other).toBeInstanceOf(ConflictException);
    expect(other.getResponse()).toMatchObject({
      code: 'TRANSPORT.INTENT.CONFLICT',
    });
    expect(created()).toHaveLength(1);

    // A handover that cannot be confirmed is recorded as uncertain and stays
    // visible; neither a retry nor a sync (a later confirmed capture) clears it.
    const uncertain = await alight({
      event_id: uid(13),
      student_id: STUDENT_2,
      outcome: 'uncertain',
    });
    expect(uncertain).toMatchObject({
      state: 'uncertain',
      duplicate: false,
      message: TRANSPORT_COPY.handoverUnconfirmed,
    });
    expect(created()[1]).toMatchObject({
      kind: 'uncertain',
      student_id: STUDENT_2,
    });
    const retry: any = await alight({
      event_id: uid(14),
      student_id: STUDENT_2,
      outcome: 'confirmed',
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
    }).catch((e) => e);
    expect(retry).toBeInstanceOf(ConflictException);
    expect(retry.getResponse()).toMatchObject({
      code: 'TRANSPORT.HANDOVER.UNCERTAIN_OPEN',
    });
    expect(created()).toHaveLength(2);

    // An uncertain capture repeated under a new id (even naming another
    // recipient) is a duplicate of the open one; on an already released learner
    // it returns the recorded release. Neither is a recipient conflict.
    const uncertainAgain = await alight({
      event_id: uid(15),
      student_id: STUDENT_2,
      outcome: 'uncertain',
      recipient_ref: 'someone-else',
    });
    expect(uncertainAgain).toMatchObject({
      state: 'uncertain',
      duplicate: true,
      event: { id: uid(13), kind: 'uncertain' },
    });
    const uncertainOnReleased = await alight({
      event_id: uid(16),
      student_id: STUDENT,
      outcome: 'uncertain',
      recipient_ref: 'someone-else',
    });
    expect(uncertainOnReleased).toMatchObject({
      state: 'alighted',
      duplicate: true,
      event: { id: uid(11), kind: 'alighted' },
    });
    expect(created()).toHaveLength(2);
    const manifest = await service.getManifest(as('u-officer'), TRIP_ID);
    expect(manifest.counts).toMatchObject({ alighted: 1, uncertain: 1 });
    expect(
      manifest.learners.find((l: any) => l.studentId === STUDENT_2)?.state,
    ).toBe('uncertain');

    // Only a different officer clears it, by APPENDING a resolution; the
    // uncertain event is never edited or deleted.
    const resolution = {
      resolution_id: uid(15),
      reason: 'Guardian identity confirmed at the school office',
      verification_ref: 'id-check-90',
    };
    const recorderTriesAlone: any = await service
      .resolveHandover(as('u-officer'), TRIP_ID, uid(13), resolution)
      .catch((e) => e);
    expect(recorderTriesAlone).toBeInstanceOf(ForbiddenException);
    expect(recorderTriesAlone.getResponse()).toMatchObject({
      code: 'TRANSPORT.ACTOR.NOT_AUTHORIZED',
    });
    const cleared = await service.resolveHandover(
      as('u-officer-2'),
      TRIP_ID,
      uid(13),
      resolution,
    );
    expect(cleared).toMatchObject({
      state: 'alighted',
      duplicate: false,
      event: {
        id: uid(15),
        kind: 'uncertain_resolved',
        resolvesEventId: uid(13),
      },
    });
    const replayed = await service.resolveHandover(
      as('u-officer-2'),
      TRIP_ID,
      uid(13),
      { ...resolution, resolution_id: uid(16) },
    );
    expect(replayed).toMatchObject({ duplicate: true, event: { id: uid(15) } });
    expect(created()).toHaveLength(3);
    for (const method of [
      'update',
      'updateMany',
      'delete',
      'deleteMany',
    ] as const) {
      expect(db.transport_custody_events[method]).not.toHaveBeenCalled();
    }
  });

  const aboardBoth = (db: any) =>
    db.events.push(
      ...[STUDENT, STUDENT_2].map((sid, i) => ({
        id: uid(300 + i),
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        trip_id: TRIP_ID,
        student_id: sid,
        kind: 'boarded',
        recorded_by: 'u-driver',
        captured_at: new Date(capturedAt),
      })),
    );
  const created38 = (db: any) =>
    db.transport_custody_events.create.mock.calls.map((c: any) => c[0].data);

  it('BP-TRANSPORT-ALIGHT-001 FR-001: alighting needs the current boarded state and a verified recipient; flag or phone never releases', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const alight = (extra: Record<string, unknown>) =>
      service.recordAlighting(as('u-officer'), TRIP_ID, {
        event_id: uid(10),
        student_id: STUDENT,
        outcome: 'confirmed',
        captured_at: capturedAt,
        location_present: false,
        ...extra,
      } as AlightingInput);

    // Never boarded: there is no current boarded state to release from.
    const notBoarded: any = await alight({
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
    }).catch((e) => e);
    expect(notBoarded).toBeInstanceOf(ConflictException);
    expect(created38(db)).toEqual([]);

    db.events.push({
      id: uid(300),
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      trip_id: TRIP_ID,
      student_id: STUDENT,
      kind: 'boarded',
      recorded_by: 'u-driver',
      captured_at: new Date(capturedAt),
    });
    // Boarded + stored phone number (legacy can_pickup) but no verified recipient.
    const phoneOnly: any = await alight({
      recipient_phone: '+254700000001',
    }).catch((e) => e);
    expect(phoneOnly).toBeInstanceOf(ForbiddenException);
    expect(phoneOnly.getResponse()).toMatchObject({
      code: 'TRANSPORT.HANDOVER.UNVERIFIED',
    });
    // A recipient who is not on the current handover authority is refused too.
    const stranger: any = await alight({
      recipient_ref: 'stranger-9',
      verification_ref: 'id-check-1',
    }).catch((e) => e);
    expect(stranger).toBeInstanceOf(ForbiddenException);
    expect(created38(db)).toEqual([]);
    expect(db.student_guardians.findMany).not.toHaveBeenCalled();
    expect(db.guardians.findMany).not.toHaveBeenCalled();

    // A revoked authority no longer verifies even the named recipient.
    db.authorities.forEach((a: any) => (a.revoked_at = new Date()));
    const revoked: any = await alight({
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
    }).catch((e) => e);
    expect(revoked).toBeInstanceOf(ConflictException);
    expect(created38(db)).toEqual([]);
    db.authorities.forEach((a: any) => (a.revoked_at = null));

    const released = await alight({
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
    });
    expect(released).toMatchObject({ state: 'alighted', duplicate: false });
    expect(created38(db)).toHaveLength(1);
    expect(created38(db)[0]).toMatchObject({
      kind: 'alighted',
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
    });
  });

  it('BP-TRANSPORT-ALIGHT-001 FR-002: alighting replay returns the one transition; an uncertain handover is never cleared by retry or sync', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    aboardBoth(db);
    const alight = (extra: Record<string, unknown>) =>
      service.recordAlighting(as('u-officer'), TRIP_ID, {
        student_id: STUDENT,
        captured_at: capturedAt,
        location_present: false,
        ...extra,
      } as AlightingInput);
    const verified = {
      outcome: 'confirmed',
      recipient_ref: 'guardian-1',
      verification_ref: 'id-check-77',
    };

    const first = await alight({ event_id: uid(11), ...verified });
    const replay = await alight({ event_id: uid(11), ...verified });
    const retryNewId = await alight({ event_id: uid(12), ...verified });
    expect(first).toMatchObject({ duplicate: false, event: { id: uid(11) } });
    expect(replay).toMatchObject({ duplicate: true, event: { id: uid(11) } });
    expect(retryNewId).toMatchObject({
      duplicate: true,
      event: { id: uid(11) },
    });
    expect(created38(db)).toHaveLength(1);

    const uncertain = await alight({
      event_id: uid(13),
      student_id: STUDENT_2,
      outcome: 'uncertain',
    });
    expect(uncertain).toMatchObject({ state: 'uncertain', duplicate: false });
    // Retry (confirmed) and replay of a sync both refuse to clear it.
    const retry: any = await alight({
      event_id: uid(14),
      student_id: STUDENT_2,
      ...verified,
    }).catch((e) => e);
    expect(retry).toBeInstanceOf(ConflictException);
    expect(retry.getResponse()).toMatchObject({
      code: 'TRANSPORT.HANDOVER.UNCERTAIN_OPEN',
    });
    const manifest = await service.getManifest(as('u-officer'), TRIP_ID);
    expect(
      manifest.learners.find((l: any) => l.studentId === STUDENT_2)?.state,
    ).toBe('uncertain');
    expect(manifest.counts).toMatchObject({ uncertain: 1, alighted: 1 });
    expect(created38(db)).toHaveLength(2);
    for (const m of ['update', 'updateMany', 'delete', 'deleteMany'] as const) {
      expect(db.transport_custody_events[m]).not.toHaveBeenCalled();
    }
  });

  it('BP-TRANSPORT-BOARD-001 FR-005: boarding is a separate transition recorded against the current trip; assignment never implies it', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const manifest = await service.getManifest(as('u-officer'), TRIP_ID);
    expect(manifest.counts).toMatchObject({ assigned: 2, boarded: 0 });
    expect(db.transport_custody_events.create).not.toHaveBeenCalled();

    const result = await service.recordBoarding(as('u-officer'), TRIP_ID, {
      event_id: uid(2),
      student_id: STUDENT,
      captured_at: capturedAt,
      location_present: false,
    });
    expect(result).toMatchObject({ duplicate: false });
    expect(created38(db)).toHaveLength(1);
    expect(created38(db)[0]).toMatchObject({
      kind: 'boarded',
      trip_id: TRIP_ID,
      student_id: STUDENT,
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
    });
    const after = await service.getManifest(as('u-officer'), TRIP_ID);
    expect(after.counts).toMatchObject({ boarded: 1, assigned: 1 });
  });

  it('BP-TRANSPORT-BOARD-001 FR-006: duplicate, wrong-trip and stale authority reconcile explicitly; missing capture is not the headcount', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const board = (eventId: string, studentId = STUDENT, tripId = TRIP_ID) =>
      service.recordBoarding(as('u-officer'), tripId, {
        event_id: eventId,
        student_id: studentId,
        captured_at: capturedAt,
        location_present: false,
      });
    const unassigned = uid(777);
    const wrong: any = await board(uid(1), unassigned).catch((e) => e);
    expect(wrong).toBeInstanceOf(ConflictException);
    expect(wrong.getResponse()).toMatchObject({ code: 'TRANSPORT.TRIP.WRONG' });
    expect(JSON.stringify(wrong.getResponse())).not.toContain(unassigned);

    await board(uid(2));
    const dup = await board(uid(3));
    expect(dup).toMatchObject({ duplicate: true, event: { id: uid(2) } });
    expect(created38(db)).toHaveLength(1);

    db.authorities.forEach((a: any) => (a.valid_to = PAST));
    const stale: any = await board(uid(4), STUDENT_2).catch((e) => e);
    expect(stale).toBeInstanceOf(ConflictException);
    expect(stale.getResponse()).toMatchObject({
      code: 'TRANSPORT.AUTHORITY.STALE',
    });
    expect(created38(db)).toHaveLength(1);

    const m = await service.getManifest(as('u-officer'), TRIP_ID);
    expect(m).toMatchObject({
      progressText: '1 of 2 learners recorded',
      physicalHeadcountRequired: true,
      headcountPrompt: TRANSPORT_COPY.headcountPrompt,
    });
  });

  // ---- race recovery, access and resilience (support the anchors above) ----
  const uniqueViolation = () =>
    new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
  const boardedRow = (studentId: string, n: number) => ({
    id: uid(n),
    tenant_id: 'tenant-1',
    organization_id: 'org-1',
    trip_id: TRIP_ID,
    student_id: studentId,
    kind: 'boarded',
    recorded_by: 'u-driver',
    captured_at: new Date(capturedAt),
  });
  const aboard = (db: any, n = 300) => db.events.push(boardedRow(STUDENT, n));
  const dto = (extra: Partial<AlightingInput> = {}): AlightingInput => ({
    outcome: 'confirmed',
    event_id: uid(60),
    student_id: STUDENT,
    captured_at: capturedAt,
    location_present: false,
    ...extra,
  });

  describe('authority is re-judged under lock inside the custody write transaction', () => {
    // The revoker's UPDATE needs the row exclusively: the FOR SHARE lock either
    // waits for it (and the re-read then sees it) or orders the append first.
    // The mock revokes at the moment the lock statement runs, i.e. AFTER the
    // outer pre-transaction read judged the authority current.
    const revokeOnLock = (db: any) =>
      db.$queryRaw
        .mockResolvedValueOnce([{ id: 'student' }])
        .mockImplementationOnce(async () => {
          for (const row of db.authorities) row.revoked_at = new Date();
          return [];
        });
    const lockSql = (db: any) => {
      expect(db.$queryRaw.mock.calls[0][0].text).toContain('FOR UPDATE');
      const query = db.$queryRaw.mock.calls[1][0];
      return { text: query.strings.join('?'), values: query.values };
    };

    it('refuses a release whose authority is revoked after the outer read, and writes nothing', async () => {
      const db = makeDb();
      const service = serviceFor(db);
      aboard(db);
      revokeOnLock(db);
      const refused: any = await service
        .recordAlighting(
          as('u-officer'),
          TRIP_ID,
          dto({
            outcome: 'confirmed',
            recipient_ref: 'guardian-1',
            verification_ref: 'id-1',
          }),
        )
        .catch((e) => e);
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.getResponse()).toMatchObject({
        code: 'TRANSPORT.AUTHORITY.STALE',
      });
      expect(db.transport_custody_events.create).not.toHaveBeenCalled();
      const { text, values } = lockSql(db);
      expect(text).toContain('transport_handover_authorities');
      expect(text).toContain('FOR SHARE');
      expect(text).toContain('tenant_id = ?::uuid');
      expect(text).toContain('organization_id = ?::uuid');
      expect(values).toEqual(
        expect.arrayContaining(['tenant-1', 'org-1', STUDENT, 'guardian-1']),
      );
    });

    it('refuses a boarding whose authority is revoked after the outer read, and writes nothing', async () => {
      const db = makeDb();
      const service = serviceFor(db);
      revokeOnLock(db);
      const refused: any = await service
        .recordBoarding(as('u-officer'), TRIP_ID, dto())
        .catch((e) => e);
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.getResponse()).toMatchObject({
        code: 'TRANSPORT.AUTHORITY.STALE',
      });
      expect(db.transport_custody_events.create).not.toHaveBeenCalled();
      expect(lockSql(db).text).toContain('FOR SHARE');
    });

    it('locks the named recipient only on a release, and every authority row of the learner on a boarding', async () => {
      const release = makeDb();
      aboard(release);
      await serviceFor(release).recordAlighting(
        as('u-officer'),
        TRIP_ID,
        dto({
          outcome: 'confirmed',
          recipient_ref: 'guardian-1',
          verification_ref: 'id-1',
        }),
      );
      const released = release.$queryRaw.mock.calls[1][0];
      expect(released.text.replace(/\s+/g, ' ')).toBe(
        'SELECT id FROM public.transport_handover_authorities WHERE tenant_id = $1::uuid AND organization_id = $2::uuid AND student_id = $3::uuid AND recipient_ref = $4 FOR SHARE',
      );
      expect(released.values).toEqual([
        'tenant-1',
        'org-1',
        STUDENT,
        'guardian-1',
      ]);

      const boarding = makeDb();
      await serviceFor(boarding).recordBoarding(
        as('u-officer'),
        TRIP_ID,
        dto(),
      );
      const boarded = boarding.$queryRaw.mock.calls[1][0];
      expect(boarded.text).not.toContain('recipient_ref');
      expect(boarded.values).toEqual(['tenant-1', 'org-1', STUDENT]);
    });

    it('a recipient_phone never stands in for the authority: a revocation after the outer read still refuses the release', async () => {
      const db = makeDb();
      const service = serviceFor(db);
      aboard(db);
      revokeOnLock(db);
      const refused: any = await service
        .recordAlighting(
          as('u-officer'),
          TRIP_ID,
          dto({
            outcome: 'confirmed',
            recipient_ref: 'guardian-1',
            verification_ref: 'id-1',
            recipient_phone: '+254****0001',
          }),
        )
        .catch((e) => e);
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.getResponse()).toMatchObject({
        code: 'TRANSPORT.AUTHORITY.STALE',
      });
      expect(db.transport_custody_events.create).not.toHaveBeenCalled();
      expect(lockSql(db).values).toEqual([
        'tenant-1',
        'org-1',
        STUDENT,
        'guardian-1',
      ]);
    });

    it('does not lock authority for an uncertain report, which asserts none', async () => {
      const db = makeDb();
      const service = serviceFor(db);
      aboard(db);
      await service.recordAlighting(
        as('u-officer'),
        TRIP_ID,
        dto({ outcome: 'uncertain' }),
      );
      expect(db.$queryRaw).not.toHaveBeenCalled();
    });
  });

  it('returns the twin when a concurrent boarding wins the unique race', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.transport_custody_events.create.mockImplementationOnce(async () => {
      db.events.push(boardedRow(STUDENT, 70));
      throw uniqueViolation();
    });
    const result = await service.recordBoarding(
      as('u-officer'),
      TRIP_ID,
      dto(),
    );
    expect(result).toMatchObject({ duplicate: true, event: { id: uid(70) } });
  });

  it('returns the twin when a concurrent release or resolution wins the unique race', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    aboard(db);
    const twin = {
      ...boardedRow(STUDENT, 71),
      kind: 'alighted',
      recipient_ref: 'guardian-1',
      verification_ref: 'id-1',
    };
    db.transport_custody_events.create.mockImplementationOnce(async () => {
      db.events.push(twin);
      throw uniqueViolation();
    });
    const released = await service.recordAlighting(
      as('u-officer'),
      TRIP_ID,
      dto({
        outcome: 'confirmed',
        recipient_ref: 'guardian-1',
        verification_ref: 'id-1',
      }),
    );
    expect(released).toMatchObject({
      duplicate: true,
      state: 'alighted',
      event: { id: uid(71) },
    });

    const other = makeDb();
    const second = serviceFor(other);
    other.events.push(boardedRow(STUDENT_2, 72), {
      ...boardedRow(STUDENT_2, 73),
      kind: 'uncertain',
      recorded_by: 'u-driver',
    });
    other.transport_custody_events.create.mockImplementationOnce(async () => {
      other.events.push({
        ...boardedRow(STUDENT_2, 74),
        kind: 'uncertain_resolved',
        resolves_event_id: uid(73),
      });
      throw uniqueViolation();
    });
    const resolution = {
      resolution_id: uid(75),
      reason: 'ID checked',
      verification_ref: 'id-2',
    };
    const cleared = await second.resolveHandover(
      as('u-officer'),
      TRIP_ID,
      uid(73),
      resolution,
    );
    expect(cleared).toMatchObject({ duplicate: true, event: { id: uid(74) } });
  });

  it('answers a resolution replayed under its own client id with the recorded transition', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.events.push(boardedRow(STUDENT_2, 72), {
      ...boardedRow(STUDENT_2, 73),
      kind: 'uncertain',
      recorded_by: 'u-driver',
    });
    const resolution = {
      resolution_id: uid(75),
      reason: 'ID checked at the school office',
      verification_ref: 'id-2',
    };
    const first = await service.resolveHandover(
      as('u-officer'),
      TRIP_ID,
      uid(73),
      resolution,
    );
    const again = await service.resolveHandover(
      as('u-officer'),
      TRIP_ID,
      uid(73),
      resolution,
    );
    expect(first).toMatchObject({ duplicate: false, event: { id: uid(75) } });
    expect(again).toMatchObject({
      duplicate: true,
      state: 'alighted',
      event: { id: uid(75) },
    });
    expect(db.transport_custody_events.create).toHaveBeenCalledTimes(1);
  });

  it('rethrows any write failure that is not a unique race', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.transport_custody_events.create.mockRejectedValueOnce(
      new TypeError('bug'),
    );
    await expect(
      service.recordBoarding(as('u-officer'), TRIP_ID, dto()),
    ).rejects.toBeInstanceOf(TypeError);
  });

  it('refuses a client id already used for another learner or kind', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.events.push(boardedRow(STUDENT_2, 80));
    const reuse: any = await service
      .recordBoarding(as('u-officer'), TRIP_ID, dto({ event_id: uid(80) }))
      .catch((e) => e);
    expect(reuse).toBeInstanceOf(ConflictException);
    expect(reuse.getResponse()).toMatchObject({
      code: 'TRANSPORT.INTENT.CONFLICT',
    });
  });

  it('lets a driver assigned to the vehicle capture, but never resolve, and hides other trips', async () => {
    const db = makeDb();
    db.user_roles.findMany.mockResolvedValue([
      { role: 'driver', organization_id: null },
    ]);
    db.driver_vehicle_assignments.findMany.mockResolvedValue([
      {
        id: 'dva-1',
        vehicle_id: 'veh-1',
        route_id: null,
        created_at: new Date(),
      },
    ]);
    const service = serviceFor(db);
    const first = await service.recordBoarding(as('u-driver'), TRIP_ID, dto());
    expect(first.duplicate).toBe(false);
    expect(
      db.transport_custody_events.create.mock.calls[0][0].data.recorded_by,
    ).toBe('u-driver');
    const manifest = await service.getManifest(as('u-driver'), TRIP_ID);
    expect(manifest.counts.total).toBe(2);
    // The driver recorded an uncertain handover; resolving it alone is refused.
    db.events.push(
      { ...boardedRow(STUDENT_2, 81) },
      {
        ...boardedRow(STUDENT_2, 82),
        kind: 'uncertain',
        recorded_by: 'u-driver',
      },
    );
    const alone: any = await service
      .resolveHandover(as('u-driver'), TRIP_ID, uid(82), {
        resolution_id: uid(83),
        reason: 'ok',
        verification_ref: 'v',
      })
      .catch((e) => e);
    expect(alone).toBeInstanceOf(ForbiddenException);
    // A driver on another vehicle sees a 404, exactly as for an unknown trip.
    db.driver_vehicle_assignments.findMany.mockResolvedValue([
      {
        id: 'dva-2',
        vehicle_id: 'veh-9',
        route_id: null,
        created_at: new Date(),
      },
    ]);
    await expect(
      service.getManifest(as('u-driver'), TRIP_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
    // An officer of a different school gets the same 404.
    db.user_roles.findMany.mockResolvedValue([
      { role: 'transport_officer', organization_id: 'org-2' },
    ]);
    await expect(
      service.getManifest(as('u-other'), TRIP_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('resolves only what exists: unknown event 404, missing reason or verification refused', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.events.push(boardedRow(STUDENT_2, 90), {
      ...boardedRow(STUDENT_2, 91),
      kind: 'uncertain',
      recorded_by: 'u-driver',
    });
    await expect(
      service.resolveHandover(as('u-officer'), TRIP_ID, uid(999), {
        resolution_id: uid(92),
        reason: 'r',
        verification_ref: 'v',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    const blank: any = await service
      .resolveHandover(as('u-officer'), TRIP_ID, uid(91), {
        resolution_id: uid(92),
        reason: '  ',
        verification_ref: 'v',
      })
      .catch((e) => e);
    expect(blank.getResponse()).toMatchObject({
      code: 'TRANSPORT.HANDOVER.UNVERIFIED',
    });
    expect(db.transport_custody_events.create).not.toHaveBeenCalled();
  });

  it('flags an over-capacity manifest and refuses an actor of another tenant', async () => {
    const db = makeDb();
    db.transport_vehicles.findFirst.mockImplementation(async () => ({
      id: 'veh-1',
      organization_id: 'org-1',
      capacity: 1,
    }));
    const service = serviceFor(db);
    expect(
      (await service.getManifest(as('u-officer'), TRIP_ID)).overCapacity,
    ).toBe(true);
    await expect(
      service.getManifest(
        { tenantId: 'tenant-2', userId: 'u-officer' },
        TRIP_ID,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('answers a refusal even when auditing the denial itself fails', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.audit_logs.create.mockRejectedValue(new Error('audit store down'));
    db.assignments.splice(0, db.assignments.length);
    const refused: any = await service
      .recordBoarding(as('u-officer'), TRIP_ID, dto())
      .catch((e) => e);
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.getResponse()).toMatchObject({
      code: 'TRANSPORT.TRIP.WRONG',
    });
  });

  it('rejects an oversized manifest instead of serving a silent prefix', async () => {
    const tooMany = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        student_id: uid(5000 + i),
        id: uid(5000 + i),
        kind: 'boarded',
      }));
    const assignedFlood = makeDb();
    assignedFlood.transport_trip_assignments.findMany.mockResolvedValueOnce(
      tooMany(201),
    );
    await expect(
      serviceFor(assignedFlood).getManifest(as('u-officer'), TRIP_ID),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    const studentFlood = makeDb();
    studentFlood.students.findMany.mockResolvedValueOnce(tooMany(201));
    await expect(
      serviceFor(studentFlood).getManifest(as('u-officer'), TRIP_ID),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    const eventFlood = makeDb();
    eventFlood.transport_custody_events.findMany.mockResolvedValueOnce(
      tooMany(1001),
    );
    await expect(
      serviceFor(eventFlood).getManifest(as('u-officer'), TRIP_ID),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
  });

  it('serves a manifest of exactly the caps and bounds every read at cap + 1', async () => {
    expect([MANIFEST_LIMIT, MANIFEST_EVENT_LIMIT]).toEqual([200, 1000]);
    const db = makeDb();
    db.transport_custody_events.findMany.mockResolvedValueOnce(
      Array.from({ length: MANIFEST_EVENT_LIMIT }, () => ({
        student_id: STUDENT,
        kind: 'boarded',
      })),
    );
    const manifest = await serviceFor(db).getManifest(as('u-officer'), TRIP_ID);
    expect(manifest.tripId).toBe(TRIP_ID);
    expect(db.transport_custody_events.findMany.mock.calls[0][0].take).toBe(
      MANIFEST_EVENT_LIMIT + 1,
    );
    expect(db.transport_trip_assignments.findMany.mock.calls[0][0].take).toBe(
      MANIFEST_LIMIT + 1,
    );
    expect(db.students.findMany.mock.calls[0][0].take).toBe(MANIFEST_LIMIT + 1);
  });

  it('refuses at exactly cap + 1 rows and names no partial roster', async () => {
    const rows = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        student_id: uid(7000 + i),
        kind: 'boarded',
      }));
    const atCap = makeDb();
    atCap.transport_trip_assignments.findMany.mockResolvedValueOnce(
      rows(MANIFEST_LIMIT),
    );
    await expect(
      serviceFor(atCap).getManifest(as('u-officer'), TRIP_ID),
    ).resolves.toMatchObject({ tripId: TRIP_ID });
    const overCap = makeDb();
    overCap.transport_trip_assignments.findMany.mockResolvedValueOnce(
      rows(MANIFEST_LIMIT + 1),
    );
    await expect(
      serviceFor(overCap).getManifest(as('u-officer'), TRIP_ID),
    ).rejects.toMatchObject({ status: 413 });
    const overEvents = makeDb();
    overEvents.transport_custody_events.findMany.mockResolvedValueOnce(
      rows(MANIFEST_EVENT_LIMIT + 1),
    );
    await expect(
      serviceFor(overEvents).getManifest(as('u-officer'), TRIP_ID),
    ).rejects.toMatchObject({ status: 413 });
  });

  // ---- converge: lost races settle on the winner, exact authority reads ----
  // The transition trigger's refusal reaches Prisma 7 + adapter-pg as a known
  // request error (P2039) whose driver cause carries the SQLSTATE.
  const transitionRefusal = (originalCode = '23514') =>
    new Prisma.PrismaClientKnownRequestError('check violation', {
      code: 'P2039',
      clientVersion: 'test',
      meta: { driverAdapterError: { cause: { originalCode } } },
    });
  const handoverRow = (
    studentId: string,
    n: number,
    kind: string,
    extra: Record<string, unknown> = {},
  ) => ({
    ...boardedRow(studentId, n),
    kind,
    recipient_ref: 'guardian-1',
    verification_ref: 'id-1',
    ...extra,
  });
  const confirmed = (extra: Record<string, unknown> = {}) =>
    dto({
      outcome: 'confirmed',
      recipient_ref: 'guardian-1',
      verification_ref: 'id-1',
      ...extra,
    });

  it('recognises only a check violation from the adapter as a custody transition refusal', () => {
    expect(isTransitionRefusal(transitionRefusal())).toBe(true);
    expect(isTransitionRefusal(transitionRefusal('23505'))).toBe(false);
    expect(isTransitionRefusal(uniqueViolation())).toBe(false);
    expect(isTransitionRefusal(new Error('boom'))).toBe(false);
    expect(isTransitionRefusal(undefined)).toBe(false);
  });

  it('settles a lost race on the committed winner: a release beats a concurrent uncertain report', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    aboard(db);
    db.transport_custody_events.create.mockImplementationOnce(async () => {
      db.events.push(handoverRow(STUDENT, 71, 'alighted'));
      throw transitionRefusal();
    });
    const result = await service.recordAlighting(
      as('u-officer'),
      TRIP_ID,
      dto({ outcome: 'uncertain' }),
    );
    // The loser is handed the ONE recorded transition; no second custody change.
    expect(result).toMatchObject({
      duplicate: true,
      state: 'alighted',
      event: { id: uid(71) },
    });
    expect(db.events.map((e: any) => e.kind)).toEqual(['boarded', 'alighted']);
    expect(db.transport_custody_events.create).toHaveBeenCalledTimes(1);
  });

  it('settles a lost race on the committed winner: an uncertain report beats a concurrent release', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    aboard(db);
    db.transport_custody_events.create.mockImplementationOnce(async () => {
      db.events.push(
        handoverRow(STUDENT, 72, 'uncertain', {
          recipient_ref: null,
          verification_ref: null,
        }),
      );
      throw transitionRefusal();
    });
    const refused: any = await service
      .recordAlighting(as('u-officer'), TRIP_ID, confirmed())
      .catch((e) => e);
    // The release is refused exactly as if it had arrived second in time, and
    // the uncertain handover stays visible for a human.
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.getResponse()).toMatchObject({
      code: 'TRANSPORT.HANDOVER.UNCERTAIN_OPEN',
    });
    expect(db.events.map((e: any) => e.kind)).toEqual(['boarded', 'uncertain']);
    expect(
      (await service.getManifest(as('u-officer'), TRIP_ID)).counts,
    ).toMatchObject({ uncertain: 1 });
  });

  it('settles a boarding that lost its seat mid-flight as a wrong-trip refusal', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.transport_custody_events.create.mockImplementationOnce(async () => {
      db.assignments[0].status = 'ended';
      throw transitionRefusal();
    });
    const refused: any = await service
      .recordBoarding(as('u-officer'), TRIP_ID, dto())
      .catch((e) => e);
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.getResponse()).toMatchObject({
      code: 'TRANSPORT.TRIP.WRONG',
    });
    expect(db.events).toHaveLength(0);
  });

  it('rethrows the original cause when the same append loses a race twice', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const refusal = transitionRefusal();
    db.transport_custody_events.create.mockRejectedValue(refusal);
    await expect(
      service.recordBoarding(as('u-officer'), TRIP_ID, dto()),
    ).rejects.toBe(refusal);
    // Decided twice, written twice, never silently turned into a success.
    expect(db.transport_custody_events.create).toHaveBeenCalledTimes(2);
  });

  it('a resolution that loses the race is answered from the committed resolution', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.events.push(boardedRow(STUDENT_2, 73), {
      ...boardedRow(STUDENT_2, 74),
      kind: 'uncertain',
      recorded_by: 'u-driver',
    });
    db.transport_custody_events.create.mockImplementationOnce(async () => {
      db.events.push({
        ...boardedRow(STUDENT_2, 75),
        kind: 'uncertain_resolved',
        resolves_event_id: uid(74),
        recorded_by: 'u-officer-2',
      });
      throw uniqueViolation();
    });
    const cleared = await service.resolveHandover(
      as('u-officer'),
      TRIP_ID,
      uid(74),
      {
        resolution_id: uid(76),
        reason: 'ID checked',
        verification_ref: 'id-2',
      },
    );
    expect(cleared).toMatchObject({ duplicate: true, event: { id: uid(75) } });
  });

  it('reads the authority that decides the question, not an arbitrary prefix of history', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    aboard(db);
    // Eighty lapsed or revoked rows pile up before the one current authority;
    // a capped, unordered read would miss it and refuse a verified release.
    db.authorities.splice(
      0,
      db.authorities.length,
      ...Array.from({ length: 80 }, (_, i) =>
        authority(STUDENT, {
          valid_from: new Date(PAST.getTime() - (i + 1) * 86_400_000),
          valid_to: PAST,
          revoked_at: i % 2 ? PAST : null,
        }),
      ),
      authority(STUDENT),
    );
    const released = await service.recordAlighting(
      as('u-officer'),
      TRIP_ID,
      confirmed(),
    );
    expect(released).toMatchObject({ duplicate: false, state: 'alighted' });
    // Revocation, window, recipient and school are all in the PREDICATE.
    const query = db.transport_handover_authorities.findMany.mock.calls[0][0];
    expect(query).toMatchObject({
      take: 1,
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        student_id: STUDENT,
        recipient_ref: 'guardian-1',
        revoked_at: null,
      },
    });
    expect(query.where.valid_from).toEqual({ lte: expect.any(Date) });
    expect(query.where.OR).toEqual([
      { valid_to: null },
      { valid_to: { gt: expect.any(Date) } },
    ]);
  });

  it('tells a stale authority from an unverified recipient', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    aboard(db);
    db.authorities.splice(
      0,
      db.authorities.length,
      authority(STUDENT, { valid_to: PAST }),
    );
    const stale: any = await service
      .recordAlighting(as('u-officer'), TRIP_ID, confirmed())
      .catch((e) => e);
    expect(stale).toBeInstanceOf(ConflictException);
    expect(stale.getResponse()).toMatchObject({
      code: 'TRANSPORT.AUTHORITY.STALE',
    });
    // The fallback read names the recipient's LATEST row, newest first.
    const latest = db.transport_handover_authorities.findMany.mock.calls[1][0];
    expect(latest).toMatchObject({
      take: 1,
      where: { recipient_ref: 'guardian-1', student_id: STUDENT },
    });
    expect(latest.orderBy).toEqual([{ valid_from: 'desc' }, { id: 'desc' }]);
    expect(latest.where.revoked_at).toBeUndefined();

    db.authorities.splice(0, db.authorities.length);
    const unknown: any = await service
      .recordAlighting(
        as('u-officer'),
        TRIP_ID,
        confirmed({ event_id: uid(61) }),
      )
      .catch((e) => e);
    expect(unknown).toBeInstanceOf(ForbiddenException);
    expect(unknown.getResponse()).toMatchObject({
      code: 'TRANSPORT.HANDOVER.UNVERIFIED',
    });
  });

  it('boarding needs any current authority of the learner, scoped to the school', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    await service.recordBoarding(as('u-officer'), TRIP_ID, dto());
    const query = db.transport_handover_authorities.findMany.mock.calls[0][0];
    expect(query.where).toMatchObject({
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      student_id: STUDENT,
      revoked_at: null,
    });
    expect(query.where).not.toHaveProperty('recipient_ref');
    expect(query.take).toBe(1);
    // A learner who has already boarded is not judged against authority again.
    db.transport_handover_authorities.findMany.mockClear();
    await service.recordBoarding(
      as('u-officer'),
      TRIP_ID,
      dto({ event_id: uid(62) }),
    );
    expect(db.transport_handover_authorities.findMany).not.toHaveBeenCalled();
  });

  it('answers a new-id boarding of a boarded learner with the recorded event, whatever the later scan captured', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const first = await service.recordBoarding(as('u-officer'), TRIP_ID, dto());
    const later = await service.recordBoarding(
      as('u-officer'),
      TRIP_ID,
      dto({
        event_id: uid(63),
        captured_at: '2026-10-12T07:15:00.000Z',
        stop_label: 'Another stop',
      }),
    );
    expect(later).toMatchObject({
      duplicate: true,
      event: { id: first.event.id },
    });
    expect(db.transport_custody_events.create).toHaveBeenCalledTimes(1);
  });

  it('reads the manifest assignments, learners and events in one RepeatableRead snapshot', async () => {
    const db = makeDb();
    db.$transaction.mockClear();
    await serviceFor(db).getManifest(as('u-officer'), TRIP_ID);
    // Without the isolation level the three reads see different commits, so a
    // boarding landing between them yields a roster that never existed.
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
  });

  it('scopes the custody, manifest and learner reads to the tenant and the school', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    await service.recordBoarding(as('u-officer'), TRIP_ID, dto());
    const school = { tenant_id: 'tenant-1', organization_id: 'org-1' };
    expect(db.transport_trip_assignments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          ...school,
          trip_id: TRIP_ID,
          student_id: STUDENT,
          status: 'assigned',
        }),
      }),
    );
    expect(db.transport_custody_events.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ...school, trip_id: TRIP_ID, student_id: STUDENT },
      }),
    );
    await service.getManifest(as('u-officer'), TRIP_ID);
    expect(db.transport_trip_assignments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ...school,
          trip_id: TRIP_ID,
          OR: [{ status: 'assigned' }, { student_id: { in: [STUDENT] } }],
        },
      }),
    );
    // Withdrawn learners are listed only while physical custody remains open.
    expect(db.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          ...school,
          OR: [{ deleted_at: null }, { id: { in: [STUDENT] } }],
        }),
      }),
    );
    expect(db.transport_custody_events.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { ...school, trip_id: TRIP_ID } }),
    );
  });

  it('keeps a stop label only when a location was actually captured', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    await service.recordBoarding(
      as('u-officer'),
      TRIP_ID,
      dto({ location_present: false, stop_label: 'Main gate' }),
    );
    expect(
      db.transport_custody_events.create.mock.calls[0][0].data,
    ).toMatchObject({ location_present: false, stop_label: null });
  });

  it('raises and clears the open-uncertain signal that a human is watching', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    try {
      const db = makeDb();
      const service = serviceFor(db);
      aboard(db);
      await service.recordAlighting(
        as('u-officer'),
        TRIP_ID,
        dto({ outcome: 'uncertain' }),
      );
      const lines = () => log.mock.calls.map((call) => String(call[0]));
      expect(lines()).toContainEqual(
        expect.stringContaining(
          '"signal":"transport_uncertain_handover_open","reason":"raised"',
        ),
      );
      const uncertain = db.events.find((e: any) => e.kind === 'uncertain');
      await service.resolveHandover(as('u-officer-2'), TRIP_ID, uncertain.id, {
        resolution_id: uid(77),
        reason: 'Handed to the guardian at the school office',
        verification_ref: 'id-3',
      });
      expect(lines()).toContainEqual(
        expect.stringContaining(
          '"signal":"transport_uncertain_handover_open","reason":"cleared"',
        ),
      );
      // No learner, trip or recipient identifier in any signal line.
      expect(lines().join(' ')).not.toContain(STUDENT);
      expect(lines().join(' ')).not.toContain(TRIP_ID);
    } finally {
      log.mockRestore();
    }
  });

  it('lets any operator assigned to the vehicle run a trip that names another driver (vehicle-level policy)', async () => {
    const db = makeDb();
    db.user_roles.findMany.mockResolvedValue([
      { role: 'driver', organization_id: null },
    ]);
    db.driver_vehicle_assignments.findMany.mockResolvedValue([
      {
        id: 'dva-1',
        vehicle_id: 'veh-1',
        route_id: null,
        created_at: new Date(),
      },
    ]);
    const original = db.transport_trips.findFirst.getMockImplementation();
    db.transport_trips.findFirst.mockImplementation(async (args: any) => {
      const trip = await original(args);
      return trip && { ...trip, driver_id: 'drv-someone-else' };
    });
    // The attendant who scans the children is assigned to the vehicle, not
    // named on the trip; the spec defines an operator by the vehicle.
    const boarded = await serviceFor(db).recordBoarding(
      as('u-attendant'),
      TRIP_ID,
      dto(),
    );
    expect(boarded.duplicate).toBe(false);
  });

  it('answers a replayed alighting with a different payload as 409, and never writes', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.events.push({
      id: uid(400),
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      trip_id: TRIP_ID,
      student_id: STUDENT,
      kind: 'boarded',
      recorded_by: 'u-driver',
      captured_at: new Date(capturedAt),
    });
    const alight = (extra: Record<string, unknown> = {}) =>
      service.recordAlighting(as('u-officer'), TRIP_ID, {
        event_id: uid(401),
        student_id: STUDENT,
        outcome: 'confirmed',
        recipient_ref: 'guardian-1',
        verification_ref: 'id-check-77',
        captured_at: capturedAt,
        location_present: false,
        ...extra,
      });
    expect(await alight()).toMatchObject({ duplicate: false });
    const writes = db.transport_custody_events.create.mock.calls.length;

    // Same intent id and learner, but a different recipient / verification /
    // capture time / location: a request id reused for a different request.
    for (const changed of [
      { recipient_ref: 'someone-else' },
      { verification_ref: 'id-check-99' },
      { captured_at: '2026-10-12T09:00:00.000Z' },
      { location_present: true, stop_label: 'Main gate' },
    ]) {
      const refused: any = await alight(changed).catch((e) => e);
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.getResponse()).toMatchObject({
        code: 'TRANSPORT.INTENT.CONFLICT',
      });
    }
    expect(db.transport_custody_events.create.mock.calls).toHaveLength(writes);

    // The identical payload is still an idempotent replay.
    expect(await alight()).toMatchObject({ duplicate: true });
  });

  it('answers a replayed confirmed alighting requested as uncertain (or the reverse) as 409', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.events.push({
      id: uid(410),
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      trip_id: TRIP_ID,
      student_id: STUDENT,
      kind: 'boarded',
      recorded_by: 'u-driver',
      captured_at: new Date(capturedAt),
    });
    const alight = (outcome: 'confirmed' | 'uncertain') =>
      service.recordAlighting(as('u-officer'), TRIP_ID, {
        event_id: uid(411),
        student_id: STUDENT,
        outcome,
        recipient_ref: 'guardian-1',
        verification_ref: 'id-check-77',
        captured_at: capturedAt,
        location_present: false,
      });
    expect(await alight('confirmed')).toMatchObject({ duplicate: false });
    const writes = db.transport_custody_events.create.mock.calls.length;
    const refused: any = await alight('uncertain').catch((e) => e);
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.getResponse()).toMatchObject({
      code: 'TRANSPORT.INTENT.CONFLICT',
    });
    expect(db.transport_custody_events.create.mock.calls).toHaveLength(writes);
    expect(await alight('confirmed')).toMatchObject({ duplicate: true });
  });
});
