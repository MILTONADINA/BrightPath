/**
 * University API - Research supervision (feature 77: FR-004, FR-005, FR-008,
 * FR-018, US-77.2, US-77.3).
 *
 * Calls only the NestJS backend through backendApi. Types mirror the backend
 * DTOs and response views exactly:
 *   - backend/src/university/dto/university-research-supervisor.dto.ts
 *   - backend/src/university/dto/university-research-review.dto.ts
 *   - backend/src/university/dto/university-research-progress.dto.ts
 *   - backend/src/university/dto/university-research-proposal-version.dto.ts
 *   - research-supervisor.helper.ts supervisorAssignmentView
 *   - university-research-review.helper.ts ResearchReviewView
 *   - university-research-proposal-version.helper.ts ProposalVersionView
 *   - research_progress_records (the progress route returns the stored row)
 *
 * Every mutation carries the caller's intent_id in the body AND the same value
 * as the Idempotency-Key header. Callers mint a fresh intent per user action and
 * keep it for a retry of the same payload, so a lost response never creates a
 * second effect. Each request also carries an X-Request-Id so an error can show
 * a correlation id. Error parsing lives in
 * pages/university/research-supervision/research-error.helper.ts.
 */

import { backendApi } from '../backendApi';

// ============================================================================
// Vocabularies (closed sets copied from the backend helpers)
// ============================================================================

export const RESEARCH_SUPERVISOR_ROLES = ['supervisor', 'co_supervisor'] as const;
export type ResearchSupervisorRole = (typeof RESEARCH_SUPERVISOR_ROLES)[number];

export const RESEARCH_PANEL_DECISIONS = ['approve', 'require_revision', 'reject', 'refer_for_ethics'] as const;
export type ResearchPanelDecision = (typeof RESEARCH_PANEL_DECISIONS)[number];

/** Staff audiences only: student_self is outside this release (STAFF_FEEDBACK_AUDIENCES). */
export const RESEARCH_STAFF_FEEDBACK_AUDIENCES = ['supervisor_assigned', 'registrar_scope'] as const;
export type ResearchStaffFeedbackAudience = (typeof RESEARCH_STAFF_FEEDBACK_AUDIENCES)[number];

export const RESEARCH_PROGRESS_AUDIENCES = ['student_self', 'supervisor_assigned'] as const;
export type ResearchProgressAudience = (typeof RESEARCH_PROGRESS_AUDIENCES)[number];

export const RESEARCH_REASON_MAX = 1000;
export const RESEARCH_REVIEW_REASON_MAX = 500;
export const RESEARCH_REVIEW_REASONS_MAX_ITEMS = 20;
export const RESEARCH_INTERNAL_NOTES_MAX = 2000;
export const RESEARCH_PROGRESS_SUMMARY_MAX = 2000;
export const RESEARCH_VERSIONS_PAGE_MAX = 100;

// ============================================================================
// Response views
// ============================================================================

/** GET /university/research (existing dashboard route; bounded to 10 rows server-side). */
export interface ResearchSupervisionProject {
  id: string;
  title: string;
  status: string | null;
  proposal_date: string | null;
  submission_date: string | null;
  start_date: string | null;
  end_date: string | null;
}

export interface ResearchProposalVersionView {
  id: string;
  project_id: string;
  version: number;
  content_digest: string;
  transition: string;
  provenance: string;
  recorded_at: string;
}

export interface ResearchProposalVersionPage {
  items: ResearchProposalVersionView[];
  limit: number;
  next_cursor: number | null;
  pagination: 'LIVE_KEYSET';
}

export interface ResearchSupervisorAssignmentView {
  id: string;
  project_id: string;
  supervisor_id: string;
  role: ResearchSupervisorRole;
  valid_from: string;
  valid_to: string | null;
  rule_version: number;
  proposal_version: number;
}

export interface ResearchReviewView {
  id: string;
  project_id: string;
  examined_version: number;
  decision: ResearchPanelDecision;
  appeal_state: string;
  feedback_audiences: ResearchStaffFeedbackAudience[];
  created_at: string;
}

export interface ResearchReviewFeedbackView {
  review: ResearchReviewView;
  audience: ResearchStaffFeedbackAudience;
  reasons: string[];
  appeal_state: string;
}

/** The stored research_progress_records row the progress route returns. */
export interface ResearchProgressRecordView {
  id: string;
  tenant_id: string;
  organization_id: string;
  project_id: string;
  rule_id: string;
  rule_version: number;
  frequency_days: number;
  audience: ResearchProgressAudience[];
  summary: string;
  next_due_at: string;
  recorded_by: string;
  recorded_at: string;
  intent_id: string;
  intent_digest: string;
}

