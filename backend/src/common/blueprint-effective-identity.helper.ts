/**
 * BPA-SURFACE-CONTRACTS D3 - effective Blueprint identity (US-35.1).
 *
 * FR-001 a Blueprint is effective only when its exact bytes, its bound Git
 *        blob/commit and an authorized approving signer all match the recorded
 *        approval; otherwise the replacement is ineffective and the previously
 *        effective document stays effective.
 * FR-002 a mutable version string, header or date never supersedes prior
 *        authority and is never evidence of effectiveness.
 * FR-003 a reconciliation manifest with a stale span, a missing trace target or
 *        an unresolved objection is rejected, the objection is preserved and
 *        anchor admission is prevented; a receipt for the wrong effective
 *        profile or date does not authorize the document (treated as absent).
 * FR-004 a material conflict returns dependent work to the earliest affected
 *        phase; an engineer decision outside delegated competence never
 *        overrides owner, legal, privacy or safety authority.
 *
 * Pure: callers read the file bytes, `git rev-parse` output and the signed
 * approval record; this module only compares. No I/O, no clock.
 */
import {
  type GraphPhase,
  type SurfaceContractFinding,
  type SurfaceContractRefusalReason,
  finding,
  gitBlobId,
  isContentDigest,
  isGitObjectId,
  phaseIndex,
  reasonsOf,
  sha256Digest,
} from './graph-surface-contracts-policy-helper';

// ------------------------------------------------------------------ FR-001

/** Effective Blueprint binding (Key Entities): bytes + blob/commit + signer. */
export interface BlueprintApprovalRecord {
  readonly approvalRef: string;
  readonly bytesDigest: string; // sha256:<hex>
  readonly blobSha: string; // git blob id of the exact bytes
  readonly commitSha: string; // commit that introduced the blob
  readonly signerId: string;
  readonly effectiveFrom: Date;
}

export interface AuthorizedSigner {
  readonly signerId: string;
  readonly validFrom: Date;
  readonly validUntil?: Date;
}

export interface BlueprintCandidate {
  readonly bytes: Uint8Array | string;
  readonly blobSha: string; // as reported by git for the candidate path
  readonly commitSha: string;
  readonly signerId: string;
  /** Present only so the verdict can prove it is ignored (FR-002). */
  readonly claimedVersion?: string;
}

export interface BlueprintEffectivenessInput {
  readonly candidate: BlueprintCandidate;
  readonly approval: BlueprintApprovalRecord;
  readonly authorizedSigners: readonly AuthorizedSigner[];
  readonly previousEffective: BlueprintApprovalRecord | null;
  readonly now: Date;
}

export interface BlueprintEffectivenessVerdict {
  readonly candidateEffective: boolean;
  /** The binding in force after evaluation (candidate or the previous one). */
  readonly effective: BlueprintApprovalRecord | null;
  readonly supersessionRefused: boolean;
  readonly findings: readonly SurfaceContractFinding[];
  readonly reasons: readonly SurfaceContractRefusalReason[];
}

function signerAuthorizedAt(
  signerId: string,
  at: Date,
  signers: readonly AuthorizedSigner[],
): boolean {
  return signers.some(
    (s) =>
      s.signerId === signerId &&
      s.validFrom.getTime() <= at.getTime() &&
      (s.validUntil === undefined || at.getTime() < s.validUntil.getTime()),
  );
}

