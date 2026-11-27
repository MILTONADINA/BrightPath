/**
 * Feature 93 guard inventory (FR-005, FR-006, US-93.3).
 *
 * Derived from the lifecycle transition contract: every controlling guard of
 * every transition, the source location a mutation drill weakens, and the
 * acceptance anchor(s) that must fail when that guard alone is removed. The
 * drill records themselves live in docs/audit/guard-mutations/ and are only
 * valid with an executed revert -> fail -> restore -> pass run; this file
 * never claims a drill result.
 */

export type GuardKind =
  | 'actor'
  | 'scope'
  | 'state_edge'
  | 'authority_freshness'
  | 'key_fingerprint'
  | 'base_version'
  | 'entitlement'
  | 'gate_recheck';

export interface GuardInventoryEntry {
  guard_id: string;
  transition: string;
  kind: GuardKind;
  /** File and symbol the drill mutates. */
  location: string;
  /** Spec file and test-name anchors that must fail when the guard is gone. */
  anchors: string[];
}

const P =
  'backend/src/common/graph-workflow-account-release-recovery-policy-helper.spec.ts';
const ADMIT =
  'backend/src/subscriptions/release/release-operation-admission.us-93-1.spec.ts';
const PROTO =
  'backend/src/subscriptions/release/release-operation-guard.us-93-2.spec.ts';
const L = 'backend/src/subscriptions/lifecycle/';
const RENEW = `${L}saas-renewal.us-93-4.spec.ts`;
const COLLECT = `${L}saas-collection.fr-012.spec.ts`;
const CANCEL = `${L}saas-cancellation.us-93-6.spec.ts`;
const REACT = `${L}saas-reactivation.us-93-7.spec.ts`;

export const SAAS_LIFECYCLE_TRANSITIONS = [
  'operation_admission',
  'renewal_requested',
  'collection_reconciled',
  'past_due_entered',
  'past_due_cleared',
  'cancelled',
  'reactivated',
] as const;

