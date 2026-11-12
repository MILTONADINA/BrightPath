import type { Prisma } from '@prisma/client';
import {
  RELEASE_AUTHORITY_ENFORCED,
  deriveOperationStatus,
  ProviderOperationStatus,
  PROVIDER_DECISION_STATUSES,
  PROVIDER_EVIDENCE_KINDS,
  ProviderDecisionStatus,
  ProviderEvidence,
  ProviderEvidenceKind,
  ProviderOperationDecision,
} from '../common/graph-provider-custody-policy-helper';

/**
 * Row <-> policy mapping for integration_provider_decisions (FR-013).
 *
 * Every read selects rows for the caller's tenant OR the control-plane
 * catalogue class (tenant_id IS NULL, server-derived, never tenant-editable).
 * An unknown status/evidence kind maps to the most restrictive value so a
 * corrupt row can never admit an operation.
 */

export const DECISION_PUBLIC_SELECT = {
  id: true,
  tenant_id: true,
  catalogue_operation_id: true,
  provider: true,
  product_version: true,
  country: true,
  currency: true,
  account_ref: true,
  signing_key_ref: true,
  environment: true,
  status: true,
  evidence_digest: true,
  evidence: true,
  required_evidence: true,
  admitted_purposes: true,
  valid_from: true,
  valid_to: true,
  created_at: true,
} as const;

export type DecisionRow = Prisma.integration_provider_decisionsGetPayload<{
  select: typeof DECISION_PUBLIC_SELECT;
}>;

/** Tenant-or-catalogue predicate; the tenant always comes from the JWT. */
export function decisionScope(
  tenantId: string,
): Prisma.integration_provider_decisionsWhereInput {
  return { OR: [{ tenant_id: tenantId }, { tenant_id: null }] };
}

function toStatus(value: string): ProviderDecisionStatus {
  return (PROVIDER_DECISION_STATUSES as readonly string[]).includes(value)
    ? (value as ProviderDecisionStatus)
    : 'DISABLED';
}

function knownEvidenceKinds(values: string[]): ProviderEvidenceKind[] | null {
  const known = PROVIDER_EVIDENCE_KINDS as readonly string[];
  // An unknown required kind can never be satisfied: the caller disables the
  // decision rather than silently dropping the requirement.
  return values.every((v) => known.includes(v))
    ? (values as ProviderEvidenceKind[])
    : null;
}

function toEvidence(raw: Prisma.JsonValue): ProviderEvidence[] {
  if (!Array.isArray(raw)) return [];
  const out: ProviderEvidence[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const e = item as Record<string, unknown>;
    if (
      typeof e.kind !== 'string' ||
      !(PROVIDER_EVIDENCE_KINDS as readonly string[]).includes(e.kind) ||
      typeof e.digest !== 'string'
    ) {
      continue;
    }
    out.push({
      kind: e.kind as ProviderEvidenceKind,
      digest: e.digest,
      environment: e.environment === 'live' ? 'live' : 'sandbox',
      valid_to: typeof e.valid_to === 'string' ? new Date(e.valid_to) : null,
      revoked: e.revoked === true,
      contradicted: e.contradicted === true,
    });
  }
  return out;
}

export function toPolicyDecision(row: DecisionRow): ProviderOperationDecision {
  const required = knownEvidenceKinds(row.required_evidence);
  return {
    id: row.id,
    catalogue_operation_id: row.catalogue_operation_id,
    provider: row.provider,
    product_version: row.product_version,
    country: row.country,
    currency: row.currency,
    account_ref: row.account_ref,
    signing_key_ref: row.signing_key_ref,
    environment: row.environment === 'live' ? 'live' : 'sandbox',
    status: required ? toStatus(row.status) : 'DISABLED',
    valid_from: row.valid_from,
    valid_to: row.valid_to,
    evidence: toEvidence(row.evidence),
    required_evidence: required ?? [],
    admitted_purposes:
      row.admitted_purposes.length > 0 ? row.admitted_purposes : undefined,
  };
}

/** Secret-free API projection (evidence digests only, never evidence bodies). */
export function toDecisionView(row: DecisionRow) {
  return {
    id: row.id,
    scope: row.tenant_id ? ('tenant' as const) : ('catalogue' as const),
    catalogue_operation_id: row.catalogue_operation_id,
    provider: row.provider,
    product_version: row.product_version,
    country: row.country,
    currency: row.currency,
    environment: row.environment,
    status: row.status,
    evidence_digest: row.evidence_digest,
    valid_from: row.valid_from.toISOString(),
    valid_to: row.valid_to?.toISOString() ?? null,
  };
}

const STATUS_RANK: readonly ProviderOperationStatus[] = [
  'ENABLED',
  'LIVE_PENDING_RELEASE',
  'SANDBOX',
  'NEEDS_REVALIDATION',
  'DISABLED',
  'CANDIDATE',
];

/** FR-021: the most-available projected status across a provider's decisions. */
export function bestStatus(
  decisions: readonly ProviderOperationDecision[],
  now: Date,
): ProviderOperationStatus {
  const statuses = decisions.map((decision) =>
    deriveOperationStatus({
      decision,
      release_authority_enforced: RELEASE_AUTHORITY_ENFORCED,
      profile_admits_operation: RELEASE_AUTHORITY_ENFORCED,
      now,
    }),
  );
  return STATUS_RANK.find((s) => statuses.includes(s)) ?? 'CANDIDATE';
}
