/**
 * CANONICAL-CONTROLS D2 - nonactivating policy-input and target-contract
 * boundary for the unapproved pilot outcome hypothesis BP-PILOT-OUTCOME-001
 * (criterion BP-PILOT-OUTCOME-AC-001, PRODUCT_SPEC.md section 1.1).
 *
 * Pure TypeScript: no Prisma, no Nest, no clock, no environment, no network,
 * no logging and no import at all. It reads no register and grants nothing.
 * Its output domain has NO approved state: `claimsPermitted`,
 * `implementationJustified` and `activationAuthorized` are literal `false`
 * types, because approval is a human act recorded in the governed register,
 * never a computed one (FR-001, FR-012).
 *
 * The helper accepts only protocol field states, content-addressed evidence
 * references and receipt references. It accepts no learner, guardian, staff,
 * attendance, fee or grade record and no instrument, status set, country or
 * cohort selector (FR-010, FR-015, US-97.6).
 *
 * Spec: features/feature-97-canonical-controls.md (FR-001..FR-016). Field ids,
 * disposition names and blocker codes are the spec's engineering proposals,
 * working names until the D1 canonical semantic review (O-97-2 / OQ-2).
 */

// --------------------------------------------------------------- vocabulary

/** The only policy version this helper understands; anything else fails closed. */
export const CANONICAL_CONTROLS_POLICY_VERSION = 'bp-pilot-outcome-policy/1';

/** The hypothesis and criterion this boundary governs. */
export const CANONICAL_CONTROLS_REQUIREMENT_ID = 'BP-PILOT-OUTCOME-001';
export const CANONICAL_CONTROLS_ACCEPTANCE_ID = 'BP-PILOT-OUTCOME-AC-001';

/**
 * The nine measurement fields of PRODUCT_SPEC.md section 1.1, in the spec's
 * table order (FR-002). The order is also the blocker order (determinism).
 */
export const PROTOCOL_FIELDS = [
  'eligible_unit_and_denominator',
  'cohort_and_baseline',
  'primary_outcome',
  'reconciliation_outcome',
  'human_burden',
  'record_quality_guardrail',
  'rights_safety_guardrail',
  'reliability_guardrail',
  'decision_rule',
] as const;
export type ProtocolFieldId = (typeof PROTOCOL_FIELDS)[number];

/** The spec's human labels for the nine fields (compared by the D5 suite). */
export const PROTOCOL_FIELD_LABELS: Readonly<Record<ProtocolFieldId, string>> =
  {
    eligible_unit_and_denominator: 'Eligible unit and denominator',
    cohort_and_baseline: 'Cohort and baseline',
    primary_outcome: 'Primary outcome',
    reconciliation_outcome: 'Reconciliation outcome',
    human_burden: 'Human burden',
    record_quality_guardrail: 'Record-quality guardrail',
    rights_safety_guardrail: 'Rights/safety guardrail',
    reliability_guardrail: 'Reliability guardrail',
    decision_rule: 'Decision rule',
  };

/**
 * Competent owners who approve their relevant measurement fields (FR-005).
 * Which field each owner must cover is not specified (open question), so
 * every one of the five is required: the stricter reading, fail closed.
 */
export const COMPETENT_OWNER_ROLES = [
  'PRIVACY_OWNER',
  'ACCESSIBILITY_OWNER',
  'SAFEGUARDING_OWNER',
  'LABOR_OWNER',
  'LEGAL_OWNER',
] as const;
export type CompetentOwnerRole = (typeof COMPETENT_OWNER_ROLES)[number];

export const RECEIPT_ROLES = [
  'PRODUCT_OWNER',
  'INDEPENDENT_REVIEWER',
  ...COMPETENT_OWNER_ROLES,
] as const;
export type ReceiptRole = (typeof RECEIPT_ROLES)[number];

/** Discovery evidence FR-003 requires before implementation is justified. */
export const DISCOVERY_EVIDENCE_KINDS = [
  'JOURNEY_IS_REAL',
  'BURDEN_IS_REAL',
] as const;
export type DiscoveryEvidenceKind = (typeof DISCOVERY_EVIDENCE_KINDS)[number];

