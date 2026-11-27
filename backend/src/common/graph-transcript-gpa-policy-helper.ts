/**
 * BPB-TRANSCRIPT-GPA D2 - policy-input and target-contract boundary (non-activating).
 *
 * One pure verdict function per accepted requirement BP-BLUEPRINT-0579..0591 and
 * 0594 (features/feature-90-transcript-gpa.md, acceptance anchor table). Each
 * verdict composes the EXISTING grades helpers; nothing here re-implements a
 * band lookup, a GPA rule, a content address, a minimization, a signature check,
 * a label rule or a recognition rule. Where a domain helper throws, the verdict
 * converts the throw into a typed refusal so a caller never has to guess.
 *
 * Deliberately has NO I/O: no Prisma client, no Nest provider, no clock (callers
 * pass `now`), no network. It enables no route, navigation item, SDK operation or
 * job and grants no authority by itself; services in backend/src/grades gather
 * tenant- and school-scoped facts and ask this module for the verdict. Role
 * labels, rank and wildcards never create authority here.
 *
 * Every refusal code is the working label already used by the domain helper or
 * service it mirrors; registering them in error-codes.ts belongs to feature 53.
 */
import { Prisma } from '@prisma/client';
import {
  GradingScaleError,
  assertScaleActivatable,
  bandForInput,
  roundForBanding,
  type GradingScaleSpec,
} from '../grades/grading-scale-intervals.helper';
import {
  GpaRuleError,
  assertGpaRuleComplete,
  type GpaRuleElement,
  type GpaRuleVersion,
} from '../grades/gpa-rule-completeness.helper';
import {
  applyGpaRule,
  type GpaRuleSourceRow,
  type GpaSummary,
} from '../grades/gpa-rule-apply.helper';
import {
  freezeSourceRows,
  gpaContentAddress,
  type GpaFrozenSourceRow,
} from '../grades/gpa-projection.helper';
import type { GradeRange } from '../grades/grades-scale.helper';
import {
  TranscriptMinimizationError,
  minimizeTranscriptDocument,
  type ApprovedIssuerSchema,
  type MinimizedTranscript,
} from '../grades/transcript-minimization.helper';
import {
  digestOf,
  verifyEd25519Signature,
  TRANSCRIPT_MAX_DOCUMENT_BYTES,
} from '../grades/transcript-signature.helper';
import {
  deriveKeyState,
  type IssuerKeyEventRow,
  type IssuerKeyState,
} from '../grades/transcript-issuer-key-state.helper';
import {
  TranscriptLabelError,
  labelTranscript,
  type TranscriptLabelInput,
  type TranscriptLabels,
} from '../grades/transcript-labels.helper';
import {
  buildTranscriptDeliveryRecord,
  type TranscriptDeliveryInput,
  type TranscriptDeliveryRecord,
} from '../grades/transcript-delivery-record.helper';
import {
  decideRecognitionFields,
  type AwardDecisionRecord,
  type IssuerDisclosurePolicy,
  type RecognitionDecision,
} from '../grades/recognition-disclosure.helper';
import { awardProjectionOutcome } from '../grades/award-projection.helper';
import {
  operationReadiness,
  type OperationReadiness,
  type TenantAuthorityConfig,
  type TranscriptOperation,
} from '../grades/transcript-authority-readiness.helper';
import {
  NO_DECISION,
  STANDING_CODES,
  type StandingCode,
} from '../grades/academic-standing-decision.helper';
import {
  admitFiling,
  reviewerConflicts,
  type AppealAdmission,
  type AppealFilingFacts,
} from '../grades/academic-standing-appeal.helper';
import type { EvidenceCase } from '../grades/transcript-activation-evidence.helper';

// --------------------------------------------------------------- vocabulary

export type Refusal<C extends string = string> = {
  readonly ok: false;
  readonly code: C;
  readonly detail: string;
};
const refuse = <C extends string>(code: C, detail: string): Refusal<C> => ({
  ok: false,
  code,
  detail,
});

