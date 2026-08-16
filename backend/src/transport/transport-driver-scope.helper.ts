import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';

export function requiresDriverAssignment(authorizedRoles?: string[]): boolean {
  return (
    !!authorizedRoles?.includes(APP_ROLES.DRIVER) &&
    authorizedRoles.every((role) => role === APP_ROLES.DRIVER)
  );
}

async function assignments(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
) {
  return prisma.driver_vehicle_assignments.findMany({
    where: {
      tenant_id: tenantId,
      end_date: null,
      transport_drivers: {
        tenant_id: tenantId,
        status: 'active',
        staff: {
          is: { user_id: userId, tenant_id: tenantId, deleted_at: null },
        },
      },
    },
    select: { vehicle_id: true, route_id: true },
    take: 100,
  });
}

export async function assignedTransportIds(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<{ vehicleIds: string[]; routeIds: string[] }> {
  const rows = await assignments(prisma, userId, tenantId);
  return {
    vehicleIds: [...new Set(rows.map((row) => row.vehicle_id))],
    routeIds: [
      ...new Set(rows.flatMap((row) => (row.route_id ? [row.route_id] : []))),
    ],
  };
}

export async function assertAssignedTransportId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  kind: 'vehicle' | 'route',
  id: string,
): Promise<void> {
  const ids = await assignedTransportIds(prisma, userId, tenantId);
  const allowed = kind === 'vehicle' ? ids.vehicleIds : ids.routeIds;
  if (!allowed.includes(id)) {
    throw new ForbiddenException(`Driver is not assigned to this ${kind}`);
  }
}
