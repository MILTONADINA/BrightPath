/**
 * LMS API - sequential unlocking (feature 67, FR-014, US-67.6).
 *
 * Access is computed only by the server from the versioned prerequisite graph
 * and authoritative completion evidence; the portal never derives it from
 * display order or a cached completion. Mutations carry the `Idempotency-Key`
 * header plus the same body `intent_id`. Saving a graph is compare-and-set on
 * `base_version` (the graph version the editor started from, 0 when none).
 */

import { backendApi } from '../backendApi';

/** Mirrors backend `LmsPrerequisiteEdge`: `module_id` requires `requires_module_id`. */
export interface LmsPrerequisiteEdge {
  module_id: string;
  requires_module_id: string;
}

/** Mirrors backend `LmsModuleUnlock`. */
export interface LmsModuleUnlock {
  module_id: string;
  unlocked: boolean;
  blocked_by: string[];
}

/** Mirrors backend `LmsUnlockStateView`. `graph_version` 0 means no graph is saved. */
export interface LmsUnlockStateView {
  course_id: string;
  graph_version: number;
  modules: LmsModuleUnlock[];
  /**
   * The exact unlocking capability ids the server grants the caller for this
   * course. A missing list grants nothing (deny by default).
   */
  viewer_capabilities?: string[];
}

/** Exact unlocking capability ids (backend lms-discussion.capabilities.ts). */
export const LMS_UNLOCKING_CAP = {
  GRAPH_WRITE: 'lms.unlocking.graph.write',
  STATE_READ: 'lms.unlocking.state.read',
  OVERRIDE: 'lms.unlocking.override',
} as const;

/** True only when the server listed the exact capability id. */
export function hasUnlockingCap(view: LmsUnlockStateView | undefined, cap: string): boolean {
  const listed = view?.viewer_capabilities;
  return Array.isArray(listed) && listed.includes(cap);
}

/**
 * GET /lms/courses/:id/prerequisites — the saved graph the editor starts from
 * (backend LmsUnlockingPrerequisitesResponseDto; `graph_version` 0 = none).
 */
export interface LmsPrerequisiteGraphView {
  graph_version: number;
  edges: LmsPrerequisiteEdge[];
}

/**
 * One retained override record (GET /lms/courses/:id/overrides; mirrors
 * backend LmsUnlockingOverrideRecordResponseDto). Returned only to callers the
 * server authorizes for override history.
 */
export interface LmsUnlockOverrideRecord {
  id: string;
  kind: LmsUnlockOverrideKind;
  module_id: string;
  learner_id: string | null;
  corrected_version: number;
  reason: string;
  actor_id: string;
  supersedes_id: string | null;
  created_at: string;
}

export interface LmsOverrideCursor {
  after_created_at: string;
  after_id: string;
}

export interface LmsOverrideHistoryPage {
  items: LmsUnlockOverrideRecord[];
  next_cursor: LmsOverrideCursor | null;
}

export const LMS_OVERRIDE_PAGE_SIZE = 25;

export interface LmsGraphSaveResult {
  graph_version: number;
  course_id: string;
}

export type LmsUnlockOverrideKind = 'prerequisite' | 'completion';

export interface LmsUnlockOverrideResult {
  override_id: string;
  supersedes_id: string | null;
}

/** Bounds mirrored from the backend DTOs; the backend still enforces them. */
export const LMS_GRAPH_EDGES_MAX = 500;
export const LMS_REASON_MAX = 500;

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

/** GET /lms/courses/:id/unlock-state for the calling principal. */
export async function fetchLmsUnlockState(
  courseId: string,
  organizationId: string,
): Promise<LmsUnlockStateView> {
  const { data } = await backendApi.get<LmsUnlockStateView>(
    `/lms/courses/${encodeURIComponent(courseId)}/unlock-state`,
    { params: { organization_id: organizationId } },
  );
  return data;
}

export interface LmsGraphSaveInput {
  courseId: string;
  organizationId: string;
  baseVersion: number;
  edges: LmsPrerequisiteEdge[];
  intentId: string;
}

/** PUT /lms/courses/:id/prerequisites — refused with the cycle edge named. */
export async function saveLmsPrerequisiteGraph(input: LmsGraphSaveInput): Promise<LmsGraphSaveResult> {
  const { data } = await backendApi.put<LmsGraphSaveResult>(
    `/lms/courses/${encodeURIComponent(input.courseId)}/prerequisites`,
    {
      intent_id: input.intentId,
      organization_id: input.organizationId,
      base_version: input.baseVersion,
      edges: input.edges.map((e) => ({
        module_id: e.module_id,
        requires_module_id: e.requires_module_id,
      })),
    },
    intentHeaders(input.intentId),
  );
  return data;
}

export interface LmsUnlockOverrideInput {
  courseId: string;
  organizationId: string;
  kind: LmsUnlockOverrideKind;
  moduleId: string;
  learnerId?: string;
  correctedVersion: number;
  /** Completion only: the latest evidence version the author saw. */
  seenEvidenceVersion?: number;
  reason: string;
  intentId: string;
}

/** POST /lms/courses/:id/overrides — appends a reasoned record; history is retained. */
export async function recordLmsUnlockOverride(input: LmsUnlockOverrideInput): Promise<LmsUnlockOverrideResult> {
  const body: Record<string, unknown> = {
    intent_id: input.intentId,
    organization_id: input.organizationId,
    kind: input.kind,
    module_id: input.moduleId,
    corrected_version: input.correctedVersion,
    reason: input.reason,
  };
  if (input.kind === 'completion' && input.learnerId) body.learner_id = input.learnerId;
  if (input.kind === 'completion') body.seen_evidence_version = input.seenEvidenceVersion;
  const { data } = await backendApi.post<LmsUnlockOverrideResult>(
    `/lms/courses/${encodeURIComponent(input.courseId)}/overrides`,
    body,
    intentHeaders(input.intentId),
  );
  return data;
}

/** GET /lms/courses/:id/prerequisites — base version and edges for the editor. */
export async function fetchLmsPrerequisiteGraph(
  courseId: string,
  organizationId: string,
): Promise<LmsPrerequisiteGraphView> {
  const { data } = await backendApi.get<LmsPrerequisiteGraphView>(
    `/lms/courses/${encodeURIComponent(courseId)}/prerequisites`,
    { params: { organization_id: organizationId } },
  );
  return {
    graph_version: typeof data?.graph_version === 'number' ? data.graph_version : 0,
    edges: Array.isArray(data?.edges) ? data.edges : [],
  };
}

/** GET /lms/courses/:id/overrides — one keyset page of retained history (max 100). */
export async function fetchLmsOverrideHistory(
  courseId: string,
  organizationId: string,
  cursor: LmsOverrideCursor | null,
  limit: number = LMS_OVERRIDE_PAGE_SIZE,
): Promise<LmsOverrideHistoryPage> {
  const params: Record<string, string | number> = {
    organization_id: organizationId,
    limit: Math.max(1, Math.min(limit, 100)),
  };
  if (cursor) {
    params.after_created_at = cursor.after_created_at;
    params.after_id = cursor.after_id;
  }
  const { data } = await backendApi.get<LmsOverrideHistoryPage>(
    `/lms/courses/${encodeURIComponent(courseId)}/overrides`,
    { params },
  );
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    next_cursor: data?.next_cursor ?? null,
  };
}
