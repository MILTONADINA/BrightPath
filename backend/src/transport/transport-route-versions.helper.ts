import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  type route_stops,
  type transport_route_versions,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  type RouteStopInput,
  nextRouteVersion,
  projectDraftRoute,
  projectPublishedRoute,
} from '../common/graph-transport-policy-helper';
import {
  parseStoredStops,
  stopsToJson,
} from './transport-route-stops-json.helper';
import {
  CONTENDED_SERIALIZABLE_ATTEMPTS,
  runSerializableTransportTransaction,
} from './transport-assignment-idempotency.helper';
import {
  resolveTransportOrganizationScope,
  transportOrganizationWhere,
  type TransportOrganizationWhere,
} from './transport-read-organization-scope.helper';
import { auditTransport } from './transport-access.helper';
import {
  Db,
  TRANSPORT_OFFICER_ROLES,
  TRANSPORT_SCHEMA,
  foreignIntent,
  intentConflict,
  isUniqueViolation,
  refusalException,
} from './transport-core.helper';

export const clock = (time: Date | null): string | null =>
  time ? time.toISOString().slice(11, 16) : null;

export function toStopInputs(rows: route_stops[]): RouteStopInput[] {
  return rows.map((row) => ({
    order: row.stop_order,
    label: row.stop_name,
    pickupTime: clock(row.pickup_time),
    dropoffTime: clock(row.dropoff_time),
    locationDescription: row.location_description,
  }));
}

/** A route is published or previewed whole; more stops than this is rejected, never truncated. */
export const STOP_LIMIT = 100;
export const STOP_QUERY = (tenantId: string, routeId: string) =>
  ({
    where: { route_id: routeId, transport_routes: { tenant_id: tenantId } },
    orderBy: { stop_order: 'asc' },
  }) satisfies Prisma.route_stopsFindManyArgs;
export const tooManyStops = () =>
  new BadRequestException(`A route may have at most ${STOP_LIMIT} stops`);

export async function loadOfficerRoute(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  routeId: string,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_OFFICER_ROLES,
  );
  const route = await prisma.transport_routes.findFirst({
    where: {
      id: routeId,
      tenant_id: tenantId,
      ...transportOrganizationWhere(scope),
    },
    select: { id: true, organization_id: true },
  });
  if (!route) throw new NotFoundException('Route not found');
  return route;
}

export const versionView = (
  row: transport_route_versions,
  replayed: boolean,
) => ({
  ...projectPublishedRoute({
    routeId: row.route_id,
    version: row.version,
    publishedAt: row.published_at,
    stops: parseStoredStops(row.stops),
  }),
  replayed,
});

/**
 * FR-011/FR-012: publishing snapshots the route's stops and times (nothing
 * else) as the next immutable version. Trips already scheduled keep the
 * version they reference; a replay returns the first result.
 */
export async function publishRouteVersion(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  routeId: string,
  intentId: string,
) {
  const route = await loadOfficerRoute(prisma, tenantId, actorUserId, routeId);
  const ctx = { tenantId, userId: actorUserId };
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    try {
      return await runSerializableTransportTransaction(
        prisma,
        async (tx) => {
          await tx.$queryRaw(
            Prisma.sql`SELECT id FROM public.transport_routes WHERE id = ${routeId}::uuid AND tenant_id = ${tenantId}::uuid AND organization_id = ${route.organization_id}::uuid FOR UPDATE`,
          );
          const replay = await tx.transport_route_versions.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: route.organization_id,
              intent_id: intentId,
            },
          });
          if (replay) {
            if (replay.route_id !== routeId) throw intentConflict();
            return versionView(replay, true);
          }
          const stopRows = await tx.route_stops.findMany({
            ...STOP_QUERY(tenantId, routeId),
            take: STOP_LIMIT + 1,
          });
          if (stopRows.length >= STOP_LIMIT + 1) throw tooManyStops();
          if (stopRows.length === 0) {
            throw new BadRequestException('Route has no stops to publish');
          }
          const latest = await tx.transport_route_versions.findFirst({
            where: { tenant_id: tenantId, route_id: routeId },
            orderBy: { version: 'desc' },
            select: { version: true },
          });
          const version = nextRouteVersion(latest ? [latest.version] : []);
          const { stops } = projectPublishedRoute({
            routeId,
            version,
            publishedAt: new Date(),
            stops: toStopInputs(stopRows),
          });
          const row = await tx.transport_route_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: route.organization_id,
              route_id: routeId,
              version,
              stops: stopsToJson(stops),
              published_by: actorUserId,
              intent_id: intentId,
            },
          });
          await auditTransport(
            tx,
            ctx,
            'transport.route.published',
            { type: 'transport_route_version', id: row.id },
            { route_id: routeId, version },
          );
          return versionView(row, false);
        },
        CONTENDED_SERIALIZABLE_ATTEMPTS,
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await prisma.transport_route_versions.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: route.organization_id,
          intent_id: intentId,
        },
      });
      // No winner in this school: the id is held by another school (404).
      if (!winner) throw foreignIntent();
      if (winner.route_id !== routeId) throw intentConflict();
      return versionView(winner, true);
    }
  });
}

