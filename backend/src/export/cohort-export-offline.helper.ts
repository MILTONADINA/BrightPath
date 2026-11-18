/**
 * BPB-API-COHORT-EXPORT FR-017: retained encrypted offline report policy.
 *
 * Applies only to a release profile that approves retention; V1 approves none, so
 * `RETAINED_REPORT_PROFILE_APPROVED` is false and `retainedReportAllowed` refuses. The
 * rules below are what a later native/PWA profile must implement: the report shows its
 * as-of identity, locks or purges on expiry or revocation, and offline viewing never
 * renews authority or implies current data.
 */

export const RETAINED_REPORT_PROFILE_APPROVED = false;

export interface RetainedReportEnvelope {
  export_id: string;
  artifact_digest: string;
  as_of: string;
  expires_at: string;
  revoked_at: string | null;
  encrypted: boolean;
}

export type RetainedReportView =
  | { mode: 'VIEW'; as_of_label: string; current_data: false }
  | { mode: 'LOCKED'; reason: 'EXPIRED' | 'REVOKED' }
  | { mode: 'PURGE'; reason: 'UNENCRYPTED' | 'PROFILE_NOT_APPROVED' };

export function retainedReportAllowed(profileApproved: boolean): boolean {
  return profileApproved === true;
}

/**
 * Decide what an offline device may show. `now` is the device clock; offline viewing
 * never extends `expires_at` (there is no renewal input at all).
 */
export function retainedReportView(
  env: RetainedReportEnvelope,
  now: Date,
  profileApproved: boolean = RETAINED_REPORT_PROFILE_APPROVED,
): RetainedReportView {
  if (!retainedReportAllowed(profileApproved)) {
    return { mode: 'PURGE', reason: 'PROFILE_NOT_APPROVED' };
  }
  if (!env.encrypted) return { mode: 'PURGE', reason: 'UNENCRYPTED' };
  if (env.revoked_at) return { mode: 'LOCKED', reason: 'REVOKED' };
  if (Date.parse(env.expires_at) <= now.getTime()) {
    return { mode: 'LOCKED', reason: 'EXPIRED' };
  }
  return {
    mode: 'VIEW',
    as_of_label: `As of ${env.as_of}`,
    current_data: false,
  };
}
