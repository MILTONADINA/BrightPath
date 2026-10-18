import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertAssignedTransportId,
  assignedTransportIds,
} from './transport-driver-scope.helper';

function pageById<Row extends { id: string }>(
  rows: Row[],
  args: {
    cursor?: { id: string };
    skip?: number;
    where: { id?: { gt?: string } };
    take: number;
  },
): Row[] {
  if (args.cursor) {
    const start = rows.findIndex((row) => row.id === args.cursor!.id);
    return rows.slice(
      start + (args.skip ?? 0),
      start + (args.skip ?? 0) + args.take,
    );
  }
  const after = args.where.id?.gt;
  const start = after ? rows.findIndex((row) => row.id === after) + 1 : 0;
  return rows.slice(start, start + args.take);
}

describe('transport driver assignment scope', () => {
  const prisma = {
    driver_vehicle_assignments: { findMany: jest.fn() },
  };

  beforeEach(() => jest.clearAllMocks());

  it('INV-TRUTH-004: includes an assignment beyond the first 100 rows', async () => {
    const assignments = Array.from({ length: 101 }, (_, index) => ({
      id: `assignment-${String(index).padStart(3, '0')}`,
      vehicle_id: `vehicle-${String(index).padStart(3, '0')}`,
      route_id: `route-${String(index).padStart(3, '0')}`,
    }));
    prisma.driver_vehicle_assignments.findMany.mockImplementation((args) =>
      Promise.resolve(pageById(assignments, args)),
    );

    const scope = await assignedTransportIds(
      prisma as unknown as PrismaService,
      'driver-user',
      'tenant-A',
    );

    expect(scope.vehicleIds).toContain('vehicle-100');
    expect(scope.routeIds).toContain('route-100');
    expect(prisma.driver_vehicle_assignments.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.driver_vehicle_assignments.findMany.mock.calls[1][0]).toEqual(
      expect.objectContaining({
        cursor: { id: 'assignment-100' },
        skip: 0,
      }),
    );
  });

  it('preserves denial for an unassigned vehicle', async () => {
    prisma.driver_vehicle_assignments.findMany.mockResolvedValue([]);
    await expect(
      assertAssignedTransportId(
        prisma as unknown as PrismaService,
        'driver-user',
        'tenant-A',
        'vehicle',
        'vehicle-foreign',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
