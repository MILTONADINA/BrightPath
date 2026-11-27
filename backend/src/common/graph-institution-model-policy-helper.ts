/**
 * BPB-INSTITUTION-MODEL D2 - non-activating policy verdicts.
 *
 * Pure functions with NO I/O: no Prisma, no Nest, no clock, no network. They
 * decide whether a classification promotion, an outcome approval, an operation
 * admission, a leaf pairing, a thank-you dispatch or an activation applicability
 * set may proceed. They enable nothing and grant no authority by themselves;
 * services gather the facts from tenant- and school-scoped queries and ask this
 * module for the verdict. Taxonomy values, role labels and example values never
 * create authority here.
 *
 * Spec: features/feature-62-institution-model.md (FR-001, FR-002, FR-003,
 * FR-004, FR-012, FR-021; US-62.1, US-62.2, US-62.5).
 *
 * The remaining D2 verdicts live in sibling files and are re-exported at the
 * end of this module so every D2 anchor imports from one place:
 * - graph-institution-model-subject-rules-policy-helper.ts (FR-005..FR-008)
 * - graph-institution-model-authority-policy-helper.ts (FR-009..FR-011,
 *   FR-013..FR-015)
 * - graph-institution-model-tertiary-policy-helper.ts (FR-016..FR-019)
 */

// ------------------------------------------------- FR-002 source classification

/** Source classes preserved from BLUEPRINT.md (legend in its Chapters 18-26). */
export const SOURCE_CLASSES = [
  'sketch',
  'candidate',
  'normative',
  'example',
] as const;
export type SourceClass = (typeof SOURCE_CLASSES)[number];

export type PromotionTarget = 'implemented' | 'approved';

export type ClassificationRefusal =
  | 'source_trace_missing'
  | 'sketch_cannot_be_promoted'
  | 'example_is_not_authority'
  | 'matrix_evidence_required';

export interface SourceClaim {
  readonly claimId: string;
  readonly sourceClass: SourceClass;
  readonly sourceTrace: readonly string[];
  /** Absent means the claim is only being stored, not promoted. */
  readonly requestedStatus?: PromotionTarget;
  readonly matrixEvidenceRef?: string | null;
}

export interface ClassificationVerdict {
  readonly allowed: boolean;
  readonly refusal: ClassificationRefusal | null;
  readonly sourceClass: SourceClass;
  readonly sourceTrace: readonly string[];
}

/**
 * Decides one promotion. The source trace is always returned so the refusal
 * never drops provenance (BP-BLUEPRINT-0494-AC-001: "the source trace is kept").
 */
export function evaluateClassificationPromotion(
  claim: SourceClaim,
): ClassificationVerdict {
  const verdict = (
    allowed: boolean,
    refusal: ClassificationRefusal | null,
  ): ClassificationVerdict => ({
    allowed,
    refusal,
    sourceClass: claim.sourceClass,
    sourceTrace: claim.sourceTrace,
  });

  if (claim.sourceTrace.length === 0) {
    return verdict(false, 'source_trace_missing');
  }
  if (claim.requestedStatus === undefined) {
    return verdict(true, null);
  }
  if (claim.sourceClass === 'sketch') {
    return verdict(false, 'sketch_cannot_be_promoted');
  }
  if (claim.sourceClass === 'example') {
    return verdict(false, 'example_is_not_authority');
  }
  if (!claim.matrixEvidenceRef) {
    return verdict(false, 'matrix_evidence_required');
  }
  return verdict(true, null);
}

export interface ClassificationReplayRefusal extends ClassificationVerdict {
  readonly claimId: string;
}

/**
 * Classification and authority replay: re-evaluates every stored claim and
 * returns only the refused ones. An empty result means the stored promotions
 * are consistent with the current rules.
 */
export function replayClassificationAuthority(
  claims: readonly SourceClaim[],
): ClassificationReplayRefusal[] {
  const refusals: ClassificationReplayRefusal[] = [];
  for (const claim of claims) {
    const verdict = evaluateClassificationPromotion(claim);
    if (!verdict.allowed) {
      refusals.push({ ...verdict, claimId: claim.claimId });
    }
  }
  return refusals;
}

// ---------------------------------------- FR-001 per-outcome approval separation

/**
 * Tertiary, registration, exam, transcript, research and TVET competency
 * outcomes each have their own approval. An institution family (for example
 * "university") is not an outcome and cannot approve one.
 */
export const INSTITUTION_OUTCOMES = [
  'registration',
  'research',
  'transcript',
  'exams',
  'tvet_competency',
] as const;
export type InstitutionOutcome = (typeof INSTITUTION_OUTCOMES)[number];

export interface OutcomeApproval {
  readonly outcome: string;
  readonly scope: 'outcome' | 'family';
  readonly status: 'approved' | 'revoked';
}

export type OutcomeRefusal =
  'outcome_not_approved' | 'family_inheritance_refused';

