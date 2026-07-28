import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertVehicleHasNoHistory,
  assertRouteHasNoAssignments,
  assertStopHasNoAssignments,
} from './transport-delete-guard.helper';

describe('transport-delete-guard.helper', () => {
  const prisma = {
    fuel_logs: { count: jest.fn() },
    transport_trips: { count: jest.fn() },
    transport_assignments: { count: jest.fn() },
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
        'Cannot delete route: 5 student transport assignment(s) reference it. Reassign or remove those first.',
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
