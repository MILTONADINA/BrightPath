import { NotFoundException } from '@nestjs/common';
import { TRANSPORT_EMBEDDED_MAX } from './transport-embedded-cap';
import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  scopeFromRoleRowsForCapabilities,
} from '../common/organization-scope.helper';
import { createRouteStopWithNextOrder } from './route-stop-order.helper';
import { latestPublishedVersion } from './transport.helper';
import {
  deleteRouteLocked,
  deleteRouteStopLocked,
} from './transport-delete.helper';
import {
  TRANSPORT_ROUTE_DETAIL_ROLES,
  TRANSPORT_WRITE_ROLES,
  resolveTransportOrganizationScope,
  transportOrganizationWhere,
} from './transport-read-organization-scope.helper';

/** Roles whose own school may see a route's learner roster. */
export const ROUTE_ROSTER_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'teacher',
  'hod',
] as const;

const toTime = (time?: string | null): Date | undefined => {
  if (!time) return undefined;
  const full = /^\d{2}:\d{2}$/.test(time) ? `${time}:00` : time;
  return new Date(`1970-01-01T${full}Z`);
};

export async function findTransportRouteForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  includeRoster: boolean,
  actorUserId: string,
  capabilityRoles: readonly string[] = TRANSPORT_ROUTE_DETAIL_ROLES,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  // FR-011: a draft (never published) route reveals no learner and enrolls no
  // rider, so the roster is only ever attached once a version is published.
  const published = await latestPublishedVersion(
    prisma,
    tenantId,
    id,
    transportOrganizationWhere(scope),
  );
  // The roster is authorized by the roster roles held in THIS route's school,
  // never by a roster role the caller holds in another school of the tenant.
  const rosterScope = scopeFromRoleRowsForCapabilities(
    includeRoster && published
      ? await resolveActorRoleRows(prisma, tenantId, actorUserId)
      : [],
    ROUTE_ROSTER_ROLES,
  );
  const route = await prisma.transport_routes.findFirst({
    where: { id, tenant_id: tenantId, ...transportOrganizationWhere(scope) },
    include: {
      route_stops: {
        orderBy: { stop_order: 'asc' },
        take: TRANSPORT_EMBEDDED_MAX,
      },
      ...(includeRoster &&
        published && {
          transport_assignments: {
            where: {
              is_active: true,
              students: { deleted_at: null },
              transport_routes: transportOrganizationWhere(rosterScope),
            },
            orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
            take: TRANSPORT_EMBEDDED_MAX,
            include: { students: { select: STUDENT_IDENTITY_SELECT } },
          },
        }),
    },
  });
  if (!route) throw new NotFoundException('Route not found');
  return {
    ...route,
    publication: published
      ? { state: 'published' as const, version: published.version }
      : { state: 'draft' as const, version: null },
  };
}

export async function updateTransportRouteForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.transport_routesUncheckedUpdateInput,
  actorUserId: string,
) {
  const route = await findTransportRouteForActor(
    prisma,
    id,
    tenantId,
    true,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  return prisma.transport_routes.update({
    where: { id, tenant_id: tenantId, organization_id: route.organization_id },
    data: { ...data, updated_at: new Date() },
  });
}

export async function deleteTransportRouteForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string,
) {
  const route = await findTransportRouteForActor(
    prisma,
    id,
    tenantId,
    true,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  return deleteRouteLocked(prisma, id, tenantId, route.organization_id);
}

async function writeScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
) {
  return resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
}

export async function addTransportRouteStopForActor(
  prisma: PrismaService,
  routeId: string,
  tenantId: string,
  data: Omit<Prisma.route_stopsUncheckedCreateInput, 'route_id' | 'tenant_id'>,
  actorUserId: string,
) {
  const scope = await writeScope(prisma, tenantId, actorUserId);
  const route = await prisma.transport_routes.findFirst({
    where: { id: routeId, tenant_id: tenantId, ...transportOrganizationWhere(scope) }, // prettier-ignore
    select: { id: true },
  });
  if (!route) throw new NotFoundException('Route not found');
  const { pickup_time, dropoff_time, stop_order: _ignored, ...rest } = data;
  return createRouteStopWithNextOrder(prisma.route_stops, routeId, {
    ...rest,
    route_id: routeId,
    tenant_id: tenantId,
    pickup_time: toTime(pickup_time as string),
    dropoff_time: toTime(dropoff_time as string),
  });
}

export async function updateTransportRouteStopForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.route_stopsUncheckedUpdateInput,
  actorUserId: string,
) {
  const scope = await writeScope(prisma, tenantId, actorUserId);
  const stop = await prisma.route_stops.findFirst({
    where: {
      id,
      transport_routes: {
        tenant_id: tenantId,
        ...transportOrganizationWhere(scope),
      },
    },
  });
  if (!stop) throw new NotFoundException('Route stop not found');
  const { pickup_time, dropoff_time, ...rest } = data;
  return prisma.route_stops.update({
    where: {
      id,
      transport_routes: {
        tenant_id: tenantId,
        ...transportOrganizationWhere(scope),
      },
    },
    data: {
      ...rest,
      ...(pickup_time !== undefined && {
        pickup_time: toTime(pickup_time as string),
      }),
      ...(dropoff_time !== undefined && {
        dropoff_time: toTime(dropoff_time as string),
      }),
    },
  });
}

export async function deleteTransportRouteStopForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string,
) {
  const scope = await writeScope(prisma, tenantId, actorUserId);
  const stop = await prisma.route_stops.findFirst({
    where: {
      id,
      transport_routes: {
        tenant_id: tenantId,
        ...transportOrganizationWhere(scope),
      },
    },
    include: { transport_routes: { select: { organization_id: true } } },
  });
  if (!stop) throw new NotFoundException('Route stop not found');
  return deleteRouteStopLocked(
    prisma,
    id,
    tenantId,
    stop.transport_routes.organization_id,
  );
}

export async function reorderTransportRouteStopsForActor(
  prisma: PrismaService,
  routeId: string,
  stopOrders: { stopId: string; order: number }[],
  tenantId: string,
  actorUserId: string,
) {
  const scope = await writeScope(prisma, tenantId, actorUserId);
  const route = await prisma.transport_routes.findFirst({
    where: { id: routeId, tenant_id: tenantId, ...transportOrganizationWhere(scope) }, // prettier-ignore
  });
  if (!route) throw new NotFoundException('Route not found');
  const offset = 1_000_000;
  return prisma.$transaction(async (tx) => {
    for (const { stopId, order } of stopOrders) {
      await tx.route_stops.updateMany({
        where: {
          id: stopId,
          route_id: routeId,
          transport_routes: {
            tenant_id: tenantId,
            organization_id: route.organization_id,
          },
        },
        data: { stop_order: order + offset },
      });
    }
    let count = 0;
    for (const { stopId, order } of stopOrders) {
      const done = await tx.route_stops.updateMany({
        where: {
          id: stopId,
          route_id: routeId,
          transport_routes: {
            tenant_id: tenantId,
            organization_id: route.organization_id,
          },
        },
        data: { stop_order: order },
      });
      count += done.count;
    }
    return { count };
  });
}
