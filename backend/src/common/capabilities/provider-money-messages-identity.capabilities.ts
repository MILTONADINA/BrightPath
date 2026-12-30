/**
 * Feature 75 catalogue capabilities (API Requirements table). Each provider
 * operation has its OWN capability; holding one never implies another, and
 * role rank grants nothing.
 *
 * Grants are DENY-BY-DEFAULT and, in every running build, stored named school
 * grants (feature 30 FR-087, PROVISIONAL): the school administrator grants one
 * capability to one person. No role label or rank admits anything.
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

export interface ProviderOperationGrantQuestion {
  readonly tenantId: string;
  readonly userId: string;
  readonly organizationId: string;
  readonly capability: ProviderOperationCapability;
  /** Derived from the session of this request, never from a client value. */
  readonly secondFactorVerified: boolean;
}

/** The bound source: stored grants of one person at one school. */
export interface ProviderOperationStoredGrants {
  holds(question: ProviderOperationGrantQuestion): Promise<boolean>;
}

/** The table form is for isolated policy fixtures only; no module binds it. */
export type ProviderOperationGrants =
  ProviderOperationStoredGrants | ProviderOperationGrantTable;

export function isStoredGrants(
  grants: ProviderOperationGrants,
): grants is ProviderOperationStoredGrants {
  return typeof (grants as { holds?: unknown }).holds === 'function';
}

export function rolesHoldCapability(
  grants: ProviderOperationGrantTable,
  roles: readonly string[],
  capability: ProviderOperationCapability,
): boolean {
  const holders = grants[capability] ?? [];
  return roles.some((role) => holders.includes(role));
}