export interface RouteVersionQuery {
  limit?: number;
  before_version?: number;
}

/** Version history (newest first) plus the minimum draft projection. */
export async function listRouteVersions(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  routeId: string,
  query: RouteVersionQuery = {},
) {
  const route = await loadOfficerRoute(prisma, tenantId, actorUserId, routeId);
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const [rows, draftRows] = await Promise.all([
      prisma.transport_route_versions.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: route.organization_id,
          route_id: routeId,
          ...(query.before_version && {
            version: { lt: query.before_version },
          }),
        },
        orderBy: { version: 'desc' },
        take: limit + 1,
      }),
      prisma.route_stops.findMany({
        ...STOP_QUERY(tenantId, routeId),
        take: STOP_LIMIT + 1,
      }),
    ]);
    if (draftRows.length >= STOP_LIMIT + 1) throw tooManyStops();
    const page = rows.slice(0, limit);
    return {
      data: page.map((row) => versionView(row, false)),
      meta: {
        limit,
        nextBeforeVersion:
          rows.length > limit ? page[page.length - 1].version : null,
      },
      draft: projectDraftRoute({ routeId, stops: toStopInputs(draftRows) }),
    };
  });
}

/**
 * Latest published version of a route, or null while it is only a draft.
 * `school` narrows to the actor's schools where the caller has them; callers
 * without one (trip create compares the version's school to the vehicle's;
 * the legacy route assignment is tenant-scoped) pass none.
 */
export function latestPublishedVersion(
  db: Db,
  tenantId: string,
  routeId: string,
  school: TransportOrganizationWhere = {},
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    db.transport_route_versions.findFirst({
      where: { tenant_id: tenantId, route_id: routeId, ...school },
      orderBy: { version: 'desc' },
      select: { id: true, version: true, organization_id: true },
    }),
  );
}

/**
 * FR-011: a route that was never published is a draft and enrolls no rider.
 * Every path that seats a learner on a route - the trip assignment and the
 * legacy route assignment alike - refuses a draft with this one reason.
 */
export async function assertRoutePublished(
  db: Db,
  tenantId: string,
  routeId: string,
): Promise<void> {
  if ((await latestPublishedVersion(db, tenantId, routeId)) === null) {
    throw refusalException('route_not_published');
  }
}

/**
 * FR-012: a trip scheduled on a route version keeps that route. Re-pointing it
 * at another route is refused with a typed 409 (the database trigger would
 * otherwise answer an opaque check violation).
 */
export async function assertTripRouteUnpinned(
  db: Db,
  tenantId: string,
  tripId: string,
): Promise<void> {
  const pinned = await requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    db.transport_trips.findFirst({
      where: { id: tripId, tenant_id: tenantId },
      select: { route_version_id: true },
    }),
  );
  if (pinned?.route_version_id) {
    throw new ConflictException({
      code: 'TRANSPORT.TRIP.ROUTE_VERSION_PINNED',
      message: 'This trip was scheduled on a published route version.',
    });
  }
}
