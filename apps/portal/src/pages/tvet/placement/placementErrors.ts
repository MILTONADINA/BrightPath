/**
 * Typed refusal mapping for the placement detail screen. Clients discriminate
 * by the registered `error.code`, never by HTTP status (features/README.md
 * cross-spec convention); status is used only when no code is present.
 *
 * Spec working labels vs. registry codes (backend/src/common/errors/error-codes.ts):
 * - spec `PLACEMENT.EVIDENCE.GAP`  -> registry `PLACEMENT.EVIDENCE.MISSING`
 * - spec `PLACEMENT.AUTHORITY.REVOKED` is not registered; a start refused by
 *   revalidation answers `PLACEMENT.EVIDENCE.MISSING` and marks the placement
 *   `under_review`. Both labels are accepted here so either form renders the
 *   same state (OQ-92-PD-2 in notes.md).
 */
import { evidenceGapsFromDetails, type PlacementEvidenceGap } from '@/lib/api/tvet/placement-detail';

export type PlacementErrorKind =
  | 'evidence_gap'
  | 'evidence_stale'
  | 'conflicted'
  | 'under_review'
  | 'stale'
  | 'schema_mismatch'
  | 'schema_unconfigured'
  | 'plan_unconfigured'
  | 'outcome_exists'
  | 'outcome_rule_unmet'
  | 'result_blocked'
  | 'appeal_blocked'
  | 'denied'
  | 'disabled'
  | 'not_found'
  | 'invalid'
  | 'indeterminate';

export interface SchemaMismatchDetails {
  missing_components: string[];
  unknown_components: string[];
  duplicate_components: string[];
  invalid_outcomes: string[];
  required: { component_key: string; required_roles: string[] }[];
}

export interface PlacementError {
  kind: PlacementErrorKind;
  code: string | null;
  status: number | null;
  message: string;
  gaps: PlacementEvidenceGap[] | null;
  mismatch: SchemaMismatchDetails | null;
  /** True when the outcome is unknown and the same intent should be retried. */
  retrySameIntent: boolean;
}

const CODE_KIND: Record<string, PlacementErrorKind> = {
  'PLACEMENT.EVIDENCE.MISSING': 'evidence_gap',
  'PLACEMENT.EVIDENCE.GAP': 'evidence_gap',
  'PLACEMENT.EVIDENCE.STALE': 'evidence_stale',
  'PLACEMENT.ACTOR.CONFLICTED': 'conflicted',
  'PLACEMENT.AUTHORITY.REVOKED': 'under_review',
  'PLACEMENT.SITE.SUSPENDED': 'under_review',
  'WORKFLOW.VERSION.STALE': 'stale',
  'PLACEMENT.SCHEMA.MISMATCH': 'schema_mismatch',
  'PLACEMENT.SCHEMA.UNCONFIGURED': 'schema_unconfigured',
  'PLACEMENT.PLAN.UNCONFIGURED': 'plan_unconfigured',
  'PLACEMENT.OUTCOME.EXISTS': 'outcome_exists',
  'PLACEMENT.OUTCOME.RULE_UNMET': 'outcome_rule_unmet',
  'PLACEMENT.OUTCOME.REQUIRED': 'invalid',
  'PLACEMENT.RESULT.ALREADY_PUBLISHED': 'result_blocked',
  'PLACEMENT.RESULT.OUTCOME_SUPERSEDED': 'result_blocked',
  'PLACEMENT.RESULT.APPEAL_PENDING': 'result_blocked',
  'PLACEMENT.APPEAL.POLICY_UNCONFIGURED': 'appeal_blocked',
  'PLACEMENT.APPEAL.WINDOW_CLOSED': 'appeal_blocked',
  'PLACEMENT.APPEAL.EXISTS': 'appeal_blocked',
  'PLACEMENT.APPEAL.NOT_OPEN': 'appeal_blocked',
  'PLACEMENT.CAPABILITY.UNGRANTED': 'denied',
  FORBIDDEN: 'denied',
  RELEASE_AUTHORITY_UNAVAILABLE: 'disabled',
  'RELEASE.OPERATION.DISABLED': 'disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'disabled',
  NOT_FOUND: 'not_found',
  'VALIDATION.FAILED': 'invalid',
  BAD_REQUEST: 'invalid',
};

/** Plain-language copy per state: what happened and what to do next. */
export const PLACEMENT_ERROR_COPY: Record<PlacementErrorKind, string> = {
  evidence_gap: 'Some site or plan evidence is missing or not current. Add the items listed in the evidence checklist to continue.',
  evidence_stale: 'Evidence changed since you loaded this placement. Reload and review it again.',
  conflicted: 'You have a declared conflict for this placement, or you proposed it, so you cannot approve it. Another authorized approver must decide.',
  under_review: 'This placement is under review: its site or plan authority is no longer current. Nothing was started. Restore current evidence, then try again.',
  stale: 'This placement changed since you loaded it. Reload to see the current version, then try again.',
  schema_mismatch: 'The submission does not match the approved assessment schema. Nothing was recorded.',
  schema_unconfigured: 'No approved assessment schema is published for this programme, so assessments cannot be recorded yet.',
  plan_unconfigured: 'The plan has no published duration, attendance or evidence obligations, so it cannot start.',
  outcome_exists: 'An outcome already exists for this placement. A change must go through an appeal.',
  outcome_rule_unmet: 'Completion is not supported by the approved assessment rule. Choose another outcome or record the missing assessments.',
  result_blocked: 'The result cannot be published now. Reload to see the latest outcome and appeal state.',
  appeal_blocked: 'The appeal cannot proceed now. Reload to see its current state.',
  denied: 'You do not have permission for this action.',
  disabled: 'This action is not enabled for your school yet.',
  not_found: 'This placement was not found, or you do not have access to it.',
  invalid: 'Some fields are not valid. Check them and try again.',
  indeterminate: 'We could not confirm whether this was saved. Try again: a repeat of the same action will not create a duplicate.',
};

function asMismatch(details: unknown): SchemaMismatchDetails | null {
  if (!details || typeof details !== 'object') return null;
  const d = details as Partial<SchemaMismatchDetails>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  return {
    missing_components: list(d.missing_components),
    unknown_components: list(d.unknown_components),
    duplicate_components: list(d.duplicate_components),
    invalid_outcomes: list(d.invalid_outcomes),
    required: Array.isArray(d.required)
      ? d.required.map((r) => ({ component_key: String(r?.component_key ?? ''), required_roles: list(r?.required_roles) }))
      : [],
  };
}

export function classifyPlacementError(error: unknown): PlacementError {
  const response = (error as { response?: { status?: number; data?: unknown } } | null)?.response;
  const status = typeof response?.status === 'number' ? response.status : null;
  const envelope = (response?.data as { error?: { code?: unknown; details?: unknown } } | undefined)?.error;
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const details = envelope?.details;

  let kind: PlacementErrorKind | undefined = code ? CODE_KIND[code] : undefined;
  if (!kind && status !== null) {
    if (status === 401 || status === 403) kind = 'denied';
    else if (status === 404) kind = 'not_found';
    else if (status === 400 || status === 422) kind = 'invalid';
  }
  // No response, a timeout or a 5xx: the effect may or may not have committed.
  if (!kind) kind = 'indeterminate';

  return {
    kind,
    code,
    status,
    message: PLACEMENT_ERROR_COPY[kind],
    gaps: kind === 'evidence_gap' ? evidenceGapsFromDetails(details) : null,
    mismatch: kind === 'schema_mismatch' ? asMismatch(details) : null,
    retrySameIntent: kind === 'indeterminate',
  };
}