/** Accepted requirements this module answers for, in anchor-table order. */
export const TRANSCRIPT_GPA_REQUIREMENTS = [
  'BP-BLUEPRINT-0579-001',
  'BP-BLUEPRINT-0580-001',
  'BP-BLUEPRINT-0581-001',
  'BP-BLUEPRINT-0582-001',
  'BP-BLUEPRINT-0583-001',
  'BP-BLUEPRINT-0584-001',
  'BP-BLUEPRINT-0585-001',
  'BP-BLUEPRINT-0586-001',
  'BP-BLUEPRINT-0587-001',
  'BP-BLUEPRINT-0588-001',
  'BP-BLUEPRINT-0589-001',
  'BP-BLUEPRINT-0590-001',
  'BP-BLUEPRINT-0591-001',
  'BP-BLUEPRINT-0594-001',
] as const;

// ------------------------------------------------- 0579 (US-90.1, FR-001)

export const TRANSCRIPT_OPERATIONS: readonly TranscriptOperation[] = [
  'grade_mapping',
  'gpa',
  'official_transcript',
  'fee',
];

export interface AuthorityVerdict {
  answers: Record<TranscriptOperation, OperationReadiness>;
  /**
   * What this module would infer for an unconfigured institution: always null.
   * There is no 4.0 scale, no 0-100 range, no letter table and no fee default.
   */
  inferred: { scale: null; fee: null };
  /** Official authority exists only when the official operation is ready. */
  official_transcript_authority: boolean;
}

/** BP-BLUEPRINT-0579: each operation answers from configured authority only. */
export function decideTranscriptAuthority(
  config: TenantAuthorityConfig,
): AuthorityVerdict {
  const answers = Object.fromEntries(
    TRANSCRIPT_OPERATIONS.map((op) => [op, operationReadiness(op, config)]),
  ) as Record<TranscriptOperation, OperationReadiness>;
  return {
    answers,
    inferred: { scale: null, fee: null },
    official_transcript_authority:
      answers.official_transcript.status === 'ready',
  };
}

// ------------------------------------------- 0580 (US-90.2, FR-003/FR-004)

export type ScaleRefusalCode =
  | 'GRADING.SCALE.GAP'
  | 'GRADING.SCALE.OVERLAP'
  | 'GRADING.UNIT.UNKNOWN'
  | 'GRADING.SCALE.INVALID'
  | 'GRADING.SCALE.NOT_CONFIGURED';

const scaleRefusal = (error: unknown): Refusal<ScaleRefusalCode> => {
  if (error instanceof GradingScaleError) {
    return refuse(error.code, error.firstFailingInput ?? error.message);
  }
  throw error;
};

/**
 * A declared rounding is the only pre-banding change allowed, and it must be
 * stated exactly (stage, places, mode). Anything else is an implicit change.
 */
function declaredRoundingIsExplicit(spec: GradingScaleSpec): boolean {
  const rounding = spec.rounding;
  if (rounding === null || rounding === undefined) return true;
  return (
    rounding.stage === 'before_banding' &&
    rounding.mode === 'half_up' &&
    Number.isInteger(rounding.places) &&
    rounding.places >= 0 &&
    rounding.places <= spec.resolution_places
  );
}

/** BP-BLUEPRINT-0580: activation accepts no gap, overlap or implicit pre-rounding. */
export function decideScaleActivation(
  spec: GradingScaleSpec | null | undefined,
): { ok: true } | Refusal<ScaleRefusalCode> {
  if (!spec) {
    return refuse('GRADING.SCALE.NOT_CONFIGURED', 'no grading scale version');
  }
  if (!declaredRoundingIsExplicit(spec)) {
    return refuse(
      'GRADING.SCALE.INVALID',
      'pre-banding rounding must declare stage, mode and places within resolution',
    );
  }
  try {
    assertScaleActivatable(spec);
    return { ok: true };
  } catch (error) {
    return scaleRefusal(error);
  }
}

export interface BandVerdict {
  ok: true;
  label: string;
  points: string;
  /** The value actually banded: the input unchanged unless rounding was declared. */
  banded_value: string;
}

