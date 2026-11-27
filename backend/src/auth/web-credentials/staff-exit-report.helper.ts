/**
 * Feature 42 FR-017 (BP-BLUEPRINT-0243-R01): at an effective exit each asset,
 * handover and retention item is reported SEPARATELY, including under
 * interruption. For FIRST_SCHOOL_PORTAL_V1 staff exit is grant revocation plus
 * session revocation (device sessions and BFF portal sessions); document
 * access, payroll recovery, asset return, handover and retention belong to
 * features that do not exist in that profile and are reported as such, never
 * as done.
 */
export type StaffExitItem =
  | 'GRANT_REVOCATION'
  | 'DEVICE_SESSION_REVOCATION'
  | 'BFF_SESSION_REVOCATION'
  | 'DOCUMENT_ACCESS'
  | 'PAYROLL_RECOVERY'
  | 'ASSET_RETURN'
  | 'HANDOVER'
  | 'RETENTION';

export type StaffExitItemStatus =
  'DONE' | 'NOT_REQUIRED' | 'INTERRUPTED' | 'NOT_IN_PROFILE';

export interface StaffExitReportLine {
  readonly item: StaffExitItem;
  readonly status: StaffExitItemStatus;
}

export const V1_EXIT_ITEMS: readonly StaffExitItem[] = [
  'GRANT_REVOCATION',
  'DEVICE_SESSION_REVOCATION',
  'BFF_SESSION_REVOCATION',
];

const LATER_PROFILE_ITEMS: readonly StaffExitItem[] = [
  'DOCUMENT_ACCESS',
  'PAYROLL_RECOVERY',
  'ASSET_RETURN',
  'HANDOVER',
  'RETENTION',
];

export interface StaffExitOutcome {
  /** True only when the offboarding transaction committed. */
  readonly committed: boolean;
  /** The user had a login identity whose grants were cut. */
  readonly hadIdentity: boolean;
  /**
   * The tenant-visible session outcome: true only for a tenant-wide actor,
   * whose operation ends this tenant's sessions. A global identity disable may
   * end more, but reporting it here would tell the tenant whether a grant
   * survives elsewhere (INV-TENANCY-001, class IDENTITY_LIFECYCLE).
   */
  readonly sessionsInScope: boolean;
  /** BFF storage outcome from revokeBffSessionsForScope. */
  readonly bff: 'REVOKED' | 'NO_SESSIONS' | 'NOT_INSTALLED' | null;
}

/**
 * Build one line per item. The offboarding writes run in ONE transaction, so
 * an interruption (no commit) leaves every V1 item INTERRUPTED: nothing is
 * reported done that did not commit.
 */
export function buildStaffExitReport(
  outcome: StaffExitOutcome,
): StaffExitReportLine[] {
  const v1 = V1_EXIT_ITEMS.map((item): StaffExitReportLine => {
    if (!outcome.committed) return { item, status: 'INTERRUPTED' };
    if (!outcome.hadIdentity) return { item, status: 'NOT_REQUIRED' };
    if (item === 'GRANT_REVOCATION') return { item, status: 'DONE' };
    if (!outcome.sessionsInScope) return { item, status: 'NOT_REQUIRED' };
    if (item === 'BFF_SESSION_REVOCATION' && outcome.bff === null)
      return { item, status: 'INTERRUPTED' };
    return { item, status: 'DONE' };
  });
  return [
    ...v1,
    ...LATER_PROFILE_ITEMS.map((item): StaffExitReportLine => ({
      item,
      status: 'NOT_IN_PROFILE',
    })),
  ];
}
