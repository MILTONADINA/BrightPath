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
}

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
  const { data } = await backendApi.post<LmsUnlockOverrideResult>(
    `/lms/courses/${encodeURIComponent(input.courseId)}/overrides`,
    body,
    intentHeaders(input.intentId),
  );
  return data;
}