/** Band one input under the declared unit and rounding stage only. */
export function decideBand(
  spec: GradingScaleSpec,
  input: { value: string; unit: string },
): BandVerdict | Refusal<ScaleRefusalCode> {
  try {
    const band = bandForInput(spec, input);
    return {
      ok: true,
      label: band.label,
      points: band.points,
      banded_value: roundForBanding(
        spec,
        new Prisma.Decimal(input.value),
      ).toFixed(),
    };
  } catch (error) {
    return scaleRefusal(error);
  }
}

// ------------------------------------------- 0581 (US-90.3, FR-005/FR-006)

export interface ScaleVersionRef {
  id: string;
  version_no: number;
  spec: GradingScaleSpec;
}

/** One immutable mapping version with its provenance. */
export interface ResultMappingRecord {
  readonly result_id: string;
  readonly version_no: number;
  readonly scale_version_id: string;
  readonly scale_version_no: number;
  readonly unit: string;
  readonly source_value: string;
  readonly banded_value: string;
  readonly label: string;
  readonly points: string;
  readonly rounding_applied: GradingScaleSpec['rounding'] | null;
  readonly supersedes: number | null;
  readonly mapped_by: string;
}

export type MappingRefusalCode =
  | ScaleRefusalCode
  | 'RESULT.NOT_PUBLISHED'
  | 'GRADING.SCALE.STALE'
  | 'RESULT.MAPPING.CLIENT_VALUE_REFUSED'
  | 'RESULT.MAPPING.ACTOR_REQUIRED';

export interface MappingRequest {
  result: {
    id: string;
    state: 'draft' | 'published';
    value: string;
    unit: string;
  };
  scaleInForce: ScaleVersionRef | null;
  /** The scale the caller believed was in force; a mismatch is stale. */
  expectedScaleVersionId?: string | null;
  /** A label or points the client supplied. Always refused: the server derives them. */
  clientSuppliedMapping?: { label?: string; points?: string } | null;
  history: readonly ResultMappingRecord[];
  actorId: string;
}

export type MappingVerdict =
  | {
      ok: true;
      outcome: 'appended' | 'unchanged';
      record: ResultMappingRecord;
      /** Full history: prior records are the same frozen objects, never rewritten. */
      history: readonly ResultMappingRecord[];
    }
  | Refusal<MappingRefusalCode>;

/**
 * BP-BLUEPRINT-0581: map a published result under the scale in force, keep every
 * earlier mapping and its provenance unchanged, refuse unknown units, drafts,
 * stale scale references and client-supplied values. A correction (new scale or
 * new source value) appends an attributable version that supersedes the latest.
 */
export function decideResultMapping(req: MappingRequest): MappingVerdict {
  if (!req.actorId.trim()) {
    return refuse('RESULT.MAPPING.ACTOR_REQUIRED', 'a mapping is attributable');
  }
  if (req.clientSuppliedMapping) {
    return refuse(
      'RESULT.MAPPING.CLIENT_VALUE_REFUSED',
      'label and points are derived by the server',
    );
  }
  if (req.result.state !== 'published') {
    return refuse('RESULT.NOT_PUBLISHED', 'only a published result is mapped');
  }
  const scale = req.scaleInForce;
  if (!scale) {
    return refuse('GRADING.SCALE.NOT_CONFIGURED', 'no grading scale in force');
  }
  if (req.expectedScaleVersionId && req.expectedScaleVersionId !== scale.id) {
    return refuse('GRADING.SCALE.STALE', scale.id);
  }
  const band = decideBand(scale.spec, {
    value: req.result.value,
    unit: req.result.unit,
  });
  if (!band.ok) return band;
  const own = req.history.filter((m) => m.result_id === req.result.id);
  const latest = own.reduce<ResultMappingRecord | null>(
    (acc, m) => (!acc || m.version_no > acc.version_no ? m : acc),
    null,
  );
  if (
    latest &&
    latest.scale_version_id === scale.id &&
    new Prisma.Decimal(latest.source_value).equals(
      new Prisma.Decimal(req.result.value),
    )
  ) {
    return {
      ok: true,
      outcome: 'unchanged',
      record: latest,
      history: req.history,
    };
  }
  const record: ResultMappingRecord = Object.freeze({
    result_id: req.result.id,
    version_no: (latest?.version_no ?? 0) + 1,
    scale_version_id: scale.id,
    scale_version_no: scale.version_no,
    unit: req.result.unit,
    source_value: req.result.value,
    banded_value: band.banded_value,
    label: band.label,
    points: band.points,
    rounding_applied: scale.spec.rounding ?? null,
    supersedes: latest?.version_no ?? null,
    mapped_by: req.actorId,
  });
  return {
    ok: true,
    outcome: 'appended',
    record,
    history: Object.freeze([...req.history, record]),
  };
}

