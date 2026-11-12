/**
 * Feature 75 catalogue capabilities (API Requirements table). Each provider
 * operation has its OWN capability; holding one never implies another, and
 * role rank grants nothing.
 *
 * Grants are DENY-BY-DEFAULT: which roles hold these capabilities is the
 * undecided owner item OWNER-GRANT-001, so the production grant table is
 * empty and every route below answers 403 until the owner records a grant.
 * Tests inject an explicit grant table through PROVIDER_OPERATION_GRANTS.
 */
export const PROVIDER_OPERATION_CAPABILITIES = [
  'finance.mandate.create',
  /** Revoke a SUCCEEDED mandate (Observability runbook "revoke a mandate"). */
  'finance.mandate.revoke',
  'finance.payout.create',
  'finance.payout.approve',
  'finance.prompt.send',
  'finance.tokenize.start',
  'finance.operation.read',
  'finance.operation.reconcile',
] as const;

export type ProviderOperationCapability =
  (typeof PROVIDER_OPERATION_CAPABILITIES)[number];

export type ProviderOperationGrantTable = Readonly<
  Partial<Record<ProviderOperationCapability, readonly string[]>>
>;

export const PROVIDER_OPERATION_GRANTS = Symbol('PROVIDER_OPERATION_GRANTS');

/** OWNER-GRANT-001 undecided: no role holds any provider-operation capability. */
export const DEFAULT_PROVIDER_OPERATION_GRANTS: ProviderOperationGrantTable =
  Object.freeze({});

export function rolesHoldCapability(
  grants: ProviderOperationGrantTable,
  roles: readonly string[],
  capability: ProviderOperationCapability,
): boolean {
  const holders = grants[capability] ?? [];
  return roles.some((role) => holders.includes(role));
}