/** The five falsification triggers of FR-006, in spec order. */
export const FALSIFICATION_TRIGGERS = [
  'PRIMARY_RULE_FAILED',
  'NON_INFERIORITY_OR_SAFETY_GUARDRAIL_FAILED',
  'SAMPLE_OR_MISSINGNESS_INVALIDATES_INFERENCE',
  'SEGMENT_MATERIALLY_HARMED',
  'JOURNEY_NOT_THE_OUTCOME_USERS_NEED',
] as const;
export type FalsificationTrigger = (typeof FALSIFICATION_TRIGGERS)[number];

/**
 * Stop conditions of FR-007: the five severe-breach classes, then the two
 * zero-tolerance record states. None is ever averaged against a metric.
 */
export const SEVERE_BREACHES = [
  'CROSS_TENANT_SCHOOL_OR_LEARNER_DISCLOSURE',
  'CUSTODY_OR_SAFEGUARDING_BREACH',
  'INACCESSIBLE_EXCLUSION',
  'COERCIVE_MONITORING',
  'DENIAL_OF_CORRECTION_OR_APPEAL_PATH',
] as const;
export const ZERO_TOLERANCE_STATES = [
  'FABRICATED_ACKNOWLEDGED_STATE',
  'SILENTLY_LOST_ACKNOWLEDGED_STATE',
] as const;
export const STOP_CONDITIONS = [
  ...SEVERE_BREACHES,
  ...ZERO_TOLERANCE_STATES,
] as const;
export type StopCondition = (typeof STOP_CONDITIONS)[number];

/**
 * Keys that select or approve something the hypothesis may never approve
 * (FR-010). They are refused by name so a caller learns why, not merely that
 * the key is unknown.
 */
export const FORBIDDEN_SELECTOR_KEYS = [
  'instrument',
  'measurementInstrument',
  'attendanceStatuses',
  'statusSet',
  'statuses',
  'country',
  'countries',
  'cohort',
  'cohortId',
  'pilot',
  'pilotApproved',
  'approved',
  'approval',
  'claim',
  'claimsPermitted',
  'implementationJustified',
  'activationAuthorized',
  'targetValue',
] as const;

/** Input caps (NFR Scale, DoS row of STRIDE). */
export const MAX_PROTOCOL_FIELDS = PROTOCOL_FIELDS.length;
export const MAX_RECEIPTS = 64;
export const MAX_DISCOVERY_EVIDENCE = 16;
const MAX_ID_LENGTH = 128;

// ------------------------------------------------------------------- input

/** Content-addressed pointer to retained, de-identified evidence. */
export interface EvidenceReference {
  readonly id: string;
  readonly sha256: string;
}

export type ProtocolFieldInput =
  | { readonly fieldId: ProtocolFieldId; readonly state: 'TBD' }
  | {
      readonly fieldId: ProtocolFieldId;
      readonly state: 'DEFINED';
      readonly evidence?: EvidenceReference;
    };

/**
 * A durable, digest-bound receipt. `approverRef` is an opaque pseudonymous
 * reference, never a name or e-mail. `protocolSha256` must equal the digest
 * of the reviewed protocol bytes, or the receipt is stale and counts as absent.
 */
export interface ApprovalReceiptInput {
  readonly receiptId: string;
  readonly role: ReceiptRole;
  readonly approverRef: string;
  readonly protocolSha256: string;
  /** PRODUCT_OWNER: the protocol and adverse-stop rules are both covered. */
  readonly coversAdverseStopRules?: boolean;
  /** Competent owners: the measurement fields this receipt approves. */
  readonly fieldIds?: readonly ProtocolFieldId[];
  /** INDEPENDENT_REVIEWER: digest of the de-identified source data. */
  readonly sourceDataSha256?: string;
  /** INDEPENDENT_REVIEWER: the recomputation reproduced baseline and thresholds. */
  readonly recomputationMatched?: boolean;
}

export interface DiscoveryEvidenceInput {
  readonly kind: DiscoveryEvidenceKind;
  readonly evidence: EvidenceReference;
}

/** A tri-state observation: unknown stays unknown (INV-TRUTH-015). */
export type Observation = 'YES' | 'NO' | 'UNKNOWN';

