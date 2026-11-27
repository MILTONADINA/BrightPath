/**
 * Progression calls of feature 22 (FR-009, FR-010, FR-013..FR-017; US-22.1..US-22.5).
 *
 * Thin typed wrapper over the portal client until the generated client carries these
 * operations. Tenant, school and actor are resolved by the server from the session, so no
 * scope id is ever sent. Every mutation carries the caller's `intent_id` (body and
 * `Idempotency-Key`); the caller reuses that id when it retries an unchanged request after
 * a lost response (FR-006). Nothing here queues, caches, stores or replays a request.
 * Decoders copy known keys only. Vocabularies mirror the backend DTO until regeneration.
 */
import { backendApi } from '../backendApi';

export const PROGRESSION_PAGE_DEFAULT = 25;
export const PROGRESSION_PAGE_MAX = 100;
/** A batch applies at most this many approved decisions (backend DTO bound). */
export const PROGRESSION_BATCH_MAX = 100;
export const PROGRESSION_EVIDENCE_MAX = 50;
export const PROGRESSION_REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;
export const PROGRESSION_COMPONENT_KEY_PATTERN = /^[a-z][a-z0-9_.-]{0,63}$/;
export const PROGRESSION_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PROGRESSION_LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const PROGRESSION_DECISION_KINDS = ['promote', 'repeat', 'graduate'] as const;
export type ProgressionDecisionKind = (typeof PROGRESSION_DECISION_KINDS)[number];
export const PROGRESSION_APPLY_MODES = ['immediate', 'batch'] as const;
export type ProgressionApplyMode = (typeof PROGRESSION_APPLY_MODES)[number];
export const PROGRESSION_EVIDENCE_STATES = ['approved', 'unpublished', 'contested', 'missing'] as const;
export type ProgressionEvidenceState = (typeof PROGRESSION_EVIDENCE_STATES)[number];
export const PROGRESSION_DECISION_STATUSES = ['effective', 'approved', 'pending_prerequisites'] as const;
export type ProgressionDecisionStatus = (typeof PROGRESSION_DECISION_STATUSES)[number];
export const PROGRESSION_CORRECTION_KINDS = ['correction', 'appeal_outcome'] as const;
export type ProgressionCorrectionKind = (typeof PROGRESSION_CORRECTION_KINDS)[number];
export const PROGRESSION_CORRECTION_OUTCOMES = ['upheld', 'revoked', 'amended'] as const;
export type ProgressionCorrectionOutcome = (typeof PROGRESSION_CORRECTION_OUTCOMES)[number];

export interface ProgressionEvidenceComponent { key: string; state: ProgressionEvidenceState; version_ref: string }
export interface ProgressionDecisionBody {
  kind: ProgressionDecisionKind;
  learner_id: string;
  source_membership_id: string;
  policy_version_id: string;
  evidence: { snapshot_ref: string; components: ProgressionEvidenceComponent[] };
  reason: string;
  /** School-local date, YYYY-MM-DD. */
  effective_from: string;
  /** Promote and repeat only; never sent for a graduation. */
  target_cohort_id?: string;
  notice_ref: string;
  appeal_ref: string;
  apply_mode: ProgressionApplyMode;
}
export interface ProgressionCorrectionBody {
  kind: ProgressionCorrectionKind; outcome: ProgressionCorrectionOutcome; reason: string; replacement_decision_id?: string;
}
export interface ProgressionReentryBody {
  learner_id: string; prior_membership_id: string; policy_version_id: string; target_cohort_id: string;
  effective_from: string; reason: string; notice_ref: string;
}
export interface ProgressionBatchItemBody { decision_id: string; item_intent_id: string }

