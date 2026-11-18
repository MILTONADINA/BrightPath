import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';

/**
 * FR-007 / BP-BLUEPRINT-0507-001 pure checks for a registration commit. No I/O:
 * the service loads rows under lock and passes them here before any write.
 */
const REGISTRATION_COMMIT_REFUSALS = [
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