// ------------------------------------------- 0582 (US-90.4, FR-007/FR-008)

export type GpaRefusalCode =
  | 'GPA.RULE.MISSING'
  | 'GPA.RULE.INCOMPLETE'
  | 'GPA.RULE.INVALID_VALUE'
  | 'GRADING.SCALE.NOT_CONFIGURED'
  | 'GPA.SOURCE.UNMAPPED';

export type GpaVerdict =
  | {
      ok: true;
      rule_version_no: number;
      summary: GpaSummary;
      selected_ids: string[];
    }
  | (Refusal<GpaRefusalCode> & { missing: readonly GpaRuleElement[] });

/**
 * BP-BLUEPRINT-0582: a GPA runs only under a named, complete rule version and a
 * configured scale; a missing element or an unmapped letter refuses the whole
 * calculation (nothing is silently included or excluded).
 */
export function decideGpa(input: {
  rule: GpaRuleVersion | null | undefined;
  scale: GradeRange[] | null | undefined;
  rows: GpaRuleSourceRow[];
}): GpaVerdict {
  let rule: GpaRuleVersion;
  try {
    rule = assertGpaRuleComplete(input.rule);
  } catch (error) {
    if (!(error instanceof GpaRuleError)) throw error;
    return { ...refuse(error.code, error.message), missing: error.missing };
  }
  if (!input.scale || input.scale.length === 0) {
    return {
      ...refuse('GRADING.SCALE.NOT_CONFIGURED', 'no letter scale in force'),
      missing: [],
    };
  }
  const applied = applyGpaRule(
    input.rows,
    rule.treatments as Record<string, unknown>,
    input.scale,
  );
  const { unmapped } = freezeSourceRows(
    applied.selected,
    input.scale,
    rule.treatments.attempted_vs_earned,
  );
  if (unmapped.length > 0) {
    return {
      ...refuse('GPA.SOURCE.UNMAPPED', unmapped.join(', ')),
      missing: [],
    };
  }
  return {
    ok: true,
    rule_version_no: rule.version_no,
    summary: applied.summary,
    selected_ids: applied.selected.map((row) => row.id).sort(),
  };
}

// ------------------------------------------------- 0583 (US-90.5, FR-009)

export interface GpaProjectionCandidate {
  content_address: string;
  source: GpaFrozenSourceRow[];
}

/** BP-BLUEPRINT-0583: the content address of a frozen set under a rule. */
export function decideGpaProjectionAddress(input: {
  ruleVersionNo: number;
  rule: Record<string, unknown>;
  scale: GradeRange[];
  rows: GpaRuleSourceRow[];
}): GpaProjectionCandidate | Refusal<'GPA.SOURCE.UNMAPPED'> {
  const { frozen, unmapped } = freezeSourceRows(
    input.rows,
    input.scale,
    input.rule.attempted_vs_earned,
  );
  if (unmapped.length > 0) {
    return refuse('GPA.SOURCE.UNMAPPED', unmapped.join(', '));
  }
  return {
    content_address: gpaContentAddress({
      ruleVersionNo: input.ruleVersionNo,
      rule: input.rule,
      scale: input.scale,
      source: frozen,
    }),
    source: frozen,
  };
}

