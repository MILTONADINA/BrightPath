import type { PricingKind } from './platform-pricing.types';

/** Implement with the backend's existing pool; never a browser/provider SDK. */
export interface PricingSqlPort {
  document<T>(statement: string, parameters: readonly unknown[]): Promise<T>;
}

export interface PricingSchoolScope {
  tenantId: string;
  schoolId: string;
  country: string;
  /** Count DISTINCT active students from enrolments, not a browser estimate. */
  activeStudents: string;
  /** Billing owns the academic term/month window; no guessed term length. */
  periodStartsAt: Date;
  periodEndsAt: Date;
}

/**
 * Integration owner binds current actor authority and authoritative school,
 * enrolment count, and billing window in one consistent server-side snapshot.
 * A school id is an object request, never scope authority. Every method must
 * fail closed. No permissive/default implementation or module registration.
 */
export interface PricingAuthorityPort {
  school(
    actorId: string,
    requestedSchoolId: string,
  ): Promise<PricingSchoolScope>;
  assertPublisher(actorId: string, kind: PricingKind): Promise<void>;
}
