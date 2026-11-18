/**
 * Feature 93 (FR-001, FR-002, US-93.1) - atomic release-operation binding.
 *
 * Three separately owned contract groups. Each operation carries its own
 * catalogue_operation_id, atomic requirement/acceptance row and the authority
 * that may admit it. A family label, plan string, parent requirement,
 * controller prefix, role or UI flag is never an operation id and therefore
 * never admits anything: admission is an exact-id match plus the operation's
 * own group authority (and, once ADR-007 is accepted, a signed decision).
 *
 * The table is static and checked in. Nothing reads an environment variable or
 * feature flag to enable an operation (FR-004).
 */

export type ReleaseAuthorityGroup =
  'SAAS' | 'ACCOUNT_IDENTITY' | 'RELEASE_CONTROL';

export interface ReleaseOperationBinding {
  catalogue_operation_id: string;
  group: ReleaseAuthorityGroup;
  requirement_id: string;
  acceptance_id: string;
  /** The authority (owner decision id) that must grant this exact operation. */
  authority: string;
  method: 'GET' | 'POST' | null;
  /** Route relative to /api/v1; null for catalogued operations with no route yet. */
  path: string | null;
  /** True for a checked-in prototype handler that must stay unreachable. */
  prototype: boolean;
}

const saas = (
  id: string,
  requirement: string,
  method: ReleaseOperationBinding['method'],
  path: string | null,
  prototype = false,
): ReleaseOperationBinding => ({
  catalogue_operation_id: id,
  group: 'SAAS',
  requirement_id: requirement,
  acceptance_id: requirement.replace(/-001$/, '-AC-001'),
  authority: 'OWNER-SAAS-LIFECYCLE-001',
  method,
  path,
  prototype,
});

export const RELEASE_OPERATION_CATALOGUE: readonly ReleaseOperationBinding[] = [
  saas(
    'saas.subscription.create',
    'BP-SAAS-ACTIVATE-001',
    'POST',
    '/entitlements/subscription',
    true,
  ),
  saas(
    'saas.subscription.cancel_legacy',
    'BP-SAAS-CANCEL-001',
    'POST',
    '/entitlements/subscription/cancel',
    true,
  ),
  saas(
    'saas.subscription.cancel',
    'BP-SAAS-CANCEL-001',
    'POST',
    '/subscription/cancellations',
  ),
  saas(
    'saas.subscription.renew',
    'BP-SAAS-RENEW-001',
    'POST',
    '/platform/subscriptions/:id/renewals',
  ),
  saas(
    'saas.subscription.terms.list',
    'BP-SAAS-RENEW-001',
    'GET',
    '/platform/subscriptions/:id/terms',
  ),
  saas(
    'saas.collection_intent.reconcile',
    'BP-SAAS-RENEW-001',
    'POST',
    '/platform/subscriptions/:id/collection-intents/:intentId/reconciliation',
  ),
  saas(
    'saas.subscription.past_due.enter',
    'BP-SAAS-PAST-DUE-001',
    'POST',
    '/platform/subscriptions/:id/past-due',
  ),
  saas(
    'saas.subscription.past_due.clear',
    'BP-SAAS-PAST-DUE-001',
    'POST',
    '/platform/subscriptions/:id/past-due/clear',
  ),
  saas(
    'saas.subscription.read',
    'BP-SAAS-PAST-DUE-001',
    'GET',
    '/subscription/standing',
  ),
  saas(
    'saas.subscription.renewals_due.list',
    'BP-SAAS-RENEW-001',
    'GET',
    '/platform/subscriptions/renewals-due',
  ),
  saas(
    'saas.collection_intent.list',
    'BP-SAAS-RENEW-001',
    'GET',
    '/platform/subscriptions/collection-intents',
  ),
  saas(
    'saas.subscription.reactivation_eligibility.read',
    'BP-SAAS-REACTIVATE-001',
    'GET',
    '/platform/subscriptions/:id/reactivation-eligibility',
  ),
  // US-93.2 / FR-003: the existing cron trigger is a job bound to its own
  // operation; it is denied wherever the SaaS lifecycle rows are disabled.
  saas(
    'saas.subscription.lifecycle_cron',
    'BP-SAAS-PAST-DUE-001',
    'GET',
    '/internal/cron/subscription-lifecycle',
  ),
  saas(
    'saas.subscription.reactivate',
    'BP-SAAS-REACTIVATE-001',
    'POST',
    '/platform/subscriptions/:id/reactivation',
  ),
  {
    catalogue_operation_id: 'account.identity.link',
    group: 'ACCOUNT_IDENTITY',
    requirement_id: 'BP-BLUEPRINT-0487-001',
    acceptance_id: 'BP-BLUEPRINT-0487-AC-001',
    authority: 'OWNER-IDENTITY-001',
    method: null,
    path: null,
    prototype: false,
  },
  {
    catalogue_operation_id: 'release.activation.apply',
    group: 'RELEASE_CONTROL',
    requirement_id: 'BP-BLUEPRINT-0487-001',
    acceptance_id: 'BP-BLUEPRINT-0487-AC-001',
    authority: 'LB-10',
    method: null,
    path: null,
    prototype: false,
  },
  {
    catalogue_operation_id: 'release.operations.list',
    group: 'RELEASE_CONTROL',
    requirement_id: 'BP-BLUEPRINT-0488-001',
    acceptance_id: 'BP-BLUEPRINT-0488-AC-001',
    authority: 'LB-10',
    method: 'GET',
    path: '/platform/release/operations',
    prototype: false,
  },
];