/** Kind and status stay text so an unknown server value is shown, never guessed. */
export interface ProgressionDecision {
  id: string;
  learner_id: string;
  kind: string;
  status: string;
  policy_version_id: string;
  evidence_snapshot_ref: string;
  effective_from: string;
  target_cohort_id: string | null;
  source_membership_id: string | null;
  /** The membership this decision created; null until it takes effect. */
  effect_id: string | null;
  notice_ref: string;
  appeal_ref: string;
  /** Null when the server does not project the reason to this caller. */
  reason: string | null;
  created_at: string;
}
export interface ProgressionCorrection {
  id: string; decision_id: string; kind: string; outcome: string; replacement_decision_id: string | null; created_at: string;
}
export interface ProgressionReentry {
  id: string; learner_id: string; prior_membership_id: string; effect_id: string; effective_from: string; created_at: string;
}
export interface ProgressionMembership {
  id: string; status: string; closed_reason: string | null; effective_from: string; effective_to: string | null;
  prior_membership_id: string | null; origin: string | null;
}
export interface ProgressionHistory {
  memberships: ProgressionMembership[]; memberships_complete: boolean;
  decisions: ProgressionDecision[]; next_cursor: string | null; complete: boolean;
  corrections: ProgressionCorrection[]; corrections_complete: boolean;
}
export interface ProgressionPage<T> { data: T[]; next_cursor: string | null; complete: boolean }
export interface ProgressionBatchSummary { id: string; status: string; item_count: number; created_at: string }
/** `outcome` is `succeeded`, `failed`, or null when the item has not run. */
export interface ProgressionBatchItem {
  decision_id: string; item_intent_id: string; effect_id: string | null; outcome: string | null; outcome_reason: string | null;
}
export interface ProgressionBatch {
  id: string; status: string; items: ProgressionBatchItem[];
  counts: { succeeded: number; failed: number; not_applied: number }; invoices_created: number; // justified: invoices_created counts invoice records, not an amount
}
export interface ProgressionPageQuery { limit?: number; cursor?: string }
export interface ProgressionDecisionListQuery extends ProgressionPageQuery { kind?: ProgressionDecisionKind; status?: ProgressionDecisionStatus }

/** The response did not match the documented contract; nothing from it is shown. */
export class ProgressionContractError extends Error {
  constructor(field: string) {
    super(`Unexpected progression response (${field}).`);
    this.name = 'ProgressionContractError';
  }
}

type Wire = Record<string, unknown>;
function record(value: unknown, field: string): Wire {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new ProgressionContractError(field);
  return value as Wire;
}
function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0) throw new ProgressionContractError(field);
  return value;
}
const nullableText = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null);
const count = (value: unknown): number => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0);
function rows<T>(value: unknown, field: string, decode: (row: unknown) => T): T[] {
  if (!Array.isArray(value)) throw new ProgressionContractError(field);
  return value.map(decode);
}