/**
 * Verdict-level study observations only: never a measurement, record or
 * personal datum (FR-015). `decisionRuleSha256` is the rule the results were
 * evaluated under; it must equal the protocol's fixed decision-rule evidence.
 */
export interface StudyObservationsInput {
  readonly decisionRuleSha256: string;
  readonly triggers: Readonly<Record<FalsificationTrigger, Observation>>;
  readonly stopConditions: Readonly<Record<StopCondition, Observation>>;
}

export interface CanonicalControlsPolicyInput {
  readonly policyVersion: string;
  /** Digest of the exact reviewed protocol bytes every receipt must bind. */
  readonly reviewedProtocol: EvidenceReference;
  /** Opaque reference of the implementer; it can never self-certify review. */
  readonly implementerRef: string;
  readonly fields: readonly ProtocolFieldInput[];
  readonly discoveryEvidence: readonly DiscoveryEvidenceInput[];
  readonly receipts: readonly ApprovalReceiptInput[];
  readonly study?: StudyObservationsInput;
}

// ------------------------------------------------------------------ output

/** No APPROVED / APPROVED_REQUIREMENT member exists, by construction. */
export const DISPOSITIONS = [
  'ROADMAP_CANDIDATE',
  'EVIDENCE_COMPLETE_AWAITING_APPROVAL',
  'FALSIFIED_RETURNED_TO_DISCOVERY',
  'STOPPED',
] as const;
export type CanonicalControlsDisposition = (typeof DISPOSITIONS)[number];

export type FieldStatus = 'TBD' | 'DEFINED';

export interface CanonicalControlsEvaluation {
  readonly kind: 'EVALUATED';
  readonly requirementId: typeof CANONICAL_CONTROLS_REQUIREMENT_ID;
  readonly policyVersion: typeof CANONICAL_CONTROLS_POLICY_VERSION;
  readonly disposition: CanonicalControlsDisposition;
  /** Machine codes in a stable documented order; never protocol values. */
  readonly blockers: readonly string[];
  readonly fieldStatus: Readonly<Record<ProtocolFieldId, FieldStatus>>;
  readonly falsifiedBy: readonly FalsificationTrigger[];
  readonly stoppedBy: readonly StopCondition[];
  readonly claimsPermitted: false;
  readonly implementationJustified: false;
  readonly activationAuthorized: false;
}

export type CanonicalControlsRejectionCode =
  | 'UNSUPPORTED_POLICY_VERSION'
  | 'MALFORMED_INPUT'
  | 'UNKNOWN_FIELD'
  | 'FORBIDDEN_SELECTOR_FIELD'
  | 'DUPLICATE_FIELD'
  | 'INPUT_TOO_LARGE';

/** Typed validation failure: no partial result is ever returned with it. */
export interface CanonicalControlsRejection {
  readonly kind: 'REJECTED';
  readonly code: CanonicalControlsRejectionCode;
  readonly path: string;
  readonly claimsPermitted: false;
  readonly implementationJustified: false;
  readonly activationAuthorized: false;
}

export type CanonicalControlsResult =
  CanonicalControlsEvaluation | CanonicalControlsRejection;

/**
 * Blocker order (documented, FR determinism NFR):
 *  1. FIELD_TBD:<field> in PROTOCOL_FIELDS order;
 *  2. DISCOVERY_EVIDENCE_MISSING:<kind> in DISCOVERY_EVIDENCE_KINDS order;
 *  3. receipt blockers: product owner, independent recomputation, then each
 *     competent owner in COMPETENT_OWNER_ROLES order; a stale receipt adds a
 *     RECEIPT_STALE:<receiptId> entry (sorted) before the role blockers;
 *  4. study blockers: POST_HOC_DECISION_RULE, then
 *     FALSIFICATION_TRIGGER_UNKNOWN:<t> and STOP_CONDITION_UNKNOWN:<s>;
 *  5. FALSIFIED:<trigger> and STOPPED:<condition> in their spec orders;
 *  6. APPROVAL_IS_A_GOVERNED_REGISTER_ACT, always last and always present.
 */
export const APPROVAL_IS_A_GOVERNED_REGISTER_ACT =
  'APPROVAL_IS_A_GOVERNED_REGISTER_ACT';

