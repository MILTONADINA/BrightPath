/**
 * BPB-WORKFLOW-CONTRACT D2 - pure admission policy for feature 94 (non-activating).
 *
 * Admission of a workflow declaration as an atomic outcome (FR-001/002) and the
 * release-authority admission condition (FR-003). No I/O, no Nest, no clock. It
 * grants no authority; role labels, rank and wildcards never create it. The
 * feature service `WorkflowAdmissionService` is the caller that applies it inside
 * a real, tenant- and school-scoped write.
 */
import type { WorkflowApprovedAtomicRow } from '../common/workflow-contract/workflow-contract.approved-rows';
import type { WorkflowTransitionEntry } from '../common/workflow-contract/workflow-contract.types';

// --------------------------------------------------------------- admission

export const WORKFLOW_ELEMENT_KINDS = [
  'actor',
  'threshold',
  'provider',
  'sanction',
  'schedule',
] as const;
export type WorkflowElementKind = (typeof WORKFLOW_ELEMENT_KINDS)[number];

/** What a happy-path diagram, example or candidate row names. */
export interface WorkflowOutcomeDeclaration {
  readonly declaration_id: string;
  /** The approved atomic row this declaration claims to be bound to, if any. */
  readonly owning_requirement_id: string | null;
  readonly actors: readonly string[];
  readonly thresholds: readonly string[];
  readonly providers: readonly string[];
  readonly sanctions: readonly string[];
  readonly schedules: readonly string[];
}

export interface WorkflowUnapprovedElement {
  readonly kind: WorkflowElementKind;
  readonly name: string;
}

export interface WorkflowOutcomeAdmission {
  readonly declaration_id: string;
  readonly verdict: 'admitted_spec_only' | 'refused';
  readonly unapproved_elements: readonly WorkflowUnapprovedElement[];
  /** True when no approved atomic row owns the declaration. */
  readonly missing_owning_row: boolean;
  readonly owning_requirement_id: string | null;
  /** No profile enables an outcome here; admission is specification only. */
  readonly enabled_in_profiles: readonly string[];
  /** FR-003: the signed profile decision is absent and is never simulated. */
  readonly signed_decision: 'absent';
}

const ELEMENT_FIELDS: readonly [
  WorkflowElementKind,
  keyof WorkflowOutcomeDeclaration & keyof WorkflowApprovedAtomicRow,
][] = [
  ['actor', 'actors'],
  ['threshold', 'thresholds'],
  ['provider', 'providers'],
  ['sanction', 'sanctions'],
  ['schedule', 'schedules'],
];

/**
 * A declaration is admitted only through an approved atomic row that names
 * every actor, threshold, provider, sanction and schedule it uses. Partial
 * approval does not admit it; each unapproved element is named.
 */
export function evaluateWorkflowOutcomeAdmission(
  declaration: WorkflowOutcomeDeclaration,
  approvedRows: readonly WorkflowApprovedAtomicRow[],
): WorkflowOutcomeAdmission {
  const row =
    declaration.owning_requirement_id === null
      ? undefined
      : approvedRows.find(
          (candidate) =>
            candidate.requirement_id === declaration.owning_requirement_id &&
            candidate.record_kind === 'ATOMIC_REQUIREMENT' &&
            candidate.disposition === 'APPROVED_REQUIREMENT',
        );
  const unapproved: WorkflowUnapprovedElement[] = [];
  for (const [kind, field] of ELEMENT_FIELDS) {
    const approved: readonly string[] = row ? row[field] : [];
    for (const name of declaration[field]) {
      if (!approved.includes(name)) unapproved.push({ kind, name });
    }
  }
  const refused = row === undefined || unapproved.length > 0;
  return {
    declaration_id: declaration.declaration_id,
    verdict: refused ? 'refused' : 'admitted_spec_only',
    unapproved_elements: unapproved,
    missing_owning_row: row === undefined,
    owning_requirement_id: row ? row.requirement_id : null,
    enabled_in_profiles: [],
    signed_decision: 'absent',
  };
}

/** The declaration a contract entry makes; it must be admitted by its row. */
export function workflowDeclarationForEntry(
  entry: WorkflowTransitionEntry,
): WorkflowOutcomeDeclaration {
  return {
    declaration_id: entry.transition_id,
    owning_requirement_id: entry.owning_requirement_id,
    actors: [entry.capability],
    thresholds: [],
    providers: [],
    sanctions: [],
    schedules: [],
  };
}

// ------------------------------------------------------------ reachability

export type WorkflowReachabilityReason =
  | 'declaration_refused'
  | 'release_authority_unavailable'
  | 'no_profile_enables_outcome';

/**
 * FR-003: release authority is an ADDITIONAL admission condition. There is no
 * input that can say "a signed decision exists": the decision is absent, and a
 * flag, plan string or role label cannot stand in for it. Nothing is reachable
 * from a declaration alone.
 */
export function decideWorkflowOutcomeReachability(input: {
  readonly admission: WorkflowOutcomeAdmission;
  readonly releaseRestrictedRuntime: boolean;
}): { reachable: false; reason: WorkflowReachabilityReason } {
  if (input.admission.verdict === 'refused') {
    return { reachable: false, reason: 'declaration_refused' };
  }
  if (input.releaseRestrictedRuntime) {
    return { reachable: false, reason: 'release_authority_unavailable' };
  }
  return { reachable: false, reason: 'no_profile_enables_outcome' };
}