export function evaluateBlueprintEffectiveness(
  input: BlueprintEffectivenessInput,
): BlueprintEffectivenessVerdict {
  const { candidate, approval, authorizedSigners, previousEffective, now } =
    input;
  const out: SurfaceContractFinding[] = [];

  if (
    !isContentDigest(approval.bytesDigest) ||
    sha256Digest(candidate.bytes) !== approval.bytesDigest
  ) {
    out.push(finding('blueprint_bytes_mismatch', approval.approvalRef));
  }
  const actualBlob = gitBlobId(candidate.bytes);
  if (
    !isGitObjectId(approval.blobSha) ||
    candidate.blobSha !== approval.blobSha ||
    actualBlob !== approval.blobSha
  ) {
    out.push(finding('blueprint_blob_mismatch', approval.approvalRef));
  }
  if (
    !isGitObjectId(approval.commitSha) ||
    candidate.commitSha !== approval.commitSha
  ) {
    out.push(finding('blueprint_commit_mismatch', approval.approvalRef));
  }
  if (
    candidate.signerId !== approval.signerId ||
    !signerAuthorizedAt(
      approval.signerId,
      approval.effectiveFrom,
      authorizedSigners,
    )
  ) {
    out.push(finding('blueprint_signer_unauthorized', approval.approvalRef));
  }
  if (approval.effectiveFrom.getTime() > now.getTime()) {
    out.push(finding('blueprint_not_yet_effective', approval.approvalRef));
  }

  const candidateEffective = out.length === 0;
  return {
    candidateEffective,
    effective: candidateEffective ? approval : previousEffective,
    supersessionRefused: !candidateEffective,
    findings: out,
    reasons: reasonsOf(out),
  };
}

// ------------------------------------------------------------------ FR-002

export type AuthorityEvidenceKind =
  | 'bytes_digest'
  | 'git_blob'
  | 'git_commit'
  | 'signed_receipt'
  | 'version_string'
  | 'header'
  | 'date';

const MUTABLE_EVIDENCE: ReadonlySet<AuthorityEvidenceKind> = new Set([
  'version_string',
  'header',
  'date',
]);

/** FR-002: mutable evidence is refused; only immutable kinds may be cited. */
export function evaluateAuthorityEvidence(
  evidence: readonly { kind: AuthorityEvidenceKind; ref: string }[],
): { accepted: boolean; findings: readonly SurfaceContractFinding[] } {
  const out = evidence
    .filter((e) => MUTABLE_EVIDENCE.has(e.kind))
    .map((e) => finding('mutable_authority_evidence', `${e.kind}:${e.ref}`));
  const hasImmutable = evidence.some((e) => !MUTABLE_EVIDENCE.has(e.kind));
  return { accepted: out.length === 0 && hasImmutable, findings: out };
}

// ------------------------------------------------------------------ FR-003

export interface ManifestSpan {
  readonly id: string;
  readonly reviewedDigest: string;
  readonly currentDigest: string;
}
export interface ManifestTrace {
  readonly id: string;
  readonly target: string;
  readonly targetExists: boolean;
}
export interface ManifestObjection {
  readonly id: string;
  readonly text: string;
  readonly resolvedBy?: string;
}
export interface ManifestReceipt {
  readonly id: string;
  readonly profileId: string;
  readonly effectiveDate: string; // YYYY-MM-DD as recorded on the receipt
  readonly documentDigest: string;
}

export interface ReconciliationManifestInput {
  readonly spans: readonly ManifestSpan[];
  readonly traces: readonly ManifestTrace[];
  readonly objections: readonly ManifestObjection[];
  readonly receipts: readonly ManifestReceipt[];
  readonly expectedProfileId: string;
  readonly expectedEffectiveDate: string;
  readonly documentDigest: string;
}

export interface ReconciliationManifestVerdict {
  readonly admitAnchor: boolean;
  readonly authorizingReceipt: ManifestReceipt | null;
  /** Objections are carried forward verbatim; never dropped by a verdict. */
  readonly preservedObjections: readonly ManifestObjection[];
  readonly findings: readonly SurfaceContractFinding[];
}

