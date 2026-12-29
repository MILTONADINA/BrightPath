import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { scopeCoversRecordOrganization } from '../common/organization-scope.helper';
import {
  TRANSPORT_ROUTE_LIST_ROLES,
  TRANSPORT_VEHICLE_LIST_ROLES,
  resolveTransportOrganizationScope,
} from './transport-read-organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

const ASSIGNMENT_PAGE_SIZE = 100;

export const holdsDriverAuthority = (authorizedRoles?: string[]): boolean =>
  !!authorizedRoles?.includes(APP_ROLES.DRIVER);

export function requiresDriverAssignment(authorizedRoles?: string[]): boolean {
  // FR-009.b: no role is restricted like a plain driver, never fleet-wide.
  return (authorizedRoles ?? []).every((role) => role === APP_ROLES.DRIVER);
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

/**
 * Detail access for a caller whose authorizing roles include DRIVER.
 *
 * The assigned-only gate used to apply only when EVERY authorizing role was
 * DRIVER, so a user who is a driver at school B and a teacher at school A
 * skipped it and read unassigned detail at B through the combined school
 * scope. Authority is per school: a record in a school that only a DRIVER row
 * covers needs the driver's open assignment, whatever other rows the user
 * holds elsewhere.
 */
export async function assertDriverScopedDetail(
  prisma: PrismaService,
  req: Request,
  kind: 'vehicle' | 'route',
  id: string,
): Promise<void> {
  const authorized = (req as Request & { authorizedRoles?: string[] })
    .authorizedRoles;
  if (!authorized || !holdsDriverAuthority(authorized)) return;
  const tenantId = requireTenantId(req.user?.tenant_id);
  const actorId = requireActorId(req.user?.sub);
  const others = authorized.filter((role) => role !== APP_ROLES.DRIVER);
  if (others.length > 0) {
    const scope = await resolveTransportOrganizationScope(
      prisma,
      tenantId,
      actorId,
      kind === 'vehicle'
        ? TRANSPORT_VEHICLE_LIST_ROLES
        : TRANSPORT_ROUTE_LIST_ROLES,
    ).catch((error: unknown) => {
      if (error instanceof ForbiddenException) return null;
      throw error;
    });
    if (scope) {
      const row =
        kind === 'vehicle'
          ? await prisma.transport_vehicles.findFirst({
              where: { id, tenant_id: tenantId },
              select: { organization_id: true },
            })
          : await prisma.transport_routes.findFirst({
              where: { id, tenant_id: tenantId },
              select: { organization_id: true },
            });
      // Unknown here: the scoped lookup that follows answers 404.
      if (!row || scopeCoversRecordOrganization(scope, row.organization_id)) {
        return;
      }
    }
  }
  await assertAssignedTransportId(prisma, actorId, tenantId, kind, id);
}
