/**
 * Feature 26 FR-020 (BP-LEGAL-001).
 *
 * A capability may enable, or initiate a new effect, only while every piece
 * of provider/legal/operations evidence it depends on is present, current,
 * production-grade, healthy, verified and non-contradictory. Any defect
 * blocks new effects for that capability only; least-privileged
 * reconciliation/containment always stays available.
 */

export type EvidenceKind = 'PROVIDER' | 'LEGAL' | 'OPERATIONS';

export interface EvidenceRecord {
  requirementId: string;
  kind: EvidenceKind;
  environment: 'SANDBOX' | 'PRODUCTION';
  validFrom: Date;
  validUntil: Date | null;
  verified: boolean;
  healthy: boolean;
  revoked: boolean;
  /** Provider/account the evidence was issued for. */
  subject: string;
}

export interface EvidenceRequirement {
  requirementId: string;
  kind: EvidenceKind;
  /** Expected provider/account; a mismatch blocks. */
  subject: string;
}

export type EvidenceDefect =
  | 'MISSING'
  | 'EXPIRED'
  | 'NOT_YET_VALID'
  | 'SANDBOX_ONLY'
  | 'UNVERIFIED'
  | 'UNHEALTHY'
  | 'REVOKED'
  | 'SUBJECT_MISMATCH'
  | 'CONTRADICTORY';

export interface GateDecision {
  capability: string;
  newEffectsAllowed: boolean;
  /** Reconciliation/containment is never disabled by an evidence defect. */
  reconciliationAllowed: true;
  defects: { requirementId: string; defect: EvidenceDefect }[];
}

function defectOf(
  req: EvidenceRequirement,
  records: EvidenceRecord[],
  now: Date,
): EvidenceDefect | null {
  const matching = records.filter(
    (r) => r.requirementId === req.requirementId && r.kind === req.kind,
  );
  if (matching.length === 0) return 'MISSING';
  if (new Set(matching.map((r) => r.subject)).size > 1) return 'CONTRADICTORY';
  const r = matching[0];
  if (
    matching.length > 1 &&
    matching.some((m) => m.environment !== r.environment)
  ) {
    return 'CONTRADICTORY';
  }
  if (r.subject !== req.subject) return 'SUBJECT_MISMATCH';
  if (matching.some((m) => m.revoked)) return 'REVOKED';
  if (r.environment !== 'PRODUCTION') return 'SANDBOX_ONLY';
  if (!matching.every((m) => m.verified)) return 'UNVERIFIED';
  if (!matching.every((m) => m.healthy)) return 'UNHEALTHY';
  if (matching.some((m) => m.validFrom.getTime() > now.getTime()))
    return 'NOT_YET_VALID';
  if (
    matching.some(
      (m) => m.validUntil && m.validUntil.getTime() <= now.getTime(),
    )
  ) {
    return 'EXPIRED';
  }
  return null;
}

export function evaluateEvidenceGate(
  capability: string,
  requirements: readonly EvidenceRequirement[],
  records: readonly EvidenceRecord[],
  now: Date,
): GateDecision {
  const defects: GateDecision['defects'] = [];
  for (const req of requirements) {
    const defect = defectOf(req, [...records], now);
    if (defect) defects.push({ requirementId: req.requirementId, defect });
  }
  // A capability with no declared requirements is not evidence-free: it has
  // simply not been catalogued, so it cannot enable.
  if (requirements.length === 0) {
    defects.push({ requirementId: '(none declared)', defect: 'MISSING' });
  }
  return {
    capability,
    newEffectsAllowed: defects.length === 0,
    reconciliationAllowed: true,
    defects,
  };
}