function decodeDecision(value: unknown): ProgressionDecision {
  const wire = record(value, 'decision');
  return {
    id: text(wire.id, 'id'),
    learner_id: text(wire.learner_id, 'learner_id'),
    kind: text(wire.kind, 'kind'),
    status: text(wire.status, 'status'),
    policy_version_id: text(wire.policy_version_id, 'policy_version_id'),
    evidence_snapshot_ref: text(wire.evidence_snapshot_ref, 'evidence_snapshot_ref'),
    effective_from: text(wire.effective_from, 'effective_from'),
    target_cohort_id: nullableText(wire.target_cohort_id),
    source_membership_id: nullableText(wire.source_membership_id),
    effect_id: nullableText(wire.effect_id),
    notice_ref: text(wire.notice_ref, 'notice_ref'),
    appeal_ref: text(wire.appeal_ref, 'appeal_ref'),
    reason: nullableText(wire.reason),
    created_at: text(wire.created_at, 'created_at'),
  };
}
function decodeCorrection(value: unknown): ProgressionCorrection {
  const wire = record(value, 'correction');
  return {
    id: text(wire.id, 'id'), decision_id: text(wire.decision_id, 'decision_id'),
    kind: text(wire.kind, 'kind'), outcome: text(wire.outcome, 'outcome'),
    replacement_decision_id: nullableText(wire.replacement_decision_id), created_at: text(wire.created_at, 'created_at'),
  };
}
function decodeMembership(value: unknown): ProgressionMembership {
  const wire = record(value, 'membership');
  return {
    id: text(wire.id, 'id'), status: text(wire.status, 'status'), closed_reason: nullableText(wire.closed_reason),
    effective_from: text(wire.effective_from, 'effective_from'), effective_to: nullableText(wire.effective_to),
    prior_membership_id: nullableText(wire.prior_membership_id), origin: nullableText(wire.origin),
  };
}
function decodeBatchItem(value: unknown): ProgressionBatchItem {
  const wire = record(value, 'item');
  return {
    decision_id: text(wire.decision_id, 'decision_id'), item_intent_id: text(wire.item_intent_id, 'item_intent_id'),
    effect_id: nullableText(wire.effect_id), outcome: nullableText(wire.outcome), outcome_reason: nullableText(wire.outcome_reason),
  };
}
function decodeBatch(value: unknown): ProgressionBatch {
  const wire = record(value, 'batch');
  const counts = record(wire.counts, 'counts');
  return {
    id: text(wire.id, 'id'),
    status: text(wire.status, 'status'),
    items: rows(wire.items, 'items', decodeBatchItem),
    counts: { succeeded: count(counts.succeeded), failed: count(counts.failed), not_applied: count(counts.not_applied) },
    invoices_created: count(wire.invoices_created),
  };
}
function decodeBatchSummary(value: unknown): ProgressionBatchSummary {
  const wire = record(value, 'batch');
  return { id: text(wire.id, 'id'), status: text(wire.status, 'status'), item_count: count(wire.item_count), created_at: text(wire.created_at, 'created_at') };
}
/** Complete only when the server says so and offers no further page. */
function decodePage<T>(value: unknown, decode: (row: unknown) => T): ProgressionPage<T> {
  const wire = record(value, 'page');
  const next = nullableText(wire.next_cursor);
  return { data: rows(wire.data, 'data', decode), next_cursor: next, complete: wire.complete === true && next === null };
}
function pageParams(query: ProgressionPageQuery): Record<string, string | number> {
  const wanted = Number.isInteger(query.limit) ? (query.limit as number) : PROGRESSION_PAGE_DEFAULT;
  const params: Record<string, string | number> = { limit: Math.min(Math.max(wanted, 1), PROGRESSION_PAGE_MAX) };
  if (query.cursor) params.cursor = query.cursor;
  return params;
}
const seg = (value: string) => encodeURIComponent(value);

/** In-memory only (FR-006): never written to storage, IndexedDB or a service worker. */
export const newProgressionIntentId = (): string => crypto.randomUUID();

/** One user intent: pass the same `intentId` again when retrying an unchanged request. */
async function mutate(url: string, body: object, intentId: string): Promise<unknown> {
  const { data } = await backendApi.post<unknown>(url, { ...body, intent_id: intentId }, { headers: { 'Idempotency-Key': intentId } });
  return data;
}

