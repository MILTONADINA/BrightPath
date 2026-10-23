import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTransportReadOrganizationWhere,
  TRANSPORT_ROUTE_LIST_ROLES,
} from './transport-read-organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { TRANSPORT_EMBEDDED_MAX } from './transport-embedded-cap';
import { TransportCursorQueryDto } from './dto/transport-cursor-query.dto';

export type RouteListQuery = TransportCursorQueryDto & {
  vehicleRegistration?: string;
  active?: boolean;
  organizationId?: string;
};

const ROUTE_INCLUDE = {
  route_stops: {
    orderBy: { stop_order: 'asc' as const },
    take: TRANSPORT_EMBEDDED_MAX,
  },
  _count: {
    select: {
      transport_assignments: {
        where: { is_active: true, students: { deleted_at: null } },
      },
    },
  },
};

export async function findAllTransportRoutes(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  query: RouteListQuery = {},
) {
  const organizationWhere = await resolveTransportReadOrganizationWhere(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_ROUTE_LIST_ROLES,
  );
  const where: Prisma.transport_routesWhereInput = {
    tenant_id: tenantId,
    ...organizationWhere,
  };
  if (query.vehicleRegistration) {
    where.vehicle_registration = query.vehicleRegistration;
  }
  if (query.active !== undefined) where.is_active = query.active;
  if (query.organizationId) {
    const authorized = organizationWhere.organization_id?.in;
    where.organization_id =
      !authorized || authorized.includes(query.organizationId)
        ? query.organizationId
        : { in: [] };
  }

  return transportRoutePage(prisma, where, query);
}

export function findAssignedTransportRoutePage(
  prisma: PrismaService,
  tenantId: string,
  routeIds: string[],
  query: TransportCursorQueryDto = {},
) {
  return transportRoutePage(
    prisma,
    { tenant_id: tenantId, id: { in: routeIds } },
    query,
  );
}

async function transportRoutePage(
  prisma: PrismaService,
  where: Prisma.transport_routesWhereInput,
  query: TransportCursorQueryDto,
) {
  const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
  const [rows, total] = await Promise.all([
    prisma.transport_routes.findMany({
      where,
      include: ROUTE_INCLUDE,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    }),
    prisma.transport_routes.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
