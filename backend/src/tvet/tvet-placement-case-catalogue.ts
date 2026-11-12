import { ErrorCode } from '../common/errors/error-codes';

/**
 * feature-92 FR-015 / FR-017 (`BP-BLUEPRINT-0623-001`, `BP-BLUEPRINT-0624-001`):
 * the closed catalogue of placement cases that need an explicit state and
 * recovery. Each case states the authoritative result or denial, the
 * observable signal (ids and state only: no names, photos or free text), the
 * containment and the operator/user recovery routes.
 *
 * The shape deliberately has no field for an interval, a deadline or a
 * threshold: the attestation grace period, the unsafe-site case bound and the
 * offline bounds are undecided (spec open question 4), so no case can carry
 * one, and no elapsed interval or external claim can be expressed here as a
 * way to finish a placement. No recovery route is a completion.
 */
export type PlacementCaseKind =
  | 'employer_outage'
  | 'changed_supervisor'
  | 'unsafe_placement'
  | 'disputed_entry'
  | 'duplicate_sync'
  | 'device_loss'
  | 'early_termination';

export type PlacementRecoveryRoute =
  | 'emergency'
  | 'transfer'
  | 'review'
  | 'explicit_incomplete'
  | 'truthful_loss';

export interface PlacementCaseDefinition {
  kind: PlacementCaseKind;
  /** The authoritative result or denial of the case. */
  authoritative: string;
  /**
   * The registered code of the typed denial, or null when the case is a state
   * rather than a refusal, or when its code is not registered yet.
   */
  denialCode: ErrorCode | null;
  /** The observable signal: metric, audit event and state names only. */
  signal: string;
  /** What is stopped or held so the case cannot spread. */
  containment: string;
  /** The human recovery routes; automation never picks one. */
  recoveryRoutes: readonly PlacementRecoveryRoute[];
}

/**
 * Keyed by kind so the compiler refuses a missing or an extra case: adding a
 * kind to PlacementCaseKind without a definition does not build.
 */
