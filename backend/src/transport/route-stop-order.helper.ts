import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Collision-safe append of a route stop.
 *
 * `stop_order` was computed MAX(stop_order)+1 then inserted in two separate
 * statements, so two concurrent "add stop" calls read the same MAX and both
 * insert the same order — one loses on `@@unique([route_id, stop_order])` (500)
 * or, worse, silently drops if the caller swallows it. We recompute the MAX and
 * insert together, regenerating the order on a P2002 collision up to
 * `maxAttempts` times so a concurrent add just takes the next free slot.
 */
type RouteStopsDelegate = Pick<
  PrismaClient['route_stops'],
  'aggregate' | 'create'
>;

function isStopOrderCollision(e: unknown): boolean {
  if (
    !(e instanceof Prisma.PrismaClientKnownRequestError) ||
    e.code !== 'P2002'
  ) {
    return false;
  }
  const target = e.meta?.target;
  const flat =
    typeof target === 'string'
      ? target
      : Array.isArray(target) &&
          target.every((part): part is string => typeof part === 'string')
        ? target.join(',')
        : target == null
          ? ''
          : null;
  // Undefined target (some drivers omit it) is treated as a stop_order collision
  // so the retry still fires.
  return flat !== null && (flat === '' || flat.includes('stop_order'));
}

export async function createRouteStopWithNextOrder(
  delegate: RouteStopsDelegate,
  routeId: string,
  baseData: Omit<Prisma.route_stopsUncheckedCreateInput, 'stop_order'>,
  maxAttempts = 5,
): Promise<Awaited<ReturnType<PrismaClient['route_stops']['create']>>> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const agg = await delegate.aggregate({
      where: { route_id: routeId },
      _max: { stop_order: true },
    });
    const nextOrder = (agg._max.stop_order ?? 0) + 1;
    try {
      return await delegate.create({
        data: { ...baseData, stop_order: nextOrder },
      });
    } catch (e) {
      if (isStopOrderCollision(e)) {
        lastErr = e;
        continue;
      }
      throw e;
    }
  }
  throw lastErr;
}
