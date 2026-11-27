/**
 * FR-011 / FR-012 (BP-CAND-0261, BP-CAND-0450): the provider-operation
 * admission register. Every provider operation is admitted separately, keyed
 * by its `catalogue_operation_id`, for one named country, currency, product,
 * version, operation kind and merchant account, in one tenant and one school
 * (ADR-006 leaf), with sandbox/live separation and a disable control.
 *
 * No owner approval of any provider operation exists (features/feature-19,
 * "Dependencies, Risks & Open Questions"; OWNER-GRANT-001 OPEN), so the
 * register is EMPTY: every initiation and every callback route is denied in
 * all environments until an entry with an approval reference is added here
 * through a reviewed change. An entry never holds a credential: it names the
 * custody reference only (the adapter owns the secret).
 */

/** Operation kinds. An admission for one kind never admits another (FR-012). */
export const PROVIDER_OPERATION_KINDS = [
  'inbound_collection',
  'payout',
  'recurring_mandate',
  'refund',
] as const;
export type ProviderOperationKind = (typeof PROVIDER_OPERATION_KINDS)[number];

export const PROVIDER_MODES = ['sandbox', 'live'] as const;
export type ProviderMode = (typeof PROVIDER_MODES)[number];

export interface ProviderOperationAdmission {
  /** Catalogue key of the operation (stable, opaque). */
  readonly catalogue_operation_id: string;
  readonly kind: ProviderOperationKind;
  /** ISO 3166-1 alpha-2 country of the merchant account. */
  readonly country: string;
  /** ISO 4217 currency; the only currency this operation may charge in. */
  readonly currency: string;
  /** Provider product name and pinned API version. */
  readonly product: string;
  readonly version: string;
  /** Opaque merchant account reference (never a credential). */
  readonly merchant_account_ref: string;
  readonly mode: ProviderMode;
  /** Tenant and school this account routes to; never taken from a request. */
  readonly tenant_id: string;
  readonly organization_id: string;
  /** Adapter that verifies callbacks and initiates for this account. */
  readonly adapter_id: string;
  /** Reference of the recorded credential-custody decision (not the secret). */
  readonly credential_custody_ref: string;
  /** Reference of the owner/provider approval that admitted this entry. */
  readonly approval_ref: string;
  readonly runbook_ref: string;
  readonly alert_ref: string;
  /** Disable control: a disabled entry admits nothing. Default true. */
  readonly disabled: boolean;
}

/**
 * The register. Empty: no provider operation is admitted (FR-005, FR-011).
 * Adding an entry requires its approval reference and a reviewed change.
 */
export const PROVIDER_OPERATION_ADMISSIONS: readonly ProviderOperationAdmission[] =
  Object.freeze([]);

/** A long unbroken key-like string: references are short opaque ids. */
const SECRET_SHAPED = /^[A-Za-z0-9+/=_.-]{41,}$/;
const MAX_REF_LENGTH = 120;

/**
 * An entry is admissible only when it is enabled, fully named and references
 * an approval, custody decision, runbook and alert. Any field that looks like
 * an inline credential makes the entry inadmissible (FR-012).
 */
export function isAdmissible(entry: ProviderOperationAdmission): boolean {
  if (entry.disabled) return false;
  if (!PROVIDER_OPERATION_KINDS.includes(entry.kind)) return false;
  if (!PROVIDER_MODES.includes(entry.mode)) return false;
  if (!/^[A-Z]{2}$/.test(entry.country)) return false;
  if (!/^[A-Z]{3}$/.test(entry.currency)) return false;
  const named = [
    entry.catalogue_operation_id,
    entry.product,
    entry.version,
    entry.merchant_account_ref,
    entry.tenant_id,
    entry.organization_id,
    entry.adapter_id,
    entry.credential_custody_ref,
    entry.approval_ref,
    entry.runbook_ref,
    entry.alert_ref,
  ];
  if (
    named.some(
      (v) =>
        typeof v !== 'string' ||
        v.trim().length === 0 ||
        v.length > MAX_REF_LENGTH,
    )
  ) {
    return false;
  }
  return !Object.values(entry).some(
    (v) => typeof v === 'string' && SECRET_SHAPED.test(v),
  );
}

/**
 * Find the one admissible entry for an operation id and kind. A missing,
 * disabled, duplicated or wrong-kind entry yields undefined (deny).
 */
export function findAdmission(
  register: readonly ProviderOperationAdmission[],
  catalogueOperationId: string,
  kind: ProviderOperationKind,
): ProviderOperationAdmission | undefined {
  const matches = register.filter(
    (e) => e.catalogue_operation_id === catalogueOperationId,
  );
  if (matches.length !== 1) return undefined;
  const [entry] = matches;
  if (entry.kind !== kind) return undefined;
  return isAdmissible(entry) ? entry : undefined;
}
