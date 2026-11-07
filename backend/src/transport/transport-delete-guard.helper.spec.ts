// PENDING-MIGRATION-COVERAGE: transport_vehicle_evidence @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_vehicle_write_intents @ 20261023000100_transport_evidence_history_and_guards.sql
import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertVehicleHasNoHistory,
  assertRouteHasNoAssignments,
  assertStopHasNoAssignments,
} from './transport-delete-guard.helper';

describe('transport-delete-guard.helper [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_evidence] [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_write_intents]', () => {
  const prisma = {
    fuel_logs: { count: jest.fn() },
    transport_trips: { count: jest.fn() },
    transport_vehicle_evidence: { count: jest.fn().mockResolvedValue(0) },
    transport_vehicle_write_intents: {
      count: jest.fn().mockResolvedValue(0),
    },
    transport_assignments: { count: jest.fn() },
    // student_transport has no Prisma model — the guard reaches it with a raw,
    // tenant-scoped COUNT, so the mock must answer one.
    $queryRaw: jest.fn().mockResolvedValue([{ n: BigInt(0) }]),
  };
  const db = prisma as unknown as PrismaService;

  afterEach(() => jest.clearAllMocks());

  describe('assertVehicleHasNoHistory', () => {
    it('passes when the vehicle has neither fuel logs nor trips', async () => {
      prisma.fuel_logs.count.mockResolvedValue(0);
      prisma.transport_trips.count.mockResolvedValue(0);
      await expect(
        assertVehicleHasNoHistory(db, 'v1', 't1'),
      ).resolves.toBeUndefined();
    });

    it('blocks on fuel spend alone (money)', async () => {
      prisma.fuel_logs.count.mockResolvedValue(1);
      prisma.transport_trips.count.mockResolvedValue(0);
      await expect(assertVehicleHasNoHistory(db, 'v1', 't1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('blocks on trip history alone (operational/safety record)', async () => {
      prisma.fuel_logs.count.mockResolvedValue(0);
      prisma.transport_trips.count.mockResolvedValue(1);
      await expect(assertVehicleHasNoHistory(db, 'v1', 't1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('blocks on safety evidence alone and reports its count', async () => {
      prisma.fuel_logs.count.mockResolvedValue(0);
      prisma.transport_trips.count.mockResolvedValue(0);
      prisma.transport_vehicle_evidence.count.mockResolvedValueOnce(3);
      await expect(assertVehicleHasNoHistory(db, 'v1', 't1')).rejects.toThrow(
        /3 safety evidence record\(s\)/,
      );
      expect(prisma.transport_vehicle_evidence.count).toHaveBeenCalledWith({
        where: { vehicle_id: 'v1', tenant_id: 't1' },
      });
    });

    it('blocks on the append-only write-intent ledger alone', async () => {
      prisma.fuel_logs.count.mockResolvedValue(0);
      prisma.transport_trips.count.mockResolvedValue(0);
      prisma.transport_vehicle_write_intents.count.mockResolvedValueOnce(2);
      await expect(assertVehicleHasNoHistory(db, 'v1', 't1')).rejects.toThrow(
        /2 vehicle write record\(s\)/,
      );
      expect(prisma.transport_vehicle_write_intents.count).toHaveBeenCalledWith(
        {
          where: { vehicle_id: 'v1', tenant_id: 't1' },
        },
      );
    });

    it('answers 503 when the evidence table is not migrated yet', async () => {
      prisma.fuel_logs.count.mockResolvedValue(0);
      prisma.transport_trips.count.mockResolvedValue(0);
      prisma.transport_vehicle_evidence.count.mockRejectedValueOnce({
        code: 'P2021',
        message: 'The table `public.transport_vehicle_evidence` does not exist',
      });
      await expect(assertVehicleHasNoHistory(db, 'v1', 't1')).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('names the retire-instead route in the message', async () => {
      prisma.fuel_logs.count.mockResolvedValue(2);
      prisma.transport_trips.count.mockResolvedValue(4);
      await expect(assertVehicleHasNoHistory(db, 'v1', 't1')).rejects.toThrow(
        /2 fuel log\(s\) and 4 trip record\(s\).*status/s,
      );
    });

    it('scopes both counts by tenant_id (Prisma bypasses RLS)', async () => {
      prisma.fuel_logs.count.mockResolvedValue(0);
      prisma.transport_trips.count.mockResolvedValue(0);
      await assertVehicleHasNoHistory(db, 'v9', 'tenant-9');
      expect(prisma.fuel_logs.count).toHaveBeenCalledWith({
        where: { vehicle_id: 'v9', tenant_id: 'tenant-9' },
      });
      expect(prisma.transport_trips.count).toHaveBeenCalledWith({
        where: { vehicle_id: 'v9', tenant_id: 'tenant-9' },
      });
    });
  });

  describe('assertRouteHasNoAssignments', () => {
    it('passes when no assignment references the route', async () => {
      prisma.transport_assignments.count.mockResolvedValue(0);
      await expect(
        assertRouteHasNoAssignments(db, 'r1', 't1'),
      ).resolves.toBeUndefined();
      expect(prisma.transport_assignments.count).toHaveBeenCalledWith({
        where: { route_id: 'r1', tenant_id: 't1' },
      });
    });

    it('blocks with the referencing count (R28-02 contract preserved)', async () => {
      prisma.transport_assignments.count.mockResolvedValue(5);
      await expect(assertRouteHasNoAssignments(db, 'r1', 't1')).rejects.toThrow(
        /Cannot delete route: 5 student transport assignment\(s\)/,
      );
    });

    // student_transport_route_id_fkey is ON DELETE CASCADE in the live DDL and
    // the table has NO model in schema.prisma, so transport_assignments.count()
    // could never see it. A route with only legacy riders deleted cleanly, 200,
    // and their pickup/dropoff stops and morning/afternoon flags went with it.
    it('REGRESSION: blocks on model-less student_transport rows alone', async () => {
      prisma.transport_assignments.count.mockResolvedValue(0);
      prisma.$queryRaw.mockResolvedValue([{ n: BigInt(3) }]);
      await expect(assertRouteHasNoAssignments(db, 'r1', 't1')).rejects.toThrow(
        /3 legacy student_transport record\(s\)/,
      );
    });

    it('counts student_transport scoped by route AND tenant', async () => {
      prisma.transport_assignments.count.mockResolvedValue(0);
      prisma.$queryRaw.mockResolvedValue([{ n: BigInt(0) }]);
      await assertRouteHasNoAssignments(db, 'r1', 't1');
      const call = prisma.$queryRaw.mock.calls[0];
      expect(JSON.stringify(call[0])).toMatch(/student_transport/);
      expect(call.slice(1)).toEqual(['r1', 't1']);
    });

    it('names both counts when a route has each kind of rider', async () => {
      prisma.transport_assignments.count.mockResolvedValue(2);
      prisma.$queryRaw.mockResolvedValue([{ n: BigInt(4) }]);
      await expect(assertRouteHasNoAssignments(db, 'r1', 't1')).rejects.toThrow(
        /2 student transport assignment\(s\) and 4 legacy student_transport record\(s\)/,
      );
    });

    it("does NOT block on route_stops/transport_stops — the route's own definition", async () => {
      // Those are lifecycle children, like dormitory_rooms in boarding: blocking
      // on them would make every route with a stop undeletable.
      prisma.transport_assignments.count.mockResolvedValue(0);
      prisma.$queryRaw.mockResolvedValue([{ n: BigInt(0) }]);
      await expect(
        assertRouteHasNoAssignments(db, 'r1', 't1'),
      ).resolves.toBeUndefined();
      expect(JSON.stringify(prisma.$queryRaw.mock.calls)).not.toMatch(
        /route_stops|transport_stops/,
      );
    });
  });

  describe('assertStopHasNoAssignments', () => {
    it('passes when nothing boards at the stop', async () => {
      prisma.transport_assignments.count.mockResolvedValue(0);
      await expect(
        assertStopHasNoAssignments(db, 'st1', 't1'),
      ).resolves.toBeUndefined();
    });

    it('blocks and splits active vs historical riders', async () => {
      prisma.transport_assignments.count
        .mockResolvedValueOnce(6)
        .mockResolvedValueOnce(2);
      await expect(assertStopHasNoAssignments(db, 'st1', 't1')).rejects.toThrow(
        /6 student transport assignment\(s\).*2 still active, 4 historical/s,
      );
    });

    it('blocks even when every rider has already been moved off (history only)', async () => {
      prisma.transport_assignments.count
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(0);
      await expect(
        assertStopHasNoAssignments(db, 'st1', 't1'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('scopes both counts by tenant_id', async () => {
      prisma.transport_assignments.count.mockResolvedValue(0);
      await assertStopHasNoAssignments(db, 'st9', 'tenant-9');
      expect(prisma.transport_assignments.count).toHaveBeenNthCalledWith(1, {
        where: { stop_id: 'st9', tenant_id: 'tenant-9' },
      });
      expect(prisma.transport_assignments.count).toHaveBeenNthCalledWith(2, {
        where: { stop_id: 'st9', tenant_id: 'tenant-9', is_active: true },
      });
    });
  });
});
