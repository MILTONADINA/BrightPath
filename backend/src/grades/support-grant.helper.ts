/**
 * FR-024 (BP-BLUEPRINT-0590-001): support-plan and service data stays
 * purpose-partitioned from the minimum standing projection and is read only
 * under a separate, minimum-purpose grant. A grant for standing or any other
 * purpose never opens support data; a grant is bound to one grantee, one
 * learner, one purpose and an expiry, and can be revoked.
 *
 * Pure: the caller supplies the grant record and the clock.
 */

export const SUPPORT_PURPOSE = 'support_plan_delivery' as const;

export interface SupportGrant {
  grant_id: string;
  student_id: string;
  grantee_id: string;
  purpose: string;
  expires_at: Date;
  revoked_at: Date | null;
}

export interface SupportReadRequest {
  student_id: string;
  grantee_id: string;
  purpose: string;
  now: Date;
}

/** Minimum standing projection: the decision reference, never support data. */
export interface StandingProjection {
  student_id: string;
  academic_standing: string;
  decision_id: string;
  effective_at: string;
}

/**
 * Allow a support-data read only when the grant is for exactly this learner,
 * this grantee and this purpose, is unexpired and unrevoked.
 */
export function canReadSupportData(
  grant: SupportGrant | null | undefined,
  request: SupportReadRequest,
): boolean {
  if (!grant) return false;
  if (request.purpose !== SUPPORT_PURPOSE) return false;
  if (grant.purpose !== SUPPORT_PURPOSE) return false;
  if (grant.revoked_at !== null) return false;
  if (grant.expires_at.getTime() <= request.now.getTime()) return false;
  return (
    grant.student_id === request.student_id &&
    grant.grantee_id === request.grantee_id
  );
}

/**
 * Project only the minimum standing fields. Support-plan fields that may exist
 * on the source row are dropped, so reading standing never exposes them.
 */
export function minimumStandingProjection(
  source: StandingProjection & Record<string, unknown>,
): StandingProjection {
  return {
    student_id: source.student_id,
    academic_standing: source.academic_standing,
    decision_id: source.decision_id,
    effective_at: source.effective_at,
  };
}
