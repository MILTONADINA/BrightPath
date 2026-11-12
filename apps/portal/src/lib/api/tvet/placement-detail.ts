/**
 * Tvet API — placement detail (feature 92: US-92.1/2/3/5/6). Typed callers for
 * backend/src/tvet; request bodies mirror the class-validator DTOs exactly
 * (the ValidationPipe runs with forbidNonWhitelisted: an extra field is a 400).
 * Every mutation sends an `Idempotency-Key` equal to its body `intent_id` (or
 * a caller-held key), so a retry replays the stored decision; `base_version`
 * is sent wherever the DTO defines it.
 */
import { backendApi } from '@/lib/backend-api';

// --- Closed vocabularies (kept in step with backend helpers/DTOs) ----------

export const PLACEMENT_EVIDENCE_CLASSES = [
  'lawful_work_status',
  'safeguarding',
  'health_and_safety',
  'insurance',
  'accessibility',
  'effective_supervision',
  'data_ip_confidentiality',
  'complaints_and_emergency_contacts',
  'conflict_exploitation_controls',
] as const;
export type PlacementEvidenceClass = (typeof PLACEMENT_EVIDENCE_CLASSES)[number];
export type PlacementSubjectKind = 'site' | 'plan';
export const PLACEMENT_SUBJECT_KINDS: readonly PlacementSubjectKind[] = ['site', 'plan'];
export const PLACEMENT_OUTCOME_KINDS = ['completed', 'incomplete', 'suspended', 'terminated'] as const;
export type PlacementOutcomeKind = (typeof PLACEMENT_OUTCOME_KINDS)[number];
export type PlacementResultProjectionState = 'none' | 'outcome_unpublished' | 'appeal_pending' | 'published';
export type PlacementAppealDecision = 'upheld' | 'varied';

// --- Wire types -------------------------------------------------------------

/** One gap as returned in `details.gaps` of a PLACEMENT.EVIDENCE.MISSING refusal. */
export interface PlacementEvidenceGap {
  subject_kind: PlacementSubjectKind;
  evidence_class: PlacementEvidenceClass;
  reason: 'missing' | 'expired' | 'not_yet_valid' | 'no_site_linked';
  owner_user_id: string | null;
  owner_role: string | null;
}

/** GET /tvet/attachments/:id/evidence-gaps item (FR-002). No Expiring: no requirement defines a window. */
export interface PlacementEvidenceItem {
  subject_kind: PlacementSubjectKind; evidence_class: PlacementEvidenceClass; status: 'current' | 'expired' | 'missing';
  gap_reason: PlacementEvidenceGap['reason'] | null; version: number | null; owner_user_id: string | null;
  owner_role: string | null; valid_from: string | null; valid_until: string | null;
}

export interface PlacementEvidenceGapsRead {
  placement_id: string; required: boolean; evaluated_at: string; blocking_count: number; versions: Record<string, number>; items: PlacementEvidenceItem[];
}

export interface PlacementLogEntryRef { id: string; entry_date: string; week_number?: number | null; activities_description: string }

/** GET /tvet/attachments/:id (industry_attachments row + includes). */
export interface PlacementRecord {
  id: string;
  status: string | null;
  company_name: string;
  start_date: string;
  end_date: string;
  placement_version?: number | null;
  under_review?: boolean | null;
  site_partner_id?: string | null;
  requirement_version?: number | null;
  approval_date?: string | null;
  students?: { id: string; first_name: string; last_name: string } | null;
  attachment_logbooks?: PlacementLogEntryRef[] | null;
}

export interface PlacementApprovalDecision {
  id: string; placement_id: string; intent_id: string; base_version: number;
  actor_id: string; reason: string; evidence_versions: Record<string, number>; created_at: string;
}

export interface PlacementStartRecord {
  id: string; placement_id: string; intent_id: string; obligations_version: number;
  duration_days: number; attendance_min_percent: number; log_frequency_days: number;
  min_evidence_items: number; evidence_obligations: string[];
}

export interface RecordPlacementEvidenceInput {
  subject_kind: PlacementSubjectKind; subject_id: string; evidence_class: PlacementEvidenceClass;
  /** Next version for this subject and class (current + 1). */
  version: number;
  owner_user_id?: string;
  owner_role?: string;
  valid_from: string;
  valid_until: string;
  digest: string;
}

export interface AssessmentRequirementComponent {
  component_key: string;
  label: string;
  scale_kind: 'categorical' | 'numeric';
  scale_values: string[] | null;
  /** Decimal strings: never coerced to number for display or comparison. */
  scale_min: string | null;
  scale_max: string | null;
  passing_values: string[] | null;
  passing_min: string | null;
  weight_percent: string | null;
  required_roles: string[];
}

