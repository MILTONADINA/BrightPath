import { InternalServerErrorException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  MinimumStop,
  RouteStopInput,
} from '../common/graph-transport-policy-helper';

/** A stored route version whose stops JSON is not the published shape. */
export class MalformedStoredStopsError extends InternalServerErrorException {
  constructor(detail: string) {
    super({ code: 'transport_route_stops_malformed', message: detail });
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isClock = (value: unknown): value is string | null =>
  value === null || typeof value === 'string';

/**
 * Parse the stops JSON of a stored route version. Anything that is not an
 * array of { order, label, pickupTime, dropoffTime } is refused - a stored
 * row is never coerced into a shape it does not have.
 */
export function parseStoredStops(value: Prisma.JsonValue): RouteStopInput[] {
  if (!Array.isArray(value)) {
    throw new MalformedStoredStopsError('Stored route stops are not a list');
  }
  return value.map((item, index): RouteStopInput => {
    if (
      !isRecord(item) ||
      typeof item.order !== 'number' ||
      !Number.isFinite(item.order) ||
      typeof item.label !== 'string' ||
      !isClock(item.pickupTime) ||
      !isClock(item.dropoffTime)
    ) {
      throw new MalformedStoredStopsError(
        `Stored route stop ${index} is malformed`,
      );
    }
    return {
      order: item.order,
      label: item.label,
      pickupTime: item.pickupTime,
      dropoffTime: item.dropoffTime,
    };
  });
}

/** Build the JSON written to a route version; a plain object per stop. */
export function stopsToJson(
  stops: readonly MinimumStop[],
): Prisma.InputJsonValue {
  return stops.map(({ order, label, pickupTime, dropoffTime }) => ({
    order,
    label,
    pickupTime,
    dropoffTime,
  }));
}