// -------------------------------------------------------------- validation

class InputRejection extends Error {
  constructor(
    readonly code: CanonicalControlsRejectionCode,
    readonly path: string,
  ) {
    super(`${code} at ${path}`);
    this.name = 'InputRejection';
  }
}

const SHA256 = /^[0-9a-f]{64}$/;
const OPAQUE_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;

const fail = (code: CanonicalControlsRejectionCode, path: string): never => {
  throw new InputRejection(code, path);
};

const FORBIDDEN = new Set<string>(FORBIDDEN_SELECTOR_KEYS);

function record(value: unknown, path: string): Record<string, unknown> {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    return fail('MALFORMED_INPUT', path);
  }
  return value as Record<string, unknown>;
}

function closedKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
): void {
  for (const key of Object.keys(value)) {
    if (FORBIDDEN.has(key)) fail('FORBIDDEN_SELECTOR_FIELD', `${path}.${key}`);
    if (!allowed.includes(key)) fail('UNKNOWN_FIELD', `${path}.${key}`);
  }
}

function list(value: unknown, max: number, path: string): unknown[] {
  if (!Array.isArray(value)) return fail('MALFORMED_INPUT', path);
  if (value.length > max) fail('INPUT_TOO_LARGE', path);
  return value;
}

function opaqueId(value: unknown, path: string): string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > MAX_ID_LENGTH ||
    !OPAQUE_ID.test(value)
  ) {
    return fail('MALFORMED_INPUT', path);
  }
  return value;
}

function sha256(value: unknown, path: string): string {
  if (typeof value !== 'string' || !SHA256.test(value)) {
    return fail('MALFORMED_INPUT', path);
  }
  return value;
}

function member<T extends string>(
  value: unknown,
  allowed: readonly T[],
  path: string,
): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    return fail('MALFORMED_INPUT', path);
  }
  return value as T;
}

function optionalBoolean(value: unknown, path: string): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') return fail('MALFORMED_INPUT', path);
  return value;
}

function evidenceReference(value: unknown, path: string): EvidenceReference {
  const raw = record(value, path);
  closedKeys(raw, ['id', 'sha256'], path);
  return {
    id: opaqueId(raw.id, `${path}.id`),
    sha256: sha256(raw.sha256, `${path}.sha256`),
  };
}

function protocolField(value: unknown, path: string): ProtocolFieldInput {
  const raw = record(value, path);
  closedKeys(raw, ['fieldId', 'state', 'evidence', 'value'], path);
  if (
    typeof raw.fieldId === 'string' &&
    !PROTOCOL_FIELDS.includes(raw.fieldId as ProtocolFieldId)
  ) {
    fail('UNKNOWN_FIELD', `${path}.fieldId`);
  }
  const fieldId = member(raw.fieldId, PROTOCOL_FIELDS, `${path}.fieldId`);
  const state = member(raw.state, ['TBD', 'DEFINED'] as const, `${path}.state`);
  // A supplied `value` is accepted only to be discarded: the helper never
  // echoes or adopts an engineer-chosen target (edge case "unblock a field").
  if (raw.value !== undefined && typeof raw.value !== 'string') {
    fail('MALFORMED_INPUT', `${path}.value`);
  }
  if (state === 'TBD') {
    if (raw.evidence !== undefined) fail('MALFORMED_INPUT', `${path}.evidence`);
    return { fieldId, state };
  }
  return raw.evidence === undefined
    ? { fieldId, state }
    : {
        fieldId,
        state,
        evidence: evidenceReference(raw.evidence, `${path}.evidence`),
      };
}

