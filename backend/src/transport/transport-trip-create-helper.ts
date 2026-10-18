import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const SCHEDULABLE_VEHICLE_STATUSES = new Set(['active', 'available']);

export async function createTripWithLockedVehicle(
  prisma: PrismaService,
  tenantId: string,
  vehicleId: string,
  data: Prisma.transport_tripsUncheckedCreateInput,
) {
  return prisma.$transaction(async (tx) => {
    const vehicles = await tx.$queryRaw<
      Array<{ id: string; status: string | null }>
    >(
      Prisma.sql`
        SELECT id, status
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
    return tx.transport_trips.create({ data });
  });
}
