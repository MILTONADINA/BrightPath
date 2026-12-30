/**
 * FR-001 / FR-009 / FR-010 / FR-013 disclosure authorization (pure).
 *
 * A support principal is a platform operator (platform_admin, vendor) or any
 * caller acting through an impersonation session. It may read or export a
 * tenant's audit facts only under an active, purpose-bound, time-limited,
 * two-person-approved exceptional-disclosure grant for that tenant. Every
 * denial is the same identity-opaque decision: no reason, count or name.
 *
 * Export additionally needs the distinct `audit.export` catalogue capability;
 * role rank alone grants nothing (Data Ownership & Isolation).
 */
export const AUDIT_SUPPORT_PRINCIPAL_ROLES: readonly string[] = [
  'platform_admin',
  'vendor',
];

export type AuditDisclosureOperation = 'READ' | 'EXPORT' | 'VERIFY';

export interface AuditDisclosurePrincipal {
  userId: string;
  /** Tenant from the signed session; null for platform-only principals. */
  tenantId: string | null;
  roles: readonly string[];
  impersonating: boolean;
}

export interface AuditDisclosureGrant {
  id: string;
  tenant_id: string;
  grantee_id: string;
  requester_id: string;
  approver_id: string | null;
  purpose: string;
  approved_at: Date | null;
  expires_at: Date;
  revoked_at: Date | null;
}

export type AuditDisclosureDecision =
  | {
      allowed: true;
      basis: 'TENANT_PRINCIPAL' | 'CAPABILITY' | 'EXCEPTIONAL_GRANT';
      grantId: string | null;
    }
  | { allowed: false };

const DENY: AuditDisclosureDecision = { allowed: false };

export function isSupportPrincipal(
  principal: AuditDisclosurePrincipal,
): boolean {
  return (
    principal.impersonating ||
    principal.roles.some((r) => AUDIT_SUPPORT_PRINCIPAL_ROLES.includes(r))
  );
}

/** An exceptional grant is usable only when every two-person rule holds. */
export function isUsableExceptionalGrant(
  grant: AuditDisclosureGrant | null | undefined,
  principal: AuditDisclosurePrincipal,
  targetTenantId: string,
  now: Date,
): grant is AuditDisclosureGrant {
  if (!grant) return false;
  return (
    grant.tenant_id === targetTenantId &&
    grant.grantee_id === principal.userId &&
    grant.approver_id !== null &&
    grant.approved_at !== null &&
    grant.approver_id !== grant.grantee_id &&
    grant.approver_id !== grant.requester_id &&
    grant.revoked_at === null &&
    grant.expires_at.getTime() > now.getTime()
  );
}

export function decideAuditDisclosure(input: {
  principal: AuditDisclosurePrincipal;
  operation: AuditDisclosureOperation;
  targetTenantId: string | null;
  /** Holds the operation's catalogue capability (deny-by-default grants). */
  capabilityHeld: boolean;
  grant?: AuditDisclosureGrant | null;
  now: Date;
}): AuditDisclosureDecision {
  const { principal, operation, targetTenantId, now } = input;
  if (!targetTenantId) return DENY;
  if (isSupportPrincipal(principal)) {
    if (
      !isUsableExceptionalGrant(input.grant, principal, targetTenantId, now)
    ) {
      return DENY;
    }
    if (operation !== 'READ' && !input.capabilityHeld) return DENY;
    return {
      allowed: true,
      basis: 'EXCEPTIONAL_GRANT',
      grantId: input.grant.id,
    };
  }
  if (principal.tenantId !== targetTenantId) return DENY;
  if (operation === 'READ') {
    return { allowed: true, basis: 'TENANT_PRINCIPAL', grantId: null };
  }
  return input.capabilityHeld
    ? { allowed: true, basis: 'CAPABILITY', grantId: null }
    : DENY;
}