function receipt(value: unknown, path: string): ApprovalReceiptInput {
  const raw = record(value, path);
  closedKeys(
    raw,
    [
      'receiptId',
      'role',
      'approverRef',
      'protocolSha256',
      'coversAdverseStopRules',
      'fieldIds',
      'sourceDataSha256',
      'recomputationMatched',
    ],
    path,
  );
  const fieldIds =
    raw.fieldIds === undefined
      ? undefined
      : list(raw.fieldIds, MAX_PROTOCOL_FIELDS, `${path}.fieldIds`).map(
          (id, index) =>
            member(id, PROTOCOL_FIELDS, `${path}.fieldIds[${index}]`),
        );
  if (fieldIds && new Set(fieldIds).size !== fieldIds.length) {
    fail('DUPLICATE_FIELD', `${path}.fieldIds`);
  }
  return {
    receiptId: opaqueId(raw.receiptId, `${path}.receiptId`),
    role: member(raw.role, RECEIPT_ROLES, `${path}.role`),
    approverRef: opaqueId(raw.approverRef, `${path}.approverRef`),
    protocolSha256: sha256(raw.protocolSha256, `${path}.protocolSha256`),
    coversAdverseStopRules: optionalBoolean(
      raw.coversAdverseStopRules,
      `${path}.coversAdverseStopRules`,
    ),
    fieldIds,
    sourceDataSha256:
      raw.sourceDataSha256 === undefined
        ? undefined
        : sha256(raw.sourceDataSha256, `${path}.sourceDataSha256`),
    recomputationMatched: optionalBoolean(
      raw.recomputationMatched,
      `${path}.recomputationMatched`,
    ),
  };
}

function observations<T extends string>(
  value: unknown,
  keys: readonly T[],
  path: string,
): Record<T, Observation> {
  const raw = record(value, path);
  closedKeys(raw, keys, path);
  const out = {} as Record<T, Observation>;
  for (const key of keys) {
    // A missing observation is UNKNOWN, never a pass or a zero.
    out[key] =
      raw[key] === undefined
        ? 'UNKNOWN'
        : member(raw[key], ['YES', 'NO', 'UNKNOWN'] as const, `${path}.${key}`);
  }
  return out;
}

function study(value: unknown, path: string): StudyObservationsInput {
  const raw = record(value, path);
  closedKeys(raw, ['decisionRuleSha256', 'triggers', 'stopConditions'], path);
  return {
    decisionRuleSha256: sha256(
      raw.decisionRuleSha256,
      `${path}.decisionRuleSha256`,
    ),
    triggers: observations(
      raw.triggers,
      FALSIFICATION_TRIGGERS,
      `${path}.triggers`,
    ),
    stopConditions: observations(
      raw.stopConditions,
      STOP_CONDITIONS,
      `${path}.stopConditions`,
    ),
  };
}

/** Parse untrusted input fail-closed; throws InputRejection on any defect. */
function parseInput(value: unknown): CanonicalControlsPolicyInput {
  const raw = record(value, 'input');
  // The version is checked before anything else, so an unknown version can
  // never be partially interpreted under today's rules.
  if (raw.policyVersion !== CANONICAL_CONTROLS_POLICY_VERSION) {
    fail('UNSUPPORTED_POLICY_VERSION', 'input.policyVersion');
  }
  closedKeys(
    raw,
    [
      'policyVersion',
      'reviewedProtocol',
      'implementerRef',
      'fields',
      'discoveryEvidence',
      'receipts',
      'study',
    ],
    'input',
  );
  const fields = list(raw.fields, MAX_PROTOCOL_FIELDS, 'input.fields').map(
    (field, index) => protocolField(field, `input.fields[${index}]`),
  );
  const seen = new Set<ProtocolFieldId>();
  fields.forEach((field, index) => {
    if (seen.has(field.fieldId))
      fail('DUPLICATE_FIELD', `input.fields[${index}]`);
    seen.add(field.fieldId);
  });
  const receipts = list(raw.receipts, MAX_RECEIPTS, 'input.receipts').map(
    (item, index) => receipt(item, `input.receipts[${index}]`),
  );
  const receiptIds = new Set<string>();
  receipts.forEach((item, index) => {
    if (receiptIds.has(item.receiptId)) {
      fail('DUPLICATE_FIELD', `input.receipts[${index}].receiptId`);
    }
    receiptIds.add(item.receiptId);
  });
  const discoveryEvidence = list(
    raw.discoveryEvidence,
    MAX_DISCOVERY_EVIDENCE,
    'input.discoveryEvidence',
  ).map((item, index) => {
    const path = `input.discoveryEvidence[${index}]`;
    const entry = record(item, path);
    closedKeys(entry, ['kind', 'evidence'], path);
    return {
      kind: member(entry.kind, DISCOVERY_EVIDENCE_KINDS, `${path}.kind`),
      evidence: evidenceReference(entry.evidence, `${path}.evidence`),
    };
  });
  return {
    policyVersion: CANONICAL_CONTROLS_POLICY_VERSION,
    reviewedProtocol: evidenceReference(
      raw.reviewedProtocol,
      'input.reviewedProtocol',
    ),
    implementerRef: opaqueId(raw.implementerRef, 'input.implementerRef'),
    fields,
    discoveryEvidence,
    receipts,
    study:
      raw.study === undefined ? undefined : study(raw.study, 'input.study'),
  };
}

