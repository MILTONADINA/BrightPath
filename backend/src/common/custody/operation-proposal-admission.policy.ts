/**
 * Feature 26 US-26.7 / BP-BLUEPRINT-0169-R01-AC-001 (BP-LEGAL-001).
 *
 * An activity, clinic, library or boarding operation proposal is admitted
 * only when it names its actors, its privacy partition, its adverse
 * transitions, its offline envelope and its manual recovery. A proposal
 * lacking any of them is rejected. Sibling file, money and provider effects
 * the operation would trigger are NOT admitted by this proposal: each needs
 * its own separately accepted dependency, and a missing or unaccepted one
 * rejects the proposal.
 *
 * Deny by default: the privacy partition must resolve to an effective
 * jurisdiction-matrix entry (FR-019) and the operation's evidence must pass
 * the evidence gate (FR-020); an undeclared requirement set fails closed.
 */
import {
  JurisdictionMatrixEntry,
  resolveMatrixEntry,
} from './jurisdiction-matrix.policy';
import {
  EvidenceRecord,
  EvidenceRequirement,
  evaluateEvidenceGate,
} from './evidence-gate.policy';
import { isReadonlyArray } from '../readonly-array.helper';

export type OperationDomain = 'ACTIVITY' | 'CLINIC' | 'LIBRARY' | 'BOARDING';

export const OPERATION_DOMAINS: readonly OperationDomain[] = Object.freeze([
  'ACTIVITY',
  'CLINIC',
  'LIBRARY',
  'BOARDING',
]);

export interface ProposalActor {
  /** Actor role label (descriptive only; never authority by itself). */
  role: string;
  /** Capability the actor exercises in this operation. */
  capability: string;
}

export interface PrivacyPartition {
  jurisdiction: string;
  dataClass: string;
  /** Who may see the operation's records; at least one audience. */
  audience: readonly string[];
}

export interface OfflineEnvelope {
  mode: 'ONLINE_ONLY' | 'OFFLINE_CAPTURE';
  /** For OFFLINE_CAPTURE: allowlisted operation records kept on device. */
  allowlistedRecords: readonly string[];
  /** For OFFLINE_CAPTURE: what happens to unsynced input on conflict/loss. */
  conflictState: string | null;
}

export interface ManualRecovery {
  procedureId: string;
  owner: string;
}

export type SiblingEffectKind = 'FILE' | 'MONEY' | 'PROVIDER';

export interface SiblingEffect {
  kind: SiblingEffectKind;
  dependencyId: string;
}

export interface OperationProposal {
  operationId: string;
  /** Untrusted input: admitted only when it is one of OPERATION_DOMAINS. */
  domain: string;
  actors: readonly ProposalActor[];
  privacyPartition: PrivacyPartition | null;
  adverseTransitions: readonly string[];
  offlineEnvelope: OfflineEnvelope | null;
  manualRecovery: ManualRecovery | null;
  siblingEffects: readonly SiblingEffect[];
}

export interface AcceptedDependency {
  dependencyId: string;
  kind: SiblingEffectKind;
  accepted: boolean;
}

export interface ProposalAdmissionContext {
  matrixEntries: readonly JurisdictionMatrixEntry[];
  acceptedDependencies: readonly AcceptedDependency[];
  evidenceRequirements: readonly EvidenceRequirement[];
  evidenceRecords: readonly EvidenceRecord[];
  at: Date;
}

export type ProposalDefect =
  | 'UNKNOWN_DOMAIN'
  | 'ACTORS_MISSING'
  | 'PRIVACY_PARTITION_MISSING'
  | 'PRIVACY_PARTITION_NO_MATRIX_ENTRY'
  | 'ADVERSE_TRANSITIONS_MISSING'
  | 'OFFLINE_ENVELOPE_MISSING'
  | 'MANUAL_RECOVERY_MISSING'
  | 'SIBLING_EFFECT_DEPENDENCY_MISSING'
  | 'EVIDENCE_DEFECT';

export interface ProposalAdmissionDecision {
  operationId: string;
  admitted: boolean;
  defects: { defect: ProposalDefect; detail?: string }[];
  /** Sibling effects are never admitted by the proposal itself. */
  siblingEffectsAdmittedByProposal: false;
}

const blank = (v: unknown): boolean => typeof v !== 'string' || v.trim() === '';

function actorsComplete(actors: readonly ProposalActor[]): boolean {
  return (
    isReadonlyArray(actors) &&
    actors.length > 0 &&
    actors.every((a) => !blank(a?.role) && !blank(a?.capability))
  );
}

function envelopeComplete(e: OfflineEnvelope | null): boolean {
  if (!e) return false;
  if (e.mode === 'ONLINE_ONLY') return true;
  if (e.mode !== 'OFFLINE_CAPTURE') return false;
  return (
    Array.isArray(e.allowlistedRecords) &&
    e.allowlistedRecords.length > 0 &&
    !blank(e.conflictState)
  );
}

export function decideOperationProposal(
  proposal: OperationProposal,
  ctx: ProposalAdmissionContext,
): ProposalAdmissionDecision {
  const defects: ProposalAdmissionDecision['defects'] = [];
  if (!OPERATION_DOMAINS.includes(proposal.domain as OperationDomain)) {
    defects.push({ defect: 'UNKNOWN_DOMAIN' });
  }
  if (!actorsComplete(proposal.actors))
    defects.push({ defect: 'ACTORS_MISSING' });

  const p = proposal.privacyPartition;
  if (
    !p ||
    blank(p.jurisdiction) ||
    blank(p.dataClass) ||
    !Array.isArray(p.audience) ||
    p.audience.length === 0
  ) {
    defects.push({ defect: 'PRIVACY_PARTITION_MISSING' });
  } else if (
    !resolveMatrixEntry(ctx.matrixEntries, p.jurisdiction, p.dataClass, ctx.at)
  ) {
    defects.push({ defect: 'PRIVACY_PARTITION_NO_MATRIX_ENTRY' });
  }

  if (
    !Array.isArray(proposal.adverseTransitions) ||
    proposal.adverseTransitions.length === 0 ||
    proposal.adverseTransitions.some(blank)
  ) {
    defects.push({ defect: 'ADVERSE_TRANSITIONS_MISSING' });
  }
  if (!envelopeComplete(proposal.offlineEnvelope)) {
    defects.push({ defect: 'OFFLINE_ENVELOPE_MISSING' });
  }
  const r = proposal.manualRecovery;
  if (!r || blank(r.procedureId) || blank(r.owner)) {
    defects.push({ defect: 'MANUAL_RECOVERY_MISSING' });
  }

  for (const effect of proposal.siblingEffects ?? []) {
    const dep = ctx.acceptedDependencies.find(
      (d) => d.dependencyId === effect.dependencyId && d.kind === effect.kind,
    );
    if (!dep || dep.accepted !== true) {
      defects.push({
        defect: 'SIBLING_EFFECT_DEPENDENCY_MISSING',
        detail: effect.kind,
      });
    }
  }

  const gate = evaluateEvidenceGate(
    proposal.operationId,
    ctx.evidenceRequirements,
    ctx.evidenceRecords,
    ctx.at,
  );
  if (!gate.newEffectsAllowed) defects.push({ defect: 'EVIDENCE_DEFECT' });

  return {
    operationId: proposal.operationId,
    admitted: defects.length === 0,
    defects,
    siblingEffectsAdmittedByProposal: false,
  };
}
