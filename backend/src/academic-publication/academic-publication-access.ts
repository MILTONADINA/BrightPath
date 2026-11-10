import { UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';

/**
 * Staff roles that may REACH the feature 01 routes. Reaching a route grants
 * nothing: each handler admits its catalogue operation through the
 * deny-by-default grants in academic-publication.capabilities.ts. Learners and
 * guardians never reach these routes in the first profile (O-01-2, LB-08).
 */
export const ACADEMIC_PUBLICATION_STAFF_ROLES: AppRole[] = [
  UserRole.TEACHER,
  UserRole.HOD,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
  UserRole.PRINCIPAL,
  UserRole.ADMIN,
];

/** Provisional per-actor limits from the feature 01 API requirements (LB-34). */
export const ACADEMIC_PUBLICATION_THROTTLES = {
  draft: { long: { ttl: 60_000, limit: 300 } },
  lifecycle: { long: { ttl: 60_000, limit: 30 } },
  correction: { long: { ttl: 60_000, limit: 10 } },
  appeal: { long: { ttl: 3_600_000, limit: 5 } },
} as const;