// -------------------------------------------------------------- evaluation

/**
 * FR-002: a field is DEFINED only when its state is DEFINED and it carries a
 * well-formed evidence reference. A missing field, a TBD field and a value
 * without evidence are all TBD; a supplied value is never echoed.
 */
export function deriveFieldStatus(
  fields: readonly ProtocolFieldInput[],
): Record<ProtocolFieldId, FieldStatus> {
  const status = {} as Record<ProtocolFieldId, FieldStatus>;
  for (const fieldId of PROTOCOL_FIELDS) {
    const field = fields.find((candidate) => candidate.fieldId === fieldId);
    status[fieldId] =
      field?.state === 'DEFINED' && field.evidence !== undefined
        ? 'DEFINED'
        : 'TBD';
  }
  return status;
}

/** FR-003: discovery prerequisites that have no evidence reference. */
export function missingDiscoveryEvidence(
  evidence: readonly DiscoveryEvidenceInput[],
): DiscoveryEvidenceKind[] {
  return DISCOVERY_EVIDENCE_KINDS.filter(
    (kind) => !evidence.some((entry) => entry.kind === kind),
  );
}

/**
 * FR-004, FR-005: receipt blockers. A receipt bound to other protocol bytes
 * is stale and counts as absent; a role never stands in for another; the
 * implementer can never be the independent reviewer.
 */
export function receiptBlockers(input: CanonicalControlsPolicyInput): string[] {
  const current = input.receipts.filter(
    (item) => item.protocolSha256 === input.reviewedProtocol.sha256,
  );
  const stale = input.receipts
    .filter((item) => item.protocolSha256 !== input.reviewedProtocol.sha256)
    .map((item) => `RECEIPT_STALE:${item.receiptId}`)
    .sort();
  const blockers = [...stale];

  const productOwner = current.some(
    (item) =>
      item.role === 'PRODUCT_OWNER' && item.coversAdverseStopRules === true,
  );
  if (!productOwner)
    blockers.push('RECEIPT_MISSING:PRODUCT_OWNER_PROTOCOL_AND_ADVERSE_STOP');

  const reviews = current.filter(
    (item) => item.role === 'INDEPENDENT_REVIEWER',
  );
  const selfCertified = reviews.some(
    (item) => item.approverRef === input.implementerRef,
  );
  if (selfCertified) blockers.push('INDEPENDENT_REVIEW_SELF_CERTIFIED');
  const recomputed = reviews.some(
    (item) =>
      item.approverRef !== input.implementerRef &&
      item.recomputationMatched === true &&
      item.sourceDataSha256 !== undefined,
  );
  if (!recomputed) blockers.push('RECEIPT_MISSING:INDEPENDENT_RECOMPUTATION');

  for (const role of COMPETENT_OWNER_ROLES) {
    const approved = current.some(
      (item) => item.role === role && (item.fieldIds?.length ?? 0) > 0,
    );
    if (!approved) blockers.push(`RECEIPT_MISSING:${role}`);
  }
  return blockers;
}

interface StudyVerdict {
  blockers: string[];
  falsifiedBy: FalsificationTrigger[];
  stoppedBy: StopCondition[];
}

/**
 * FR-006, FR-007, FR-008. Every confirmed stop condition stops the study,
 * whatever the metrics say; every confirmed trigger falsifies. A study whose
 * results were read under a rule other than the protocol's fixed decision
 * rule is a post-hoc rule: it never counts as a pass for this version.
 */
