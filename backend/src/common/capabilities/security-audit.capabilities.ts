/**
 * Feature 78 catalogue capabilities (Data Ownership & Isolation): write
 * (system), search, export, exceptional support disclosure and checkpoint
 * administration are distinct, and role rank grants none of them by itself.
 *
 * Role grants are deny-by-default: OWNER-GRANT-001 has not decided which roles
 * hold them, so this table stays empty. Export is admitted by a stored named
 * school grant and a platform read by the signed roster duty (FR-001); verify
 * and exceptional grants stay refused. BP-AUDIT-EXPORT-001 stays disabled in
 * FIRST_SCHOOL_PORTAL_V1.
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
  /**
   * The acting school when the REAL signed-in person holds `audit.export`
   * there by stored grant, else none; `tx` re-reads inside a transaction.
   * Present: roles never decide the export. The caller refuses impersonation.
   */
  exportSchools?(
    question: {
      tenantId: string;
      userId: string;
      sessionId: string | null;
      actingSchoolId: string | null;
    },
    tx?: unknown,
  ): Promise<string[]>;
  /** Present: the roster duty decides a platform read, never a role. */
  platformRead?(personId: string, sessionId: string | null): Promise<boolean>;
}

export const deniedByDefaultSecurityAuditCapabilities: SecurityAuditCapabilitySource =
  {
    holds(roles, capability) {
      const granted = SECURITY_AUDIT_CAPABILITY_GRANTS[capability] ?? [];
      return roles.some((role) => granted.includes(role));
    },
  };
