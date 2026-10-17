import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

const ASSIGNMENT_PAGE_SIZE = 100;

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
  // INV-TRUTH-004: the de-duplicated vehicle/route scope is authoritative, so
  // exhaust stable id pages instead of filtering one capped assignment prefix.
  const rows: Array<{
    id: string;
    vehicle_id: string;
    route_id: string | null;
    created_at: Date;
  }> = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page = toCursorPage(
      await prisma.driver_vehicle_assignments.findMany({
        ...createdAtCursorArgs(cursor),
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
        select: {
          id: true,
          vehicle_id: true,
          route_id: true,
          created_at: true,
        },
        orderBy: { id: 'asc' },
        take: ASSIGNMENT_PAGE_SIZE + 1,
      }),
      ASSIGNMENT_PAGE_SIZE,
      0,
    );
    assertMaterializationWithinLimit(
      rows.length,
      page.data.length,
      'driver assignment scope',
    );
    rows.push(...page.data);
    if (!page.meta.nextCursor) return rows;
    cursor = decodeCreatedAtCursor(page.meta.nextCursor);
  }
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
