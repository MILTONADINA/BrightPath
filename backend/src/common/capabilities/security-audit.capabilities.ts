/**
 * Feature 78 catalogue capabilities (Data Ownership & Isolation): write
 * (system), search, export, exceptional support disclosure and checkpoint
 * administration are distinct, and role rank grants none of them by itself.
 *
 * Grants are deny-by-default: OWNER-GRANT-001 has not decided which roles hold
 * them, and BP-AUDIT-EXPORT-001 is disabled in FIRST_SCHOOL_PORTAL_V1. Until a
 * signed decision fills this table every export, verify, grant-approval and
 * platform-audit operation answers the identity-opaque denial.
 */
export const SECURITY_AUDIT_CAPABILITIES = {
  EXPORT: 'audit.export',
  VERIFY: 'audit.verify',
  EXCEPTIONAL_DISCLOSURE_REQUEST: 'audit.exceptional_disclosure.request',
  EXCEPTIONAL_DISCLOSURE_APPROVE: 'audit.exceptional_disclosure.approve',
  CHECKPOINT_ADMIN: 'audit.checkpoint.admin',
  PLATFORM_READ: 'audit.platform.read',
} as const;

export type SecurityAuditCapability =
  (typeof SECURITY_AUDIT_CAPABILITIES)[keyof typeof SECURITY_AUDIT_CAPABILITIES];

/** Role grants per capability. Empty = nobody (OWNER-GRANT-001 undecided). */
export const SECURITY_AUDIT_CAPABILITY_GRANTS: Readonly<
  Record<SecurityAuditCapability, readonly string[]>
> = Object.freeze({
  'audit.export': [],
  'audit.verify': [],
  'audit.exceptional_disclosure.request': [],
  'audit.exceptional_disclosure.approve': [],
  'audit.checkpoint.admin': [],
  'audit.platform.read': [],
});

/** Injection token for a grant source; the default denies everything. */
export const SECURITY_AUDIT_CAPABILITY_SOURCE = Symbol(
  'SECURITY_AUDIT_CAPABILITY_SOURCE',
);

export interface SecurityAuditCapabilitySource {
  holds(roles: readonly string[], capability: SecurityAuditCapability): boolean;
}

export const deniedByDefaultSecurityAuditCapabilities: SecurityAuditCapabilitySource =
  {
    holds(roles, capability) {
      const granted = SECURITY_AUDIT_CAPABILITY_GRANTS[capability] ?? [];
      return roles.some((role) => granted.includes(role));
    },
  };