/** The body is rebuilt field by field so no other property can travel (forbidNonWhitelisted). */
export async function recordProgressionDecision(body: ProgressionDecisionBody, intentId: string): Promise<ProgressionDecision> {
  const closed: ProgressionDecisionBody = {
    kind: body.kind,
    learner_id: body.learner_id,
    source_membership_id: body.source_membership_id,
    policy_version_id: body.policy_version_id,
    evidence: {
      snapshot_ref: body.evidence.snapshot_ref,
      components: body.evidence.components.map((c) => ({ key: c.key, state: c.state, version_ref: c.version_ref })),
    },
    reason: body.reason,
    effective_from: body.effective_from,
    notice_ref: body.notice_ref,
    appeal_ref: body.appeal_ref,
    apply_mode: body.apply_mode,
  };
  if (body.kind !== 'graduate' && body.target_cohort_id) closed.target_cohort_id = body.target_cohort_id;
  return decodeDecision(await mutate('/progression/decisions', closed, intentId));
}
export async function correctProgressionDecision(decisionId: string, body: ProgressionCorrectionBody, intentId: string): Promise<ProgressionCorrection> {
  const closed: ProgressionCorrectionBody = { kind: body.kind, outcome: body.outcome, reason: body.reason };
  if (body.replacement_decision_id) closed.replacement_decision_id = body.replacement_decision_id;
  return decodeCorrection(await mutate(`/progression/decisions/${seg(decisionId)}/corrections`, closed, intentId));
}
export async function recordProgressionReentry(body: ProgressionReentryBody, intentId: string): Promise<ProgressionReentry> {
  const closed: ProgressionReentryBody = {
    learner_id: body.learner_id, prior_membership_id: body.prior_membership_id, policy_version_id: body.policy_version_id,
    target_cohort_id: body.target_cohort_id, effective_from: body.effective_from, reason: body.reason, notice_ref: body.notice_ref,
  };
  const wire = record(await mutate('/progression/reentries', closed, intentId), 'reentry');
  return {
    id: text(wire.id, 'id'), learner_id: text(wire.learner_id, 'learner_id'),
    prior_membership_id: text(wire.prior_membership_id, 'prior_membership_id'), effect_id: text(wire.effect_id, 'effect_id'),
    effective_from: text(wire.effective_from, 'effective_from'), created_at: text(wire.created_at, 'created_at'),
  };
}
/** Only approved decisions are admitted by the server; no invoice option exists or is sent. */
export async function createProgressionBatch(items: ProgressionBatchItemBody[], intentId: string): Promise<ProgressionBatch> {
  const closed = items.map((item) => ({ decision_id: item.decision_id, item_intent_id: item.item_intent_id }));
  return decodeBatch(await mutate('/progression/batches', { items: closed }, intentId));
}
/** Re-runs only the items without an outcome, under the item identities the server stored. */
export async function resumeProgressionBatch(batchId: string, intentId: string): Promise<ProgressionBatch> {
  return decodeBatch(await mutate(`/progression/batches/${seg(batchId)}/resume`, {}, intentId));
}

/** One keyset page (at most 100 rows). The caller asks for the next page; nothing is cached. */
export async function listProgressionDecisions(query: ProgressionDecisionListQuery = {}): Promise<ProgressionPage<ProgressionDecision>> {
  const params = pageParams(query);
  if (query.kind) params.kind = query.kind;
  if (query.status) params.status = query.status;
  const { data } = await backendApi.get<unknown>('/progression/decisions', { params });
  return decodePage(data, decodeDecision);
}
export async function getLearnerProgressionHistory(learnerId: string, query: ProgressionPageQuery = {}): Promise<ProgressionHistory> {
  const { data } = await backendApi.get<unknown>(`/progression/learners/${seg(learnerId)}/history`, { params: pageParams(query) });
  const wire = record(data, 'history');
  const next = nullableText(wire.next_cursor);
  return {
    memberships: rows(wire.memberships, 'memberships', decodeMembership),
    memberships_complete: wire.memberships_complete === true,
    decisions: rows(wire.decisions, 'decisions', decodeDecision),
    corrections: rows(wire.corrections, 'corrections', decodeCorrection),
    corrections_complete: wire.corrections_complete === true,
    next_cursor: next,
    complete: wire.complete === true && next === null,
  };
}
export async function listProgressionBatches(query: ProgressionPageQuery = {}): Promise<ProgressionPage<ProgressionBatchSummary>> {
  const { data } = await backendApi.get<unknown>('/progression/batches', { params: pageParams(query) });
  return decodePage(data, decodeBatchSummary);
}
export async function getProgressionBatch(batchId: string): Promise<ProgressionBatch> {
  const { data } = await backendApi.get<unknown>(`/progression/batches/${seg(batchId)}`);
  return decodeBatch(data);
}