const CASES: Readonly<Record<PlacementCaseKind, PlacementCaseDefinition>> = {
  employer_outage: {
    kind: 'employer_outage',
    authoritative:
      'Entries and claims stay pending and unverified: the claim state stays claimed and the supervisor attestation stays pending. Nothing is refused and nothing is approved; learner authoring continues and waiting changes no state.',
    // A state, not a refusal: an outage sends no request that could be denied.
    denialCode: null,
    signal:
      'claim-state read: claim_state=claimed, supervisor_attestation_pending=true; attestation backlog ticket (its grace period is undecided, so no bound is set here)',
    containment:
      'No attestation, approval or outcome is derived from waiting; the placement outcome stays a decision of the configured authority under the approved rule.',
    recoveryRoutes: ['review', 'explicit_incomplete'],
  },
  changed_supervisor: {
    kind: 'changed_supervisor',
    authoritative:
      'The replaced supervisor loses the sign action: an attestation or dispute under the ended assignment is refused and nothing is written. Attestations already recorded stay attributable to the authority that signed them.',
    denialCode: ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT,
    signal:
      'attestation_rejected_total{reason}; audit row placement_supervisor_assignment (CREATE, replaces_id); denial log carrying the operation and code only',
    containment:
      'New attestations under the old authority are stopped at the current-assignment check; prior versions are never rewritten.',
    recoveryRoutes: ['review', 'transfer'],
  },
  unsafe_placement: {
    kind: 'unsafe_placement',
    authoritative:
      'The placement is suspended by the configured authority and every new learner or supervisor attestation is refused, naming the human recovery route. Automation never decides emergency or transfer.',
    denialCode: ErrorCode.PLACEMENT_SITE_SUSPENDED,
    signal:
      'placement_transition_total{transition,outcome}; attestation_rejected_total{reason}; audit event placement.recovery_opened; page alert for an unsafe-site recovery case without a human owner',
    containment:
      'Dependent effects stop immediately: no attestation is accepted while the placement is suspended or terminated; emergency contacts and escalation come from the approved plan.',
    recoveryRoutes: ['emergency', 'transfer', 'review', 'explicit_incomplete'],
  },
  disputed_entry: {
    kind: 'disputed_entry',
    authoritative:
      'The disputed entry version is held: it cannot be attested and it blocks the placement outcome until a human resolution is recorded. An upheld dispute keeps the version unattestable until it is corrected.',
    denialCode: ErrorCode.PLACEMENT_ENTRY_DISPUTED,
    signal:
      'attestation_rejected_total{reason}; audit rows placement_log_dispute and placement_log_dispute_resolution; claim-state read: claim_state=disputed, open_dispute_id; outcome gap reason disputed_entry',
    containment:
      'The hold is lifted only by a capability-gated resolution from a party who did not raise the dispute; waiting never resolves it.',
    recoveryRoutes: ['review'],
  },
  duplicate_sync: {
    kind: 'duplicate_sync',
    authoritative:
      'A duplicate or out-of-order submission of one entry identity returns the same stored version or an explicit conflict; it never creates a second entry or a second piece of work evidence.',
    // Answered by the sync operation itself (POST .../log-sync), never opened
    // as a case by hand. A divergent copy of one entry identity is refused
    // with PLACEMENT.SYNC.DIVERGENT; an out-of-order device sequence with
    // PLACEMENT.SYNC.OUT_OF_ORDER.
    denialCode: ErrorCode.PLACEMENT_SYNC_DIVERGENT,
    signal:
      'log_entry_conflict_total; one row per entry identity and version (unique entry version and placement intent identity)',
    containment:
      'Stable entry identity with device and sequence provenance; the stored version is authoritative and a conflicting copy is flagged, never merged silently.',
    recoveryRoutes: ['review'],
  },
  device_loss: {
    kind: 'device_loss',
    authoritative:
      'Entries that never reached the server are stated as lost; evidence the server already holds is preserved. Nothing is shown as saved that is not.',
    // A recorded state, not a refusal: POST /tvet/attachments/:id/cases with
    // kind device_loss stores the declared unsynced count as a claim and the
    // count of entries the server already holds; truthful_loss closes it.
    denialCode: null,
    signal:
      'offline sync lag; audit event placement.recovery_opened; recorded loss state on the recovery case',
    containment:
      'Only server-acknowledged commits count as evidence; unsynced entries are an explicit recovery-point risk and are never reconstructed from a claim.',
    recoveryRoutes: ['truthful_loss', 'review'],
  },
  early_termination: {
    kind: 'early_termination',
    authoritative:
      'An early exit is recorded by the configured authority as an explicit incomplete or terminated outcome with a reason. A completion decision for it is refused because the approved rule is not met; reaching an end date decides nothing.',
    denialCode: ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
    signal:
      'placement_transition_total{transition,outcome}; audit row industry_attachment (UPDATE, decision); page alert for a completion without a published outcome',
    containment:
      'The outcome is one idempotent, versioned decision; only the approved rule met by recorded outcomes can finish a placement, and a recorded outcome is never overwritten.',
    recoveryRoutes: ['explicit_incomplete', 'review'],
  },
};

for (const definition of Object.values(CASES)) {
  Object.freeze(definition.recoveryRoutes);
  Object.freeze(definition);
}

export const PLACEMENT_CASES: readonly PlacementCaseDefinition[] =
  Object.freeze(Object.values(CASES));

/** The definition of one case. Throws on an unknown kind: there is no default case. */
export function placementCaseFor(
  kind: PlacementCaseKind,
): PlacementCaseDefinition {
  if (!Object.prototype.hasOwnProperty.call(CASES, kind)) {
    throw new Error('Unknown placement case kind');
  }
  return CASES[kind];
}
