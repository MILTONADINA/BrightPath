import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { latestPublishedVersion } from './transport.helper';

const SCHEDULABLE_VEHICLE_STATUSES = new Set(['active', 'available']);

export async function createTripWithLockedVehicle(
  prisma: PrismaService,
  tenantId: string,
  vehicleId: string,
  data: Prisma.transport_tripsUncheckedCreateInput,
) {
  return prisma.$transaction(async (tx) => {
    const vehicles = await tx.$queryRaw<
      Array<{ id: string; status: string | null; organization_id?: string }>
    >(
      Prisma.sql`
        SELECT id, status, organization_id
        FROM public.transport_vehicles
        WHERE id = ${vehicleId}::uuid
          AND tenant_id = ${tenantId}::uuid
        FOR UPDATE
      `,
    );
    const vehicle = vehicles[0];
    if (!vehicle) {
      throw new BadRequestException('Vehicle not found in tenant');
    }
    if (!SCHEDULABLE_VEHICLE_STATUSES.has(vehicle.status ?? '')) {
      throw new ConflictException(
        `Vehicle status ${vehicle.status ?? 'unknown'} is not schedulable`,
      );
    }
    // BPA-TRANSPORT: a trip keeps the route version it was scheduled on, and
    // belongs to its vehicle's school. Both are optional for legacy callers.
    const version = data.route_id
      ? await latestPublishedVersion(tx, tenantId, data.route_id)
      : null;
    return tx.transport_trips.create({
      data: {
        ...data,
        ...(vehicle.organization_id && {
          organization_id: vehicle.organization_id,
        }),
        ...(version && { route_version_id: version.id }),
      },
    });
  });
}
