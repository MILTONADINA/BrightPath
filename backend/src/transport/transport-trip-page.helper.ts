import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { TRANSPORT_LIST_MAX_LIMIT } from './dto/transport-trips.dto';
import { TRANSPORT_TRIPS_UNAPPLIED_OMIT } from './transport.helper';

/**
 * One page of the TENANT-LOCAL day's trips (not server-UTC; Vercel runs UTC).
 * trip_date is @db.Date (midnight-UTC of the date): match [day, day+1).
 * limit is clamped to the 100 page maximum; ordering is total (id tiebreak) so
 * pages never overlap or skip rows. Clients read page N+1 until a short page.
 */
export async function todayTripsPage(
  prisma: PrismaService,
  tenantId: string,
  vehicleIds: string[],
  limit: number,
  page: number,
) {
  const gte = new Date(await resolveTenantLocalDate(prisma, tenantId));
  const lt = new Date(gte);
  lt.setUTCDate(lt.getUTCDate() + 1);
  const take = Math.min(limit, TRANSPORT_LIST_MAX_LIMIT);
  return prisma.transport_trips.findMany({
    where: {
      tenant_id: tenantId,
      vehicle_id: { in: vehicleIds },
      trip_date: { gte, lt },
    },
    omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
    orderBy: [{ departure_time: 'asc' }, { id: 'asc' }],
    take,
    skip: (page - 1) * take,
  });
}

/**
 * One page of the tenant's trips, most recent first. Ordering is total (id
 * tiebreak), so pages never overlap or skip rows; clients read page N+1 until
 * a short page, which makes trips older than the first page reachable.
 */
export function recentTripsPage(
  prisma: PrismaService,
  tenantId: string,
  vehicleIds: string[],
  limit: number,
  page: number,
) {
  const take = Math.min(limit, TRANSPORT_LIST_MAX_LIMIT);
  return prisma.transport_trips.findMany({
    where: { tenant_id: tenantId, vehicle_id: { in: vehicleIds } },
    omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
    orderBy: [{ trip_date: 'desc' }, { id: 'asc' }],
    take,
    skip: (page - 1) * take,
  });
}