// ============================================================================
// Request bodies (exact DTO field names)
// ============================================================================

export interface ResearchAssignSupervisorBody {
  intent_id: string;
  supervisor_id: string;
  role: ResearchSupervisorRole;
  proposal_version: number;
  reason: string;
}

export interface ResearchCreateReviewBody {
  intent_id: string;
  examined_version: number;
  decision: ResearchPanelDecision;
  reasons?: string[];
  feedback_audiences?: ResearchStaffFeedbackAudience[];
  internal_notes?: string;
  declared_conflict_person_ids?: string[];
}

export interface ResearchProgressCheckInBody {
  intent_id: string;
  summary: string;
}

// ============================================================================
// Helpers
// ============================================================================

export function newResearchIntentId(): string {
  return crypto.randomUUID();
}

function mutationHeaders(intentId: string): Record<string, string> {
  return { 'Idempotency-Key': intentId, 'X-Request-Id': crypto.randomUUID() };
}

function readHeaders(): Record<string, string> {
  return { 'X-Request-Id': crypto.randomUUID() };
}

function projectPath(projectId: string): string {
  return `/university/research/${encodeURIComponent(projectId)}`;
}

// ============================================================================
// Reads
// ============================================================================

export async function fetchSupervisionProjects(): Promise<ResearchSupervisionProject[]> {
  const response = await backendApi.get<ResearchSupervisionProject[]>('/university/research', { headers: readHeaders() });
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchProposalVersionPage(
  projectId: string,
  limit = RESEARCH_VERSIONS_PAGE_MAX,
  cursor?: number,
): Promise<ResearchProposalVersionPage> {
  const response = await backendApi.get<ResearchProposalVersionPage>(`${projectPath(projectId)}/proposal-versions`, {
    params: { limit: Math.min(Math.max(1, limit), RESEARCH_VERSIONS_PAGE_MAX), ...(cursor ? { cursor } : {}) },
    headers: readHeaders(),
  });
  return response.data;
}

/** Loads every version page (bounded) so the current version is known exactly. */
export async function fetchAllProposalVersions(projectId: string, maxPages = 20): Promise<ResearchProposalVersionView[]> {
  const items: ResearchProposalVersionView[] = [];
  let cursor: number | undefined;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await fetchProposalVersionPage(projectId, RESEARCH_VERSIONS_PAGE_MAX, cursor);
    items.push(...result.items);
    if (result.next_cursor === null) break;
    cursor = result.next_cursor;
  }
  return items.sort((a, b) => a.version - b.version);
}

export async function fetchProposalVersion(projectId: string, version: number): Promise<ResearchProposalVersionView> {
  const response = await backendApi.get<ResearchProposalVersionView>(
    `${projectPath(projectId)}/proposal-versions/${encodeURIComponent(String(version))}`,
    { headers: readHeaders() },
  );
  return response.data;
}

export async function fetchReviewFeedback(
  projectId: string,
  reviewId: string,
  audience: ResearchStaffFeedbackAudience,
): Promise<ResearchReviewFeedbackView> {
  const response = await backendApi.get<ResearchReviewFeedbackView>(
    `${projectPath(projectId)}/reviews/${encodeURIComponent(reviewId)}/feedback`,
    { params: { audience }, headers: readHeaders() },
  );
  return response.data;
}

// ============================================================================
// Mutations
// ============================================================================

export async function assignResearchSupervisor(
  projectId: string,
  body: ResearchAssignSupervisorBody,
): Promise<ResearchSupervisorAssignmentView> {
  const response = await backendApi.post<ResearchSupervisorAssignmentView>(`${projectPath(projectId)}/supervisors`, body, {
    headers: mutationHeaders(body.intent_id),
  });
  return response.data;
}

export async function createResearchReview(projectId: string, body: ResearchCreateReviewBody): Promise<ResearchReviewView> {
  const response = await backendApi.post<ResearchReviewView>(`${projectPath(projectId)}/reviews`, body, {
    headers: mutationHeaders(body.intent_id),
  });
  return response.data;
}

export async function recordResearchProgress(
  projectId: string,
  body: ResearchProgressCheckInBody,
): Promise<ResearchProgressRecordView> {
  const response = await backendApi.post<ResearchProgressRecordView>(`${projectPath(projectId)}/progress`, body, {
    headers: mutationHeaders(body.intent_id),
  });
  return response.data;
}
