/**
 * Feature 52 (BPB-API-COHORT-EXPORT) FR-017, pure and non-activating. A retained
 * encrypted report may be kept for offline viewing only when a release profile
 * approves that retention. The stored copy shows its as-of identity, locks or
 * purges on expiry or revocation, and never renews read authority. FIRST_SCHOOL_
 * PORTAL_V1 approves no retention, so every retain request is refused there.
 */

export interface ReleaseRetentionProfile {
  profileId: string;
  retainedOfflineReportsApproved: boolean;
}

/** FIRST_SCHOOL_PORTAL_V1 is online-only and approves no retained report. */
export const FIRST_SCHOOL_PORTAL_V1_RETENTION: ReleaseRetentionProfile = {
  profileId: 'FIRST_SCHOOL_PORTAL_V1',
  retainedOfflineReportsApproved: false,
};

export interface RetainedReportRecord {
  reportId: string;
  asOf: Date;
  expiresAt: Date;
  revokedAt: Date | null;
}

/** Refuses to retain anything unless the active profile approves retention. */
export function retainReport(
  profile: ReleaseRetentionProfile,
  record: RetainedReportRecord,
): RetainedReportRecord {
  if (!profile.retainedOfflineReportsApproved) {
    throw new Error(
      'Retained offline reports are not approved in this profile',
    );
  }
  if (record.expiresAt.getTime() <= record.asOf.getTime()) {
    throw new Error('A retained report must expire after its as-of time');
  }
  return record;
}

export type OfflineReportAction =
  | { action: 'VIEW'; asOf: string; renewsAuthority: false }
  | {
      action: 'PURGE';
      reason: 'EXPIRED' | 'REVOKED' | 'NOT_APPROVED';
      renewsAuthority: false;
    };

/**
 * Offline viewing decision. Expiry or revocation locks the stored copy and
 * requests a purge. Viewing shows the as-of identity and never implies current
 * data or renews the read authority.
 */
export function offlineReportAction(input: {
  profile: ReleaseRetentionProfile;
  record: RetainedReportRecord;
  now: Date;
}): OfflineReportAction {
  if (!input.profile.retainedOfflineReportsApproved) {
    return { action: 'PURGE', reason: 'NOT_APPROVED', renewsAuthority: false };
  }
  if (input.record.revokedAt !== null) {
    return { action: 'PURGE', reason: 'REVOKED', renewsAuthority: false };
  }
  if (input.now.getTime() >= input.record.expiresAt.getTime()) {
    return { action: 'PURGE', reason: 'EXPIRED', renewsAuthority: false };
  }
  return {
    action: 'VIEW',
    asOf: input.record.asOf.toISOString(),
    renewsAuthority: false,
  };
}
