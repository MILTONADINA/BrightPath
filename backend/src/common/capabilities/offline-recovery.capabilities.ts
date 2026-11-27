/**
 * BPA-OFFLINE-RECOVERY capability vocabulary (feature 28, Data Ownership).
 *
 * Role names create no authority. Reading the profile-admission status needs
 * the audit/ops capability; operating offline recovery needs the
 * per-operation capability in the grant. Grants are DENY-BY-DEFAULT: no role
 * holds any capability below until OWNER-GRANT-001 is decided, so the
 * operator read view refuses every caller today.
 */
export const OFFLINE_RECOVERY_CAPABILITIES = [
  'offline_recovery.admission.read',
] as const;
export type OfflineRecoveryCapability =
  (typeof OFFLINE_RECOVERY_CAPABILITIES)[number];

/** Role -> capabilities. Intentionally empty (OWNER-GRANT-001 undecided). */
export const OFFLINE_RECOVERY_CAPABILITY_GRANTS: Readonly<
  Record<string, readonly OfflineRecoveryCapability[]>
> = Object.freeze({});

export function holdsOfflineRecoveryCapability(
  roles: readonly string[] | undefined,
  capability: OfflineRecoveryCapability,
  grants: Readonly<
    Record<string, readonly OfflineRecoveryCapability[]>
  > = OFFLINE_RECOVERY_CAPABILITY_GRANTS,
): boolean {
  if (!roles || roles.length === 0) return false;
  return roles.some((role) =>
    (Object.prototype.hasOwnProperty.call(grants, role)
      ? grants[role]
      : []
    ).includes(capability),
  );
}