export interface StoredProjection {
  readonly id: string;
  readonly version_no: number;
  readonly content_address: string;
}

export type SupersessionPlan =
  | { ok: true; outcome: 'reuse'; projection: StoredProjection }
  | {
      ok: true;
      outcome: 'supersede';
      retained: StoredProjection | null;
      next_version_no: number;
      supersedes: string | null;
      content_address: string;
    }
  | Refusal<'GPA.PROJECTION.CONFLICT'>;

/**
 * Atomic supersession: the caller states which projection its snapshot was based
 * on. Same address -> reuse; base still current -> one linked new version that
 * retains the old identity; base moved (a concurrent correction won) -> explicit
 * conflict, never a mixed-source projection.
 */
export function decideProjectionSupersession(input: {
  current: StoredProjection | null;
  basedOnId: string | null;
  candidateAddress: string;
}): SupersessionPlan {
  const { current } = input;
  if (current && current.content_address === input.candidateAddress) {
    return { ok: true, outcome: 'reuse', projection: current };
  }
  if ((current?.id ?? null) !== input.basedOnId) {
    return refuse(
      'GPA.PROJECTION.CONFLICT',
      'the projection changed after this snapshot was captured',
    );
  }
  return {
    ok: true,
    outcome: 'supersede',
    retained: current,
    next_version_no: (current?.version_no ?? 0) + 1,
    supersedes: current?.id ?? null,
    content_address: input.candidateAddress,
  };
}

// ------------------------------------------------ 0584 (US-90.6, FR-011)

/** BP-BLUEPRINT-0584: only approved-schema fields reach the document. */
export function decideTranscriptMinimization(input: {
  source: Readonly<Record<string, unknown>>;
  approvedSchema: ApprovedIssuerSchema | null | undefined;
  requestedFields: readonly string[];
}):
  | ({ ok: true } & MinimizedTranscript)
  | Refusal<'TRANSCRIPT.ISSUER.NOT_CONFIGURED' | 'TRANSCRIPT.SCHEMA.INVALID'> {
  try {
    const minimized = minimizeTranscriptDocument({
      source: input.source as Record<string, unknown>,
      approvedSchema: input.approvedSchema,
      requestedFields: input.requestedFields,
    });
    return { ok: true, ...minimized };
  } catch (error) {
    if (!(error instanceof TranscriptMinimizationError)) throw error;
    return refuse(error.code, error.message);
  }
}

// ----------------------------------- 0585 / 0588 (US-90.7, US-90.10, FR-012/13)

/** The only approved issuer algorithm (transcript-issuer-key.service.ts). */
export const APPROVED_ISSUER_ALGORITHM = 'ed25519';

export interface RegisteredIssuerKey {
  issuer_id: string;
  key_version: number;
  algorithm: string;
  public_key_pem: string;
}

export interface VerificationClaim {
  /** The exact document bytes received. */
  bytes: Buffer;
  /** Signature over the bytes. A scanned seal image is NOT a signature: pass null. */
  signature: Buffer | null;
  issuer_id: string;
  algorithm: string;
  key_version: number;
  /** Present when the caller attached a seal image; never evidence of authenticity. */
  scanned_seal_image?: Buffer | null;
}

export type VerificationVerdict =
  | {
      ok: true;
      verified: true;
      issuer_id: string;
      key_version: number;
      key_state: Exclude<IssuerKeyState, 'revoked'>;
      digest: string;
    }
  | Refusal<'TRANSCRIPT.SIGNATURE.INVALID' | 'TRANSCRIPT.KEY.REVOKED'>;

/**
 * BP-BLUEPRINT-0585 / 0588: verification needs the registered key of the claimed
 * issuer and version, the approved algorithm and an Ed25519 signature over these
 * exact bytes. A scanned seal adds nothing. A superseded (rotated) key still
 * verifies the bytes it signed; a revoked key never does. Inputs are not mutated.
 */