export function evaluateStudy(
  input: CanonicalControlsPolicyInput,
): StudyVerdict {
  const verdict: StudyVerdict = {
    blockers: [],
    falsifiedBy: [],
    stoppedBy: [],
  };
  if (!input.study) return verdict;
  const rule = input.fields.find((field) => field.fieldId === 'decision_rule');
  const fixedRule =
    rule?.state === 'DEFINED' ? rule.evidence?.sha256 : undefined;
  if (fixedRule === undefined || fixedRule !== input.study.decisionRuleSha256) {
    verdict.blockers.push('POST_HOC_DECISION_RULE');
  }
  for (const trigger of FALSIFICATION_TRIGGERS) {
    const seen = input.study.triggers[trigger];
    if (seen === 'YES') verdict.falsifiedBy.push(trigger);
    if (seen === 'UNKNOWN')
      verdict.blockers.push(`FALSIFICATION_TRIGGER_UNKNOWN:${trigger}`);
  }
  for (const condition of STOP_CONDITIONS) {
    const seen = input.study.stopConditions[condition];
    if (seen === 'YES') verdict.stoppedBy.push(condition);
    if (seen === 'UNKNOWN')
      verdict.blockers.push(`STOP_CONDITION_UNKNOWN:${condition}`);
  }
  return verdict;
}

const rejection = (error: InputRejection): CanonicalControlsRejection => ({
  kind: 'REJECTED',
  code: error.code,
  path: error.path,
  claimsPermitted: false,
  implementationJustified: false,
  activationAuthorized: false,
});

/**
 * Evaluate the hypothesis. Same input and version give the same output. The
 * best possible result is EVIDENCE_COMPLETE_AWAITING_APPROVAL: approval is a
 * governed register act, so APPROVAL_IS_A_GOVERNED_REGISTER_ACT always stays.
 */
export function evaluateCanonicalControlsPolicy(
  value: unknown,
): CanonicalControlsResult {
  let input: CanonicalControlsPolicyInput;
  try {
    input = parseInput(value);
  } catch (error) {
    if (error instanceof InputRejection) return rejection(error);
    throw error;
  }

  const fieldStatus = deriveFieldStatus(input.fields);
  const fieldBlockers = PROTOCOL_FIELDS.filter(
    (fieldId) => fieldStatus[fieldId] === 'TBD',
  ).map((fieldId) => `FIELD_TBD:${fieldId}`);
  const discoveryBlockers = missingDiscoveryEvidence(
    input.discoveryEvidence,
  ).map((kind) => `DISCOVERY_EVIDENCE_MISSING:${kind}`);
  const study = evaluateStudy(input);
  const blockers = [
    ...fieldBlockers,
    ...discoveryBlockers,
    ...receiptBlockers(input),
    ...study.blockers,
    ...study.falsifiedBy.map((trigger) => `FALSIFIED:${trigger}`),
    ...study.stoppedBy.map((condition) => `STOPPED:${condition}`),
    APPROVAL_IS_A_GOVERNED_REGISTER_ACT,
  ];

  let disposition: CanonicalControlsDisposition;
  if (study.stoppedBy.length > 0) disposition = 'STOPPED';
  else if (study.falsifiedBy.length > 0) {
    disposition = 'FALSIFIED_RETURNED_TO_DISCOVERY';
  } else if (
    fieldBlockers.length > 0 ||
    discoveryBlockers.length > 0 ||
    // FR-008: a rule changed after data is a new protocol version whose
    // approval restarts; it is never evidence-complete for this version.
    study.blockers.includes('POST_HOC_DECISION_RULE')
  ) {
    disposition = 'ROADMAP_CANDIDATE';
  } else disposition = 'EVIDENCE_COMPLETE_AWAITING_APPROVAL';

  return {
    kind: 'EVALUATED',
    requirementId: CANONICAL_CONTROLS_REQUIREMENT_ID,
    policyVersion: CANONICAL_CONTROLS_POLICY_VERSION,
    disposition,
    blockers,
    fieldStatus,
    falsifiedBy: study.falsifiedBy,
    stoppedBy: study.stoppedBy,
    claimsPermitted: false,
    implementationJustified: false,
    activationAuthorized: false,
  };
}