export interface AssessmentRequirements { schema_version: number; accreditor_ref: string; components: AssessmentRequirementComponent[] }

export interface AssessmentSubmissionInput {
  intent_id: string; schema_version: number; role: string; outcomes: { component_key: string; outcome: string }[];
}

export interface AssessmentComponentOutcome {
  id: string; component_key: string; role: string; outcome: string; schema_version: number; created_at: string;
}

export interface AssessmentSubmissionResult { schema_version: number; outcomes: AssessmentComponentOutcome[] }

export interface OutcomeEvidenceRef { kind: 'log_entry' | 'assessment_component'; id: string }

export interface RecordOutcomeInput {
  intent_id: string; base_version: number; outcome_kind: PlacementOutcomeKind; reason: string; evidence_refs: OutcomeEvidenceRef[];
}

export interface PlacementOutcomeRecord {
  id: string; placement_id: string; outcome_kind: PlacementOutcomeKind; base_version: number;
  reason: string; evidence_refs: OutcomeEvidenceRef[]; supersedes: string | null; created_at: string;
}

export interface PlacementResultVersion {
  id: string; placement_id: string; version_no: number; outcome_id: string; outcome_kind: PlacementOutcomeKind;
  basis: 'publication' | 'appeal_resolution'; appeal_id: string | null; appeal_decision: PlacementAppealDecision | null;
  reason: string; published_by: string; intent_id: string; supersedes: string | null; created_at: string;
}

export interface PlacementResultHistoryPage { items: PlacementResultVersion[]; next_before_version: number | null }
export interface PlacementResultProjection { state: PlacementResultProjectionState; result: PlacementResultVersion | null }
export interface PublishResultInput { intent_id: string; outcome_id: string; base_result_version: number; reason: string }
export interface OpenAppealInput { intent_id: string; result_version_id: string; grounds: string }

export interface ResolveAppealInput {
  intent_id: string; base_result_version: number; decision: PlacementAppealDecision;
  outcome_kind?: PlacementOutcomeKind | null; reason: string;
}

export interface PlacementAppealRecord {
  id: string; placement_id: string; result_version_id: string; grounds: string;
  opened_by: string; intent_id: string; created_at: string;
}

/** GET /tvet/attachments/:id/results/appeals item: pending while no result version names it. */
export interface PlacementAppealListItem extends PlacementAppealRecord { pending: boolean; resolved_by_version_id: string | null }
export interface PlacementKeysetPage<T> { data: T[]; next_cursor: string | null }

// --- Transport helpers ------------------------------------------------------

/** backendApi unwraps the {success,data} envelope; tolerate a wrapped shape. */
function unwrap<T>(data: unknown): T {
  if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
    return (data as { data: T }).data;
  }
  return data as T;
}

const keyed = (idempotencyKey: string) => ({ headers: { 'Idempotency-Key': idempotencyKey } });
const base = (id: string) => `/tvet/attachments/${encodeURIComponent(id)}`;

// --- Reads ------------------------------------------------------------------

export async function fetchPlacement(id: string): Promise<PlacementRecord> {
  const { data } = await backendApi.get(base(id));
  return unwrap<PlacementRecord>(data);
}

export async function fetchAssessmentRequirements(id: string): Promise<AssessmentRequirements> {
  const { data } = await backendApi.get(`${base(id)}/assessment-requirements`);
  return unwrap<AssessmentRequirements>(data);
}

/** Newest-first immutable result versions; page size is bounded to 1..100. */
export async function fetchResultHistory(
  id: string,
  page: { limit?: number; beforeVersion?: number } = {},
): Promise<PlacementResultHistoryPage> {
  const limit = Math.min(Math.max(page.limit ?? 25, 1), 100);
  const params: Record<string, number> = { limit };
  if (page.beforeVersion !== undefined) params.before_version = page.beforeVersion;
  const { data } = await backendApi.get(`${base(id)}/results`, { params });
  return unwrap<PlacementResultHistoryPage>(data);
}

export async function fetchResultProjection(id: string): Promise<PlacementResultProjection> {
  const { data } = await backendApi.get(`${base(id)}/results/projection`);
  return unwrap<PlacementResultProjection>(data);
}

const pageParams = (page: { limit?: number; cursor?: string }) => ({
  limit: Math.min(Math.max(page.limit ?? 25, 1), 100),
  ...(page.cursor ? { cursor: page.cursor } : {}),
});

/** FR-002: the current evidence set, evaluated as approve/start evaluate it. */
export async function fetchEvidenceGaps(id: string): Promise<PlacementEvidenceGapsRead> {
  const { data } = await backendApi.get(`${base(id)}/evidence-gaps`);
  return unwrap<PlacementEvidenceGapsRead>(data);
}