export const SAAS_LIFECYCLE_GUARD_INVENTORY: readonly GuardInventoryEntry[] = [
  {
    guard_id: 'G93-ADMIT-EXACT',
    transition: 'operation_admission',
    kind: 'gate_recheck',
    location:
      'subscriptions/release/release-operation-catalogue.ts#admitOperation:NOT_ENABLED',
    anchors: [
      `${ADMIT} :: US-93.1 SaaS label leaves account-link and release-activation denied`,
      `${ADMIT} :: FR-002 family labels and wildcards never match an operation`,
    ],
  },
  {
    guard_id: 'G93-ADMIT-GROUP',
    transition: 'operation_admission',
    kind: 'authority_freshness',
    location:
      'subscriptions/release/release-operation-catalogue.ts#admitOperation:GROUP_AUTHORITY_ABSENT',
    anchors: [
      `${ADMIT} :: US-93.1 enabling an id without its group authority stays denied`,
    ],
  },
  {
    guard_id: 'G93-PROTOTYPE',
    transition: 'operation_admission',
    kind: 'gate_recheck',
    location: 'subscriptions/release/release-operation.guard.ts#canActivate',
    anchors: [
      `${PROTO} :: US-93.2 prototype handler is denied with RELEASE.OPERATION.DISABLED`,
    ],
  },
  {
    guard_id: 'G93-RENEW-ACTOR',
    transition: 'renewal_requested',
    kind: 'actor',
    location:
      'subscriptions/lifecycle/saas-renewal-platform.controller.ts#@Roles(PLATFORM_ADMIN)',
    anchors: [
      `${RENEW} :: US-93.4 renewal route requires the platform operator role`,
    ],
  },
  {
    guard_id: 'G93-RENEW-UNIQUE',
    transition: 'renewal_requested',
    kind: 'key_fingerprint',
    location:
      'subscriptions/lifecycle/saas-renewal-replay.helper.ts#replayRenewal',
    anchors: [
      `${RENEW} :: US-93.4 duplicate scheduler converges on one term and one intent`,
      `${RENEW} :: FR-007 same intent with a different body is the reuse conflict`,
    ],
  },
  {
    guard_id: 'G93-RENEW-CONTIGUOUS',
    transition: 'renewal_requested',
    kind: 'state_edge',
    location:
      'common/graph-workflow-account-release-recovery-policy-helper.ts#evaluateRenewalRequest',
    anchors: [`${P} :: FR-007 refuses a non-contiguous term`],
  },
  {
    guard_id: 'G93-RENEW-VERSION',
    transition: 'renewal_requested',
    kind: 'base_version',
    location:
      'subscriptions/lifecycle/saas-lifecycle-store.helper.ts#advanceSubscription',
    anchors: [
      `${RENEW} :: FR-007 a stale base version loses with STALE_VERSION`,
      `${CANCEL} :: US-93.6 cancel and renew race: the loser gets STALE_VERSION`,
    ],
  },
  {
    guard_id: 'G93-RECON-EFFECT',
    transition: 'collection_reconciled',
    kind: 'scope',
    location:
      'subscriptions/lifecycle/saas-collection.service.ts#reconcile:effect_id',
    anchors: [`${COLLECT} :: FR-012 wrong effect callback is rejected`],
  },
  {
    guard_id: 'G93-RECON-EVIDENCE',
    transition: 'collection_reconciled',
    kind: 'state_edge',
    location:
      'common/graph-workflow-account-release-recovery-policy-helper.ts#termActivatesOnReconcile',
    anchors: [`${P} :: FR-008 provider acceptance alone never renews`],
  },
  {
    guard_id: 'G93-PASTDUE-POLICY',
    transition: 'past_due_entered',
    kind: 'authority_freshness',
    location:
      'common/graph-workflow-account-release-recovery-policy-helper.ts#evaluatePastDueEntry:POLICY_ABSENT',
    anchors: [`${P} :: FR-009 no policy version means no past-due`],
  },
  {
    guard_id: 'G93-PASTDUE-AMBIGUOUS',
    transition: 'past_due_entered',
    kind: 'state_edge',
    location:
      'common/graph-workflow-account-release-recovery-policy-helper.ts#evaluatePastDueEntry:PAYMENT_INDETERMINATE',
    anchors: [
      `${P} :: US-93.5 ambiguous payment during outage with skew enters nothing`,
    ],
  },
  {
    guard_id: 'G93-PASTDUE-SKEW',
    transition: 'past_due_entered',
    kind: 'gate_recheck',
    location:
      'common/graph-workflow-account-release-recovery-policy-helper.ts#evaluatePastDueEntry:WITHIN_GRACE',
    anchors: [`${P} :: FR-009 skew tolerance holds the boundary`],
  },
  {
    guard_id: 'G93-PASTDUE-EXIT-EVIDENCE',
    transition: 'past_due_cleared',
    kind: 'state_edge',
    location:
      'common/graph-workflow-account-release-recovery-policy-helper.ts#evaluatePastDueExit',
    anchors: [
      `${P} :: FR-009 exit never fabricates settlement`,
      `${P} :: FR-009 exit without settlement evidence is refused`,
    ],
  },
  {
    guard_id: 'G93-CANCEL-TENANT',
    transition: 'cancelled',
    kind: 'scope',
    location:
      'subscriptions/lifecycle/saas-lifecycle-store.helper.ts#loadSubscriptionForTenant',
    anchors: [`${CANCEL} :: US-93.6 cancellation reads only the caller tenant`],
  },
  {
    guard_id: 'G93-CANCEL-INTENT',
    transition: 'cancelled',
    kind: 'key_fingerprint',
    location:
      'subscriptions/lifecycle/saas-cancellation.service.ts#cancel:byIntent',
    anchors: [
      `${CANCEL} :: US-93.6 lost response replay returns the one record`,
    ],
  },
  {
    guard_id: 'G93-CANCEL-EFFECTIVE',
    transition: 'cancelled',
    kind: 'state_edge',
    location:
      'common/graph-workflow-account-release-recovery-policy-helper.ts#validateCancellationEffectiveAt',
    anchors: [`${P} :: FR-011 effective time in the past is refused`],
  },
  {
    guard_id: 'G93-REACT-BLOCKERS',
    transition: 'reactivated',
    kind: 'entitlement',
    location:
      'common/graph-workflow-account-release-recovery-policy-helper.ts#evaluateReactivationEligibility',
    anchors: [
      `${P} :: FR-013 itemized blockers`,
      `${REACT} :: US-93.7 stale profile and indeterminate effect refuse with no state change`,
    ],
  },
  {
    guard_id: 'G93-REACT-INTENT',
    transition: 'reactivated',
    kind: 'key_fingerprint',
    location:
      'subscriptions/lifecycle/saas-reactivation.service.ts#reactivate:replay',
    anchors: [
      `${REACT} :: FR-014 reactivation replay by intent_id appends nothing`,
    ],
  },
];

/** FR-006 replay matrix: every transition replays every case. */
export const REPLAY_CASES = [
  'invalid_edge',
  'wrong_actor_tenant_school_resource',
  'stale_or_revoked_authority_or_profile',
  'same_key_same_payload',
  'same_key_different_payload',
  'concurrency',
  'reordered_dependency',
  'crash_before_commit',
  'crash_after_commit_before_response',
  'external_timeout_late_result',
  'partial_batch',
  'correction_appeal',
  'recovery',
] as const;

export interface MutationRecord {
  guard_id: string;
  mutation: string;
  failing_tests: string[];
  restoring_change: string | null;
  drill_status: 'NOT_RUN' | 'KILLED' | 'SURVIVED';
}

/** guard_mutation_survivors_total: must be 0. NOT_RUN is reported separately. */
export function guardMutationSummary(records: readonly MutationRecord[]) {
  const byGuard = new Map(records.map((r) => [r.guard_id, r]));
  const missing = SAAS_LIFECYCLE_GUARD_INVENTORY.filter(
    (g) => !byGuard.has(g.guard_id),
  ).map((g) => g.guard_id);
  return {
    guard_mutation_survivors_total: records.filter(
      (r) => r.drill_status === 'SURVIVED',
    ).length,
    not_run: records
      .filter((r) => r.drill_status === 'NOT_RUN')
      .map((r) => r.guard_id),
    missing_records: missing,
    // A KILLED record must name its failing tests and the restoring change.
    incomplete_kills: records
      .filter(
        (r) =>
          r.drill_status === 'KILLED' &&
          (!r.failing_tests.length || !r.restoring_change),
      )
      .map((r) => r.guard_id),
  };
}
