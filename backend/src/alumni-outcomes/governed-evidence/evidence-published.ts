import type { Prisma } from '@prisma/client';
import type { ProjectionRow } from '../alumni-geography.helper';
import { unavailable } from './evidence-guard';

function invalid(): never {
  return unavailable('ALUMNI.EVIDENCE.PROJECTION_INVALID');
}

/**
 * Region counts of a published geography version. Null data is a withheld
 * version (no cell); any other unexpected shape is refused, never read as empty.
 */
export function publishedRegions(data: Prisma.JsonValue): ProjectionRow[] {
  if (data === null) return [];
  if (typeof data !== 'object' || Array.isArray(data)) return invalid();
  const { regions } = data;
  if (!Array.isArray(regions)) return invalid();
  return regions.map((region) => {
    if (
      typeof region !== 'object' ||
      region === null ||
      Array.isArray(region) ||
      typeof region.region_code !== 'string' ||
      typeof region.count !== 'number'
    ) {
      return invalid();
    }
    return { region_code: region.region_code, count: region.count };
  });
}