export function evaluateReconciliationManifest(
  input: ReconciliationManifestInput,
): ReconciliationManifestVerdict {
  const out: SurfaceContractFinding[] = [];
  for (const s of input.spans) {
    if (
      !isContentDigest(s.reviewedDigest) ||
      s.reviewedDigest !== s.currentDigest
    ) {
      out.push(finding('manifest_span_stale', s.id));
    }
  }
  for (const t of input.traces) {
    if (!t.targetExists || t.target.trim() === '') {
      out.push(finding('manifest_trace_missing', t.id));
    }
  }
  for (const o of input.objections) {
    if (!o.resolvedBy) out.push(finding('manifest_objection_unresolved', o.id));
  }

  let authorizing: ManifestReceipt | null = null;
  for (const rc of input.receipts) {
    if (rc.profileId !== input.expectedProfileId) {
      out.push(finding('receipt_wrong_profile', rc.id));
    } else if (rc.effectiveDate !== input.expectedEffectiveDate) {
      out.push(finding('receipt_wrong_date', rc.id));
    } else if (rc.documentDigest !== input.documentDigest) {
      out.push(finding('receipt_wrong_document', rc.id));
    } else if (authorizing === null) {
      authorizing = rc;
    }
  }
  // A wrong-profile/date receipt is treated as no receipt (Edge Cases).
  if (authorizing === null) out.push(finding('receipt_missing', 'receipts'));

  return {
    admitAnchor: out.length === 0,
    authorizingReceipt: authorizing,
    preservedObjections: [...input.objections],
    findings: out,
  };
}

// ------------------------------------------------------------------ FR-004

export interface DependentWork {
  readonly id: string;
  readonly phase: GraphPhase;
}

export interface ConflictRoutingVerdict {
  readonly earliestAffectedPhase: GraphPhase | null;
  /** Work at or after the earliest affected phase, now returned to it. */
  readonly returned: readonly {
    id: string;
    from: GraphPhase;
    to: GraphPhase;
  }[];
  readonly unaffected: readonly string[];
}

/** FR-004: a material conflict reopens every dependent at its earliest phase. */
export function routeMaterialConflict(
  affectedPhases: readonly GraphPhase[],
  dependents: readonly DependentWork[],
): ConflictRoutingVerdict {
  if (affectedPhases.length === 0) {
    return {
      earliestAffectedPhase: null,
      returned: [],
      unaffected: dependents.map((d) => d.id),
    };
  }
  const earliest = [...affectedPhases].sort(
    (a, b) => phaseIndex(a) - phaseIndex(b),
  )[0];
  const returned: { id: string; from: GraphPhase; to: GraphPhase }[] = [];
  const unaffected: string[] = [];
  for (const d of dependents) {
    if (phaseIndex(d.phase) >= phaseIndex(earliest)) {
      returned.push({ id: d.id, from: d.phase, to: earliest });
    } else {
      unaffected.push(d.id);
    }
  }
  return { earliestAffectedPhase: earliest, returned, unaffected };
}

export type AuthorityDomain =
  'engineering' | 'owner' | 'legal' | 'privacy' | 'safety';

export interface AuthorityDecision {
  readonly deciderDomain: AuthorityDomain;
  /** Domains explicitly delegated to the decider by a recorded delegation. */
  readonly delegatedCompetence: readonly AuthorityDomain[];
  /** The domain whose existing decision this one would override. */
  readonly overridesDomain: AuthorityDomain;
}

/**
 * FR-004: an engineering decision may override only engineering authority or
 * a domain explicitly delegated to it; owner/legal/privacy/safety authority
 * stands otherwise. A non-engineering domain may override only itself.
 */
export function evaluateAuthorityOverride(decision: AuthorityDecision): {
  allowed: boolean;
  findings: readonly SurfaceContractFinding[];
} {
  const { deciderDomain, delegatedCompetence, overridesDomain } = decision;
  const allowed =
    overridesDomain === deciderDomain ||
    delegatedCompetence.includes(overridesDomain);
  return {
    allowed,
    findings: allowed
      ? []
      : [
          finding(
            'authority_outside_competence',
            `${deciderDomain}->${overridesDomain}`,
          ),
        ],
  };
}
