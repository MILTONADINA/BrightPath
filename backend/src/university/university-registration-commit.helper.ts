import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { CommitTertiaryRegistrationDto } from './dto/tertiary-registration-commit.dto';

/**
 * FR-007 / BP-BLUEPRINT-0507-001 pure checks for a registration commit. No I/O:
 * the service loads rows under lock and passes them here before any write.
 */
export const REGISTRATION_COMMIT_REFUSALS = [
  'offering_not_found',
  'offering_scope_missing',
  'mixed_school_scope',
  'school_scope_refused',
  'capacity_undefined',
] as const;

export type RegistrationCommitRefusal =
  (typeof REGISTRATION_COMMIT_REFUSALS)[number];

export interface CommitOfferingRow {
  id: string;
  organization_id: string | null;
  max_enrollment: number | null;
}

export type OfferingScopeCheck =
  | { ok: true; organizationId: string }
  | { ok: false; refusal: RegistrationCommitRefusal };

/**
 * Every requested offering must exist in the tenant/period, carry a leaf school
 * (NULL legacy rows fail closed), share one school, fall inside the caller's
 * authority and declare a capacity. The check never falls back to a default.
 */
export function checkOfferingScope(
  rows: readonly CommitOfferingRow[],
  requestedCount: number,
  scope: ActorOrganizationScope,
): OfferingScopeCheck {
  if (rows.length !== requestedCount) {
    return { ok: false, refusal: 'offering_not_found' };
  }
  if (rows.some((row) => row.organization_id === null)) {
    return { ok: false, refusal: 'offering_scope_missing' };
  }
  const schools = new Set(rows.map((row) => row.organization_id as string));
  if (schools.size !== 1) {
    return { ok: false, refusal: 'mixed_school_scope' };
  }
  const organizationId = [...schools][0];
  if (!scopeCoversOrganization(scope, organizationId)) {
    return { ok: false, refusal: 'school_scope_refused' };
  }
  if (rows.some((row) => row.max_enrollment === null)) {
    return { ok: false, refusal: 'capacity_undefined' };
  }
  return { ok: true, organizationId };
}

export interface CommitAggregateRow {
  id: string;
  organization_id: string;
  base_version: number;
  student_id: string;
  academic_year_id: string;
  semester: number;
  tertiary_course_reservations: { offering_id: string }[];
}

export interface CommitResultShape {
  status: 'committed' | 'replayed';
  aggregate_id: string;
  organization_id: string;
  base_version: number;
  reservations: { offering_id: string; outcome: 'reserved' }[];
}

/** A replay of the same intent must name the same learner, period and course set. */
export function sameCommitIntent(
  prior: CommitAggregateRow,
  dto: CommitTertiaryRegistrationDto,
  requested: readonly string[],
): boolean {
  return (
    prior.student_id === dto.student_id &&
    prior.academic_year_id === dto.academic_year_id &&
    prior.semester === dto.semester &&
    JSON.stringify(
      prior.tertiary_course_reservations.map((r) => r.offering_id).sort(),
    ) === JSON.stringify(requested)
  );
}

export function commitResultOf(
  aggregate: CommitAggregateRow,
  status: 'committed' | 'replayed',
): CommitResultShape {
  return {
    status,
    aggregate_id: aggregate.id,
    organization_id: aggregate.organization_id,
    base_version: aggregate.base_version,
    reservations: aggregate.tertiary_course_reservations.map((r) => ({
      offering_id: r.offering_id,
      outcome: 'reserved' as const,
    })),
  };
}

/** Maps a refused scope check to its HTTP error; shared by commit and transitions. */
export function registrationScopeError(
  refusal: RegistrationCommitRefusal,
): Error {
  if (refusal === 'school_scope_refused') {
    return new ForbiddenException({
      code: 'REGISTRATION_SCHOOL_SCOPE_REFUSED',
      message: 'Your role is not scoped to these course offerings',
    });
  }
  return new UnprocessableEntityException({
    code: `REGISTRATION_${refusal.toUpperCase()}`,
    message: 'Course offerings cannot be registered',
  });
}