export function decideOfficialVerification(
  claim: VerificationClaim,
  registeredKeys: readonly RegisteredIssuerKey[],
  keyEvents: readonly IssuerKeyEventRow[],
): VerificationVerdict {
  const invalid = () =>
    refuse(
      'TRANSCRIPT.SIGNATURE.INVALID',
      'the document does not verify against the claimed issuer authority',
    );
  if (
    claim.bytes.length === 0 ||
    claim.bytes.length > TRANSCRIPT_MAX_DOCUMENT_BYTES ||
    !claim.signature
  ) {
    return invalid();
  }
  const key = registeredKeys.find(
    (k) =>
      k.issuer_id === claim.issuer_id && k.key_version === claim.key_version,
  );
  if (
    !key ||
    key.algorithm !== claim.algorithm ||
    key.algorithm !== APPROVED_ISSUER_ALGORITHM
  ) {
    return invalid();
  }
  const state = deriveKeyState([...keyEvents], claim.key_version);
  if (state === 'revoked') {
    return refuse(
      'TRANSCRIPT.KEY.REVOKED',
      'the signing key version is revoked',
    );
  }
  if (
    !verifyEd25519Signature(claim.bytes, claim.signature, key.public_key_pem)
  ) {
    return invalid();
  }
  return {
    ok: true,
    verified: true,
    issuer_id: key.issuer_id,
    key_version: key.key_version,
    key_state: state,
    digest: digestOf(claim.bytes),
  };
}

export interface IssuanceLineage {
  readonly id: string;
  readonly supersedes: string | null;
}

/** BP-BLUEPRINT-0588: an issuance is current unless a later issuance supersedes it. */
export function decideIssuanceSupersession(
  issuanceId: string,
  lineage: readonly IssuanceLineage[],
): { status: 'current' } | { status: 'superseded'; superseded_by: string } {
  const next = lineage.find((row) => row.supersedes === issuanceId);
  return next
    ? { status: 'superseded', superseded_by: next.id }
    : { status: 'current' };
}

// ------------------------------------------------ 0586 (US-90.8, FR-014)

export type LabelRefusalCode = TranscriptLabelError['code'];

/** BP-BLUEPRINT-0586: scope and authenticity are labelled independently. */
export function decideTranscriptLabels(
  input: TranscriptLabelInput,
): ({ ok: true } & TranscriptLabels) | Refusal<LabelRefusalCode> {
  try {
    return { ok: true, ...labelTranscript(input) };
  } catch (error) {
    if (!(error instanceof TranscriptLabelError)) throw error;
    return refuse(error.code, error.message);
  }
}

// ------------------------------------------ 0587 (US-90.9, FR-016/FR-017)

export interface DisclosureGrantFact {
  purpose_code: string;
  recipient_id: string;
  status: 'granted' | 'withdrawn' | 'refused';
  recorded_at: Date;
}

export interface DisclosureSelectionFact {
  purpose_code: string;
  recipient_id: string;
  selected_at: Date;
}

/**
 * BP-BLUEPRINT-0587: the pure mirror of transcript-disclosure-authority.helper.ts.
 * The delivery must match the latest selection (a substituted recipient must be
 * re-selected) and the latest grant for that exact purpose AND recipient must be
 * `granted`. A purpose alone, or a grant for another recipient, authorizes nothing.
 */
export function decideDisclosure(input: {
  purpose_code: string;
  recipient_id: string;
  selections: readonly DisclosureSelectionFact[];
  grants: readonly DisclosureGrantFact[];
}):
  | { ok: true; authorizes: 'delivery_only' }
  | Refusal<'DISCLOSURE.RESELECTION_REQUIRED' | 'DISCLOSURE.NOT_AUTHORIZED'> {
  const latestBy = <T>(rows: readonly T[], at: (row: T) => Date): T | null =>
    rows.reduce<T | null>(
      (acc, row) => (!acc || at(row) > at(acc) ? row : acc),
      null,
    );
  const selection = latestBy(input.selections, (s) => s.selected_at);
  if (
    !selection ||
    selection.purpose_code !== input.purpose_code ||
    selection.recipient_id !== input.recipient_id
  ) {
    return refuse(
      'DISCLOSURE.RESELECTION_REQUIRED',
      'the purpose or recipient was not selected for this request',
    );
  }
  const grant = latestBy(
    input.grants.filter(
      (g) =>
        g.purpose_code === input.purpose_code &&
        g.recipient_id === input.recipient_id,
    ),
    (g) => g.recorded_at,
  );
  if (!grant || grant.status !== 'granted') {
    return refuse(
      'DISCLOSURE.NOT_AUTHORIZED',
      'no current disclosure grant for this purpose and recipient',
    );
  }
  return { ok: true, authorizes: 'delivery_only' };
}

