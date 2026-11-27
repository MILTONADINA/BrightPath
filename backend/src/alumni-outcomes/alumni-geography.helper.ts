import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DisclosedCell,
  suppressPartition,
  totalDisclosable,
} from './alumni-outcome-suppression.helper';

/**
 * FR-005 / FR-006 / US-49.3. Only consented, coarsened geography is used.
 * COUNTRY and REGION are the coarse levels; anything finer (city, point,
 * address, a person marker) is refused outright - a precise-person map has
 * no lawful projection.
 */
export const GEOGRAPHY_LEVELS = [
  'COUNTRY',
  'REGION',
  'CITY',
  'PRECISE',
] as const;
export type GeographyLevel = (typeof GEOGRAPHY_LEVELS)[number];
export const COARSE_LEVELS: readonly GeographyLevel[] = ['COUNTRY', 'REGION'];

const RANK: Record<GeographyLevel, number> = {
  COUNTRY: 0,
  REGION: 1,
  CITY: 2,
  PRECISE: 3,
};

/**
 * Refuses a level finer than coarse, or finer than the consent the
 * projection was computed from (a country-only consent cannot answer REGION).
 */
export function assertPrecisionAllowed(
  requested: GeographyLevel,
  consentedMax: GeographyLevel | null,
): void {
  const coarse = COARSE_LEVELS.includes(requested);
  const consented =
    consentedMax !== null && RANK[requested] <= RANK[consentedMax];
  if (!coarse || !consented) {
    throw new DomainException(
      ErrorCode.ALUMNI_GEOGRAPHY_PRECISION_REFUSED,
      'That location precision is not available.',
      { requested_level: requested },
    );
  }
}

export interface ProjectionRow {
  region_code: string;
  count: number;
}

export interface GeographyProjection {
  level: GeographyLevel;
  as_of: Date | null;
  regions: DisclosedCell[];
  total: number | null;
  person_markers: [];
}

/**
 * The projection is region counts only. Each region below the minimum cohort
 * is withheld with complementary suppression; a result whose own total
 * (the intersected filter) is below the minimum is withheld entirely.
 */
export function projectGeography(
  level: GeographyLevel,
  asOf: Date | null,
  rows: readonly ProjectionRow[],
  threshold?: number | null,
): GeographyProjection {
  const total = rows.reduce((s, r) => s + r.count, 0);
  if (!totalDisclosable(total, threshold)) {
    return { level, as_of: asOf, regions: [], total: null, person_markers: [] };
  }
  return {
    level,
    as_of: asOf,
    regions: suppressPartition(
      rows.map((r) => ({ key: r.region_code, count: r.count })),
      threshold,
    ),
    total,
    person_markers: [],
  };
}

/**
 * FR-006: a chapter never gets members from a projection. Membership needs
 * an approved chapter AND each member's own coarse-location plus cohort and
 * purpose grant; a suppressed or unavailable projection yields no members
 * and no implementation claim.
 */
export function chapterImplementationClaim(chapter: {
  state: string;
  approval_ref: string | null;
}): 'NOT_ACTIVE' | 'APPROVED_NO_IMPLEMENTATION_CLAIM' {
  return chapter.state === 'APPROVED' && !!chapter.approval_ref
    ? 'APPROVED_NO_IMPLEMENTATION_CLAIM'
    : 'NOT_ACTIVE';
}