export interface OutcomeVerdict {
  readonly allowed: boolean;
  readonly refusal: OutcomeRefusal | null;
}

/**
 * Only an exact, unrevoked approval for the same outcome allows it. Approvals
 * for other outcomes never count, and a family-scoped approval is recorded as
 * an inheritance attempt and refused.
 */
export function evaluateOutcomeApproval(
  outcome: InstitutionOutcome,
  approvals: readonly OutcomeApproval[],
): OutcomeVerdict {
  const exact = approvals.some(
    (a) =>
      a.outcome === outcome && a.scope === 'outcome' && a.status === 'approved',
  );
  if (exact) {
    return { allowed: true, refusal: null };
  }
  const inherited = approvals.some(
    (a) => a.scope === 'family' && a.status === 'approved',
  );
  return {
    allowed: false,
    refusal: inherited ? 'family_inheritance_refused' : 'outcome_not_approved',
  };
}

// ----------------------------------- FR-003 taxonomy never enables an operation

/** Taxonomy is versioned data on the leaf; it is never an authorization type. */
export const INSTITUTION_TAXONOMY = [
  'school',
  'college',
  'polytechnic',
  'tvet',
  'university',
] as const;
export type InstitutionTaxonomy = (typeof INSTITUTION_TAXONOMY)[number];

export interface OperationAccessRequest {
  readonly operation: string;
  /**
   * Recorded for the audit trail only. The verdict never consults it: that is
   * the rule being enforced (BP-BLUEPRINT-0495-AC-001).
   */
  readonly taxonomy: InstitutionTaxonomy;
  /** Operations admitted by the signed release profile. */
  readonly admittedOperations: readonly string[];
  /** Operations this one depends on; each must be admitted too. */
  readonly dependencies: readonly string[];
}

export interface OperationAccessVerdict {
  readonly allowed: boolean;
  readonly refusal: 'operation_not_admitted' | 'dependency_not_admitted' | null;
}

export function evaluateOperationAccess(
  request: OperationAccessRequest,
): OperationAccessVerdict {
  if (!request.admittedOperations.includes(request.operation)) {
    return { allowed: false, refusal: 'operation_not_admitted' };
  }
  const missing = request.dependencies.some(
    (dep) => !request.admittedOperations.includes(dep),
  );
  if (missing) {
    return { allowed: false, refusal: 'dependency_not_admitted' };
  }
  return { allowed: true, refusal: null };
}

// ------------------------------------------- FR-004 one leaf per institution

/** The only authorization leaf type (ADR-006). */
export const AUTHORIZATION_LEAF_TYPE = 'school';

export interface LeafPairingFacts {
  /** organizations.type of the institution's leaf row. */
  readonly organizationType: string;
  /** Count of same-tenant schools rows paired to that leaf. */
  readonly pairedSchoolRows: number;
}

export interface LeafPairingVerdict {
  readonly allowed: boolean;
  readonly refusal: 'LEAF_TYPE_INVALID' | 'pairing_not_one_to_one' | null;
}

export function evaluateLeafPairing(
  facts: LeafPairingFacts,
): LeafPairingVerdict {
  if (facts.organizationType !== AUTHORIZATION_LEAF_TYPE) {
    return { allowed: false, refusal: 'LEAF_TYPE_INVALID' };
  }
  if (facts.pairedSchoolRows !== 1) {
    return { allowed: false, refusal: 'pairing_not_one_to_one' };
  }
  return { allowed: true, refusal: null };
}

// --------------------------------------- FR-012 thank-you dispatch recheck

export interface ThankYouDispatchFacts {
  readonly consentGranted: boolean;
  readonly consentPurposeId: string;
  readonly consentChannel: string;
  readonly queuedPurposeId: string;
  readonly queuedChannel: string;
  readonly purposeEnabled: boolean;
  readonly channelEnabled: boolean;
  readonly queuedRecipientId: string;
  readonly currentRecipientId: string;
  /** Template fields the message would carry, e.g. "amount", "purpose". */
  readonly bodyFields: readonly string[];
  readonly necessityApproved: boolean;
  readonly deliveryMode: 'provider' | 'manual_receipt';
  /** True when the message text claims a provider confirmed the payment. */
  readonly claimsProviderConfirmation: boolean;
}

export type ThankYouRefusal =
  | 'consent_withdrawn'
  | 'recipient_changed'
  | 'purpose_or_channel_disabled'
  | 'disclosure_not_approved'
  | 'manual_receipt_not_provider_confirmation';

export interface ThankYouDispatchVerdict {
  readonly allowed: boolean;
  readonly refusal: ThankYouRefusal | null;
}

/** Fields that reveal a contribution and need separately approved necessity. */
export const CONTRIBUTION_DISCLOSURE_FIELDS = ['amount', 'purpose'] as const;

/**
 * Rechecked immediately before provider effect, not only when queued. Order is
 * fixed so the first refusal is deterministic.
 */