/** Delivery is recorded as delivery only (FR-017); acceptance needs authentic evidence. */
export function decideDeliveryClaim(
  input: TranscriptDeliveryInput,
): TranscriptDeliveryRecord {
  return buildTranscriptDeliveryRecord(input);
}

// ----------------------------------------------- 0589 (US-90.11, FR-021)

/**
 * BP-BLUEPRINT-0589: recognition is never derived from a GPA. The GPA argument is
 * accepted only to prove it is ignored: without a versioned approved award with
 * consent AND an issuer disclosure decision, nothing is published.
 */
export function decideRecognitionPublication(input: {
  gpa: number | null;
  award: AwardDecisionRecord | null;
  disclosurePolicy: IssuerDisclosurePolicy | null;
}): { published: string[]; public_name_published: false; reason: string } {
  if (!input.award) {
    return {
      published: [],
      public_name_published: false,
      reason: 'no_award_decision',
    };
  }
  const outcome = awardProjectionOutcome(input.award);
  if (!outcome.published) {
    return {
      published: [],
      public_name_published: false,
      reason: outcome.withheld_reason ?? 'withheld',
    };
  }
  const decision = decideRecognitionFields({
    awards: [input.award],
    policy: input.disclosurePolicy,
  });
  return {
    published: decision.published,
    public_name_published: false,
    reason:
      decision.published.length > 0
        ? 'approved_award_and_disclosure'
        : (decision.withheld[0]?.reason ?? 'withheld'),
  };
}

// ----------------------------------------- 0590 (US-90.12, FR-023/FR-024)

export interface StandingDecisionFacts {
  standing_code: string;
  decided_by: string;
  actor_authorized: boolean;
  reason: string;
  policy_ref: string;
  evidence_ref: string;
  notice_ref: string;
  appeal_deadline: Date;
}

export type StandingVerdict =
  | {
      ok: true;
      standing: StandingCode | typeof NO_DECISION;
      appealable: boolean;
    }
  | Refusal<
      | 'STANDING.DECISION.REQUIRED'
      | 'STANDING.ACTOR.UNAUTHORIZED'
      | 'STANDING.DECISION.INCOMPLETE'
      | 'STANDING.CODE.UNKNOWN'
    >;

/**
 * BP-BLUEPRINT-0590: standing comes only from a reasoned, appealable decision by
 * an authorized actor. A cached GPA is accepted only to prove it is ignored; an
 * automated demand without a decision is refused and the learner stays at
 * `no_decision` (no load reduction, no sample probation interval).
 */
export function decideStanding(input: {
  cachedGpa: number | null;
  automatedDemand: StandingCode | null;
  decision: StandingDecisionFacts | null;
}): StandingVerdict {
  const d = input.decision;
  if (!d) {
    return input.automatedDemand
      ? refuse(
          'STANDING.DECISION.REQUIRED',
          'standing is a reasoned decision, never imposed by automation',
        )
      : { ok: true, standing: NO_DECISION, appealable: false };
  }
  if (!d.actor_authorized || !d.decided_by.trim()) {
    return refuse('STANDING.ACTOR.UNAUTHORIZED', 'decider is not authorized');
  }
  if (!(STANDING_CODES as readonly string[]).includes(d.standing_code)) {
    return refuse('STANDING.CODE.UNKNOWN', d.standing_code);
  }
  const missing = (
    ['reason', 'policy_ref', 'evidence_ref', 'notice_ref'] as const
  ).filter((field) => !d[field].trim());
  if (missing.length > 0) {
    return refuse('STANDING.DECISION.INCOMPLETE', missing.join(', '));
  }
  return {
    ok: true,
    standing: d.standing_code as StandingCode,
    appealable: true,
  };
}

