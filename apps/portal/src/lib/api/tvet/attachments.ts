/**
 * Tvet API — Attachments
 */

import { backendApi } from '../backendApi';
import type {
  AttachmentLogbook,
  AttachmentStatus,
  CompetencyPassRates,
  IndustryAttachment,
  StudentProgress,
  TVETHODStats,
  TVETLiaisonStats,
  TVETPrincipalStats,
  TVETWorkshopStats,
  TvetStats,
} from './types-and-units';

// ============================================================================
// INDUSTRY ATTACHMENTS
// ============================================================================

type CreateAttachmentInput = Omit<
  IndustryAttachment,
  'id' | 'tenant_id' | 'status' | 'created_at' | 'updated_at' | 'students'
>;

/**
 * Create an industry attachment request.
 */
export async function createIndustryAttachment(
  input: CreateAttachmentInput
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    '/tvet/attachments',
    input
  );
  return data;
}

/**
 * Fetch industry attachments with optional filters.
 */
export async function fetchStudentAttachments(
  studentId?: string,
  status?: AttachmentStatus
): Promise<IndustryAttachment[]> {
  const { data } = await backendApi.get<IndustryAttachment[]>(
    '/tvet/attachments',
    {
      params: { studentId, status },
    }
  );
  return data;
}

/**
 * Fetch a single attachment by ID.
 */
export async function fetchAttachmentById(
  id: string
): Promise<IndustryAttachment> {
  const { data } = await backendApi.get<IndustryAttachment>(
    `/tvet/attachments/${id}`
  );
  return data;
}

/**
 * Update an attachment.
 */
export async function updateAttachment(
  id: string,
  input: Partial<CreateAttachmentInput>
): Promise<IndustryAttachment> {
  const { data } = await backendApi.patch<IndustryAttachment>(
    `/tvet/attachments/${id}`,
    input
  );
  return data;
}

/** Decision input for a placement approval (backend ApproveAttachmentDto). */
export interface ApproveAttachmentInput {
  /** The placement version the approver read (`placement_version` on the record). */
  baseVersion: number;
  reason: string;
  /** Site/plan evidence versions the approver reviewed; omitted when not reviewed. */
  evidenceVersions?: Record<string, number>;
  /** Stable per decision so a retry replays it; generated when not supplied. */
  intentId?: string;
}

/**
 * Approve an industry attachment: one reasoned decision bound to the base
 * version and an operation identity (a retry with the same intent returns the
 * same decision).
 */
export async function approveIndustryAttachment(
  attachmentId: string,
  input: ApproveAttachmentInput
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}/approve`,
    {
      intent_id: input.intentId ?? crypto.randomUUID(),
      base_version: input.baseVersion,
      reason: input.reason,
      ...(input.evidenceVersions
        ? { evidence_versions: input.evidenceVersions }
        : {}),
    }
  );
  return data;
}

/**
 * Start an approved attachment. The backend revalidates authority and records
 * an immutable start; `intentId` makes a retry replay it.
 */
export async function startAttachment(
  attachmentId: string,
  intentId: string = crypto.randomUUID()
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}/start`,
    { intent_id: intentId }
  );
  return data;
}

/**
 * Update attachment status.
 */
export async function updateAttachmentStatus(
  attachmentId: string,
  status: AttachmentStatus
): Promise<IndustryAttachment> {
  const { data } = await backendApi.patch<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}`,
    { status }
  );
  return data;
}

/**
 * Grade an industry attachment.
 */
export async function gradeIndustryAttachment(
  attachmentId: string,
  scores: {
    industry_supervisor_score: number;
    institution_assessor_score: number;
  }
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}/grade`,
    scores
  );
  return data;
}

/**
 * Complete an attachment with evaluation score.
 */
export async function completeAttachment(
  attachmentId: string,
  evaluationScore: number
): Promise<IndustryAttachment> {
  const { data } = await backendApi.post<IndustryAttachment>(
    `/tvet/attachments/${attachmentId}/complete`,
    { evaluationScore }
  );
  return data;
}

// ============================================================================
// LOGBOOK ENTRIES
// ============================================================================

type CreateLogbookInput = Omit<
  AttachmentLogbook,
  'id' | 'tenant_id' | 'uploaded_at' | 'created_at' | 'updated_at'
>;

/**
 * Create a logbook entry for an attachment.
 */
export async function createLogbookEntry(
  input: CreateLogbookInput
): Promise<AttachmentLogbook> {
  const { data } = await backendApi.post<AttachmentLogbook>(
    `/tvet/attachments/${input.attachment_id}/logbook`,
    input
  );
  return data;
}

/**
 * Fetch logbook entries for an attachment.
 */
export async function fetchAttachmentLogbook(
  attachmentId: string
): Promise<AttachmentLogbook[]> {
  const { data } = await backendApi.get<AttachmentLogbook[]>(
    `/tvet/attachments/${attachmentId}/logbook`
  );
  return data;
}

/**
 * Update a logbook entry.
 */
export async function updateLogbookEntry(
  id: string,
  input: Partial<CreateLogbookInput>
): Promise<AttachmentLogbook> {
  const { data } = await backendApi.patch<AttachmentLogbook>(
    `/tvet/logbook/${id}`,
    input
  );
  return data;
}

/**
 * Approve a logbook entry.
 */
export async function approveLogbookEntry(
  id: string
): Promise<AttachmentLogbook> {
  const { data } = await backendApi.post<AttachmentLogbook>(
    `/tvet/logbook/${id}/approve`
  );
  return data;
}

// ============================================================================
// STUDENT PROGRESS
// ============================================================================

/**
 * Get student competency progress summary.
 */
export async function getCompetencyCompletionSummary(
  studentId: string,
  programId?: string
): Promise<StudentProgress> {
  const { data } = await backendApi.get<StudentProgress>(
    `/tvet/students/${studentId}/progress`,
    { params: programId ? { programId } : undefined }
  );
  return data;
}

// ============================================================================
// DASHBOARD STATS
// ============================================================================

/**
 * Fetch general TVET statistics.
 */
export async function fetchTvetStats(): Promise<TvetStats> {
  const { data } = await backendApi.get<TvetStats>('/tvet/stats');
  return data;
}

/**
 * Fetch TVET Principal dashboard stats.
 */
export async function fetchTVETPrincipalStats(): Promise<TVETPrincipalStats> {
  const { data } = await backendApi.get<TVETPrincipalStats>(
    '/tvet/stats/principal'
  );
  return data;
}

/**
 * Fetch TVET Liaison dashboard stats.
 */
export async function fetchTVETLiaisonStats(): Promise<TVETLiaisonStats> {
  const { data } = await backendApi.get<TVETLiaisonStats>('/tvet/stats/liaison');
  return data;
}

/**
 * Fetch TVET HOD dashboard stats.
 */
export async function fetchTVETHODStats(): Promise<TVETHODStats> {
  const { data } = await backendApi.get<TVETHODStats>('/tvet/stats/hod');
  return data;
}

/**
 * Fetch TVET Workshop dashboard stats.
 */
export async function fetchTVETWorkshopStats(): Promise<TVETWorkshopStats> {
  const { data } = await backendApi.get<TVETWorkshopStats>(
    '/tvet/stats/workshop'
  );
  return data;
}

/**
 * Fetch competency pass rates by unit.
 */
export async function fetchCompetencyPassRates(): Promise<CompetencyPassRates> {
  const { data } = await backendApi.get<CompetencyPassRates>(
    '/tvet/stats/pass-rates'
  );
  return data;
}