export function evaluateThankYouDispatch(
  facts: ThankYouDispatchFacts,
): ThankYouDispatchVerdict {
  const deny = (refusal: ThankYouRefusal): ThankYouDispatchVerdict => ({
    allowed: false,
    refusal,
  });

  if (
    !facts.consentGranted ||
    facts.consentPurposeId !== facts.queuedPurposeId ||
    facts.consentChannel !== facts.queuedChannel
  ) {
    return deny('consent_withdrawn');
  }
  if (facts.queuedRecipientId !== facts.currentRecipientId) {
    return deny('recipient_changed');
  }
  if (!facts.purposeEnabled || !facts.channelEnabled) {
    return deny('purpose_or_channel_disabled');
  }
  const discloses = facts.bodyFields.some((field) =>
    (CONTRIBUTION_DISCLOSURE_FIELDS as readonly string[]).includes(field),
  );
  if (discloses && !facts.necessityApproved) {
    return deny('disclosure_not_approved');
  }
  if (
    facts.deliveryMode === 'manual_receipt' &&
    facts.claimsProviderConfirmation
  ) {
    return deny('manual_receipt_not_provider_confirmation');
  }
  return { allowed: true, refusal: null };
}

// ------------------------------- FR-021 global acceptance applicability gate

export const GLOBAL_AC_CELLS = [
  'BP_GLOBAL_AC_001',
  'BP_GLOBAL_AC_002',
  'BP_GLOBAL_AC_003',
  'BP_GLOBAL_AC_004',
  'BP_GLOBAL_AC_005',
  'BP_GLOBAL_AC_006',
  'BP_GLOBAL_AC_007',
  'BP_GLOBAL_AC_008',
  'BP_GLOBAL_AC_009',
  'BP_GLOBAL_AC_010',
  'BP_GLOBAL_AC_011',
  'BP_GLOBAL_AC_012',
] as const;
export type GlobalAcCell = (typeof GLOBAL_AC_CELLS)[number];

export type ApplicabilityCell =
  | { readonly kind: 'applies'; readonly evidenceRef: string | null }
  | { readonly kind: 'na'; readonly decisionReceiptRef: string | null }
  | { readonly kind: 'pending' }
  | { readonly kind: 'missing' };

/**
 * Parses a register cell. "N/A" alone is kept as a no-receipt N/A, because N/A
 * is never inferred from a disabled feature (BP-GLOBAL-AC-013).
 */
export function parseApplicabilityCell(
  raw: string | undefined,
): ApplicabilityCell {
  if (raw === undefined || raw.trim() === '') {
    return { kind: 'missing' };
  }
  const value = raw.trim();
  if (value === 'PENDING') {
    return { kind: 'pending' };
  }
  if (value === 'APPLIES') {
    return { kind: 'applies', evidenceRef: null };
  }
  if (value.startsWith('N/A:')) {
    const ref = value.slice('N/A:'.length).trim();
    return { kind: 'na', decisionReceiptRef: ref === '' ? null : ref };
  }
  if (value === 'N/A') {
    return { kind: 'na', decisionReceiptRef: null };
  }
  return { kind: 'pending' };
}

export type ApplicabilityBlocker =
  | 'PENDING'
  | 'MISSING'
  | 'APPLIES_WITHOUT_EVIDENCE'
  | 'NA_WITHOUT_DECISION_RECEIPT';

export interface ApplicabilityVerdict {
  readonly activatable: boolean;
  readonly blockers: ReadonlyArray<{
    readonly cell: GlobalAcCell;
    readonly reason: ApplicabilityBlocker;
  }>;
}

/**
 * A row is activatable only when every BP-GLOBAL-AC-001..012 cell is APPLIES
 * with evidence or N/A with a decision receipt. Anything else blocks it.
 */
export function evaluateActivationApplicability(
  cells: Readonly<Partial<Record<GlobalAcCell, string>>>,
): ApplicabilityVerdict {
  const blockers: Array<{ cell: GlobalAcCell; reason: ApplicabilityBlocker }> =
    [];
  for (const cell of GLOBAL_AC_CELLS) {
    const parsed = parseApplicabilityCell(cells[cell]);
    if (parsed.kind === 'pending') {
      blockers.push({ cell, reason: 'PENDING' });
    } else if (parsed.kind === 'missing') {
      blockers.push({ cell, reason: 'MISSING' });
    } else if (parsed.kind === 'applies' && !parsed.evidenceRef) {
      blockers.push({ cell, reason: 'APPLIES_WITHOUT_EVIDENCE' });
    } else if (parsed.kind === 'na' && !parsed.decisionReceiptRef) {
      blockers.push({ cell, reason: 'NA_WITHOUT_DECISION_RECEIPT' });
    }
  }
  return { activatable: blockers.length === 0, blockers };
}

// ------------------------------------------------ sibling D2 verdict modules

export * from './graph-institution-model-subject-rules-policy-helper';
export * from './graph-institution-model-authority-policy-helper';
export * from './graph-institution-model-tertiary-policy-helper';