/** FR-012: immutable outcome history, latest first, keyset-paged (<= 100). */
export async function fetchOutcomes(id: string, page: { limit?: number; cursor?: string } = {}) {
  const { data } = await backendApi.get(`${base(id)}/outcomes`, { params: pageParams(page) });
  return unwrap<PlacementKeysetPage<PlacementOutcomeRecord>>(data);
}

/** FR-013: appeals newest first, keyset-paged (<= 100), each with its pending state. */
export async function fetchAppeals(id: string, page: { limit?: number; cursor?: string } = {}) {
  const { data } = await backendApi.get(`${base(id)}/results/appeals`, { params: pageParams(page) });
  return unwrap<PlacementKeysetPage<PlacementAppealListItem>>(data);
}

/** Extracts `details.gaps` of a PLACEMENT.EVIDENCE.MISSING refusal on approve/start. */
export function evidenceGapsFromDetails(details: unknown): PlacementEvidenceGap[] | null {
  if (!details || typeof details !== 'object') return null;
  const gaps = (details as { gaps?: unknown }).gaps;
  if (!Array.isArray(gaps)) return null;
  return gaps.filter(
    (g): g is PlacementEvidenceGap =>
      !!g && typeof g === 'object' &&
      PLACEMENT_SUBJECT_KINDS.includes((g as PlacementEvidenceGap).subject_kind) &&
      (PLACEMENT_EVIDENCE_CLASSES as readonly string[]).includes((g as PlacementEvidenceGap).evidence_class),
  );
}

// --- Mutations --------------------------------------------------------------

/** POST /tvet/placement-evidence: the next append-only evidence version. */
export async function recordPlacementEvidence(input: RecordPlacementEvidenceInput, idempotencyKey: string) {
  const { data } = await backendApi.post('/tvet/placement-evidence', input, keyed(idempotencyKey));
  return unwrap<Record<string, unknown>>(data);
}

/** POST /tvet/attachments/:id/approve — one reasoned decision on the base version. */
export async function approvePlacement(
  id: string,
  input: { intent_id: string; base_version: number; reason: string; evidence_versions?: Record<string, number> },
) {
  const body = {
    intent_id: input.intent_id,
    base_version: input.base_version,
    reason: input.reason,
    ...(input.evidence_versions ? { evidence_versions: input.evidence_versions } : {}),
  };
  const { data } = await backendApi.post(`${base(id)}/approve`, body, keyed(input.intent_id));
  return unwrap<{ approval: PlacementApprovalDecision; attachment: PlacementRecord }>(data);
}

/**
 * POST /tvet/attachments/:id/start. StartAttachmentDto carries only
 * `intent_id`; the server compare-and-sets the placement version it read
 * itself, so sending base_version would be a 400 (see notes.md).
 */
export async function startPlacement(id: string, input: { intent_id: string }) {
  const { data } = await backendApi.post(`${base(id)}/start`, { intent_id: input.intent_id }, keyed(input.intent_id));
  return unwrap<PlacementStartRecord>(data);
}

export async function recordPlacementAssessment(id: string, input: AssessmentSubmissionInput) {
  const { data } = await backendApi.post(`${base(id)}/assessments`, input, keyed(input.intent_id));
  return unwrap<AssessmentSubmissionResult>(data);
}

export async function recordPlacementOutcome(id: string, input: RecordOutcomeInput) {
  const { data } = await backendApi.post(`${base(id)}/outcomes`, input, keyed(input.intent_id));
  return unwrap<PlacementOutcomeRecord>(data);
}

export async function publishPlacementResult(id: string, input: PublishResultInput) {
  const { data } = await backendApi.post(`${base(id)}/results`, input, keyed(input.intent_id));
  return unwrap<PlacementResultVersion>(data);
}

export async function openPlacementAppeal(id: string, input: OpenAppealInput) {
  const { data } = await backendApi.post(`${base(id)}/results/appeals`, input, keyed(input.intent_id));
  return unwrap<PlacementAppealRecord>(data);
}

export async function resolvePlacementAppeal(id: string, appealId: string, input: ResolveAppealInput) {
  const body: ResolveAppealInput = {
    intent_id: input.intent_id,
    base_result_version: input.base_result_version,
    decision: input.decision,
    reason: input.reason,
    ...(input.decision === 'varied' ? { outcome_kind: input.outcome_kind ?? null } : {}),
  };
  const path = `${base(id)}/results/appeals/${encodeURIComponent(appealId)}/resolve`;
  const { data } = await backendApi.post(path, body, keyed(input.intent_id));
  return unwrap<PlacementResultVersion>(data);
}