/** A release profile as the admission decision sees it. */
export interface ReleaseProfileSnapshot {
  profile_id: string;
  /** Exact catalogue_operation_ids the profile enables. Labels are ignored. */
  enabled_operation_ids: readonly string[];
  /** Group authorities granted to this profile (one per group, never implied). */
  granted_groups: readonly ReleaseAuthorityGroup[];
  /** Plan / family labels carried by a profile; they never admit anything. */
  labels?: readonly string[];
  signed_decision: boolean;
}

/**
 * ADR-007 is PROPOSED. While false the signed-decision requirement is not
 * enforced as a separate reason, but no profile is active either (below).
 */
export const ADR_007_ACCEPTED = false;

/**
 * FIRST_SCHOOL_PORTAL_V1 lists every feature-93 row in list C (disabled) and
 * no signed profile exists, so the active profile admits nothing.
 */
export const ACTIVE_RELEASE_PROFILE: ReleaseProfileSnapshot = Object.freeze({
  profile_id: 'NONE',
  enabled_operation_ids: Object.freeze([]) as readonly string[],
  granted_groups: Object.freeze([]) as readonly ReleaseAuthorityGroup[],
  signed_decision: false,
});

export type AdmissionRefusal =
  | 'NOT_CATALOGUED'
  | 'NOT_ENABLED'
  | 'GROUP_AUTHORITY_ABSENT'
  | 'SIGNED_DECISION_ABSENT';

export function findBinding(
  operationId: string,
): ReleaseOperationBinding | undefined {
  return RELEASE_OPERATION_CATALOGUE.find(
    (b) => b.catalogue_operation_id === operationId,
  );
}

/** FR-002: exact-operation admission; returns every refusal reason. */
export function admitOperation(
  operationId: string,
  profile: ReleaseProfileSnapshot,
): { admitted: boolean; refusals: AdmissionRefusal[] } {
  const binding = findBinding(operationId);
  if (!binding) return { admitted: false, refusals: ['NOT_CATALOGUED'] };
  const refusals: AdmissionRefusal[] = [];
  if (!profile.enabled_operation_ids.includes(binding.catalogue_operation_id))
    refusals.push('NOT_ENABLED');
  if (!profile.granted_groups.includes(binding.group))
    refusals.push('GROUP_AUTHORITY_ABSENT');
  if (ADR_007_ACCEPTED && !profile.signed_decision)
    refusals.push('SIGNED_DECISION_ABSENT');
  if (binding.prototype) refusals.push('NOT_ENABLED');
  return { admitted: refusals.length === 0, refusals: [...new Set(refusals)] };
}