// ----------------------------------------------- 0591 (US-90.13, FR-025)

/**
 * BP-BLUEPRINT-0591: recognition fields reach the transcript only when the award
 * AND the issuer disclosure policy both permit. Any recognition key present in
 * the document but not published is removed; the private projection is untouched.
 */
export function decideTranscriptRecognition(input: {
  document: Readonly<Record<string, unknown>>;
  awards: readonly AwardDecisionRecord[];
  policy: IssuerDisclosurePolicy | null | undefined;
}): { document: Record<string, unknown>; decision: RecognitionDecision } {
  const decision = decideRecognitionFields({
    awards: input.awards,
    policy: input.policy,
  });
  const published = new Set(decision.published);
  const awardCodes = new Set(input.awards.map((a) => a.award_code));
  const document: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input.document)) {
    if (awardCodes.has(key) && !published.has(key)) continue;
    document[key] = value;
  }
  return { document, decision };
}

// ------------------------------------- 0594 (US-90.14, FR-026..FR-028)

/** Every evidence family that must pass, independently, before activation. */
export const ACTIVATION_EVIDENCE_FAMILIES = [
  'FR026.boundary.integer_and_decimal',
  'FR026.rounding.declared_stage_only',
  'FR026.credits.zero_or_missing',
  'FR026.scale.missing_or_withdrawn',
  'FR026.snapshot.replay_content_address',
  'FR026.snapshot.repeat_correction_race',
  'FR026.signing.historical_key_verifies',
  'FR026.signing.substitution_and_tamper_refused',
  'FR026.signing.revocation_and_supersession_state',
  'FR026.appeal.identity_conflict_and_publication_race',
] as const;

export interface ActivationVerdict {
  status: 'ready' | 'blocked';
  /** Families with no case, or whose case did not pass. */
  blocking: string[];
}

/**
 * BP-BLUEPRINT-0594: activation is ready only when each family has exactly one
 * case and that case passed. A missing, duplicated, failed or not-evidenced
 * family blocks; one family's pass never stands in for another.
 */
export function decideActivationReadiness(
  cases: readonly EvidenceCase[],
): ActivationVerdict {
  const blocking: string[] = [];
  for (const family of ACTIVATION_EVIDENCE_FAMILIES) {
    const own = cases.filter((c) => c.code === family);
    if (own.length !== 1 || own[0].status !== 'passed') blocking.push(family);
  }
  return { status: blocking.length === 0 ? 'ready' : 'blocked', blocking };
}

/**
 * Appeal admission (FR-028): only the current permitted identity, a recorded
 * exception and an unconflicted reviewer are admitted.
 */
export function decideAppealAdmission(input: {
  filing: AppealFilingFacts;
  /** The learner the decision under appeal concerns. */
  decisionStudentId: string;
  /** The learner the filer is currently permitted to act for. */
  filerPermittedStudentIds: readonly string[];
  reviewerId: string;
}):
  | AppealAdmission
  | Refusal<'APPEAL.IDENTITY.MISMATCH' | 'APPEAL.REVIEWER.CONFLICT'> {
  if (!input.filerPermittedStudentIds.includes(input.decisionStudentId)) {
    return refuse(
      'APPEAL.IDENTITY.MISMATCH',
      'the filer is not permitted for this decision',
    );
  }
  if (
    reviewerConflicts({
      reviewerId: input.reviewerId,
      filerId: input.filing.filerId,
      deciderId: input.filing.deciderId,
    })
  ) {
    return refuse('APPEAL.REVIEWER.CONFLICT', 'the reviewer is conflicted');
  }
  return admitFiling(input.filing);
}
