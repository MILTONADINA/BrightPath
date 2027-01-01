/**
 * b0101 operator actions (feature 36 FR-008a/b, J032 trial start, J034 suspend
 * and lift) and the reads their screens make. Each has its own PENDING
 * REGISTRATION requirement id, is deny-only and is on no release list.
 * no accepted review on file; ledger BM-402.
 */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

const SHARED = {
  operation_class: 'BUSINESS_HTTP',
  artifact_member: 'backend',
  client_versions: [],
  scope_kind: 'PUBLICATION',
  authentication_class: 'CONTROL_PLANE',
  dependencies: [],
  data_class: 'CONTROL_PLANE',
  effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
  deny_only: true,
} as const;

const TENANT = 'POST /api/v1/platform/tenants/:tenantId';
const SUSPENSIONS = `${TENANT}/subscriptions/:subscriptionId/suspensions`;

/** [operation, requirement stem, binding, purpose, roster duty or null] */
const ACTS = [
  ['saas.trial.start', 'START-TRIAL', `${TENANT}/trials`, 'start a trial from approved terms', 'saas.trial.start'],
  ['saas.suspend.apply', 'SUSPEND-TERMS', SUSPENSIONS, 'suspend mapped subscription entitlements', 'saas.suspend'],
  ['saas.suspend.lift', 'LIFT-TERMS', `${SUSPENSIONS}/:suspensionId/lift`, 'lift a recorded suspension', 'saas.suspend'],
] as const;

const GET = 'GET /api/v1/platform';
const READS = [
  ['platform.tenant.choices.read', 'LIST-TENANTS', `${GET}/tenant-choices`, 'list tenants for an operator picker', null],
  ['platform.tenant.subscription.read', 'READ-SUBSCRIPTION', `${GET}/tenants/:tenantId/subscription`, 'read one tenant subscription for an operator picker', null],
  ['saas.suspend.list', 'LIST-SUSPENSIONS', `${GET}/tenants/:tenantId/subscriptions/:subscriptionId/suspensions`, 'list the suspensions in force', 'saas.suspend'],
  ['saas.trial.offer_list', 'LIST-TRIAL-OFFERS', `${GET}/tenants/:tenantId/trial-offers`, 'list the approved trial offers of a tenant', 'saas.trial.start'],
] as const;

export function operatorActionEntries(denialSignal: string): CatalogueEntry[] {
  const identity = (operation: string, stem: string, duty: string | null) => ({
    catalogue_operation_id: operation,
    requirement_id: `BP-OPERATOR-${stem}-001`,
    acceptance_ids: [`BP-OPERATOR-${stem}-AC-001`],
    duty_separation: duty
      ? `live ${duty} operator roster entry; no support session`
      : 'live platform operator grant; no support session',
    signals: [denialSignal],
    semantic_digest: `sem.v1:${operation}`,
  });
  const acts: CatalogueEntry[] = ACTS.map(
    ([operation, stem, binding, purpose, duty]) => ({
      ...SHARED,
      ...identity(operation, stem, duty),
      binding,
      purpose,
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      gates: [
        'bff-intake',
        'platform-operator-grant',
        'operator-roster',
        'platform-step-up',
        'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: 'atomic-lifecycle-effect-and-audit',
      recovery_path: 'retry unchanged with the same intent after checking state',
      resource_scope: 'one target tenant and its verified commercial records',
      projection: 'the recorded lifecycle result',
    }),
  );
  const reads: CatalogueEntry[] = READS.map(
    ([operation, stem, binding, purpose, duty]) => ({
      ...SHARED,
      ...identity(operation, stem, duty),
      binding,
      purpose,
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'supabase-session',
        'platform-operator-grant',
        ...(duty ? ['operator-roster'] : []),
        'manifest-admission',
      ],
      audit_policy: 'denial-audited-no-payload',
      recovery_path: 'repeat the read after session or roster refresh',
      resource_scope: 'control-plane records; no learner or school record',
      projection: 'one bounded list or record for the screen',
    }),
  );
  return [...acts, ...reads];
}
