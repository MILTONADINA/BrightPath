/**
 * University research examination API (feature 77: FR-012, FR-013, FR-014,
 * FR-016; US-77.6, US-77.7, US-77.9).
 *
 * Calls only the NestJS backend through backendApi. Types mirror the backend
 * DTOs and view builders exactly:
 *   backend/src/university/dto/university-research-examiner.dto.ts
 *   backend/src/university/dto/university-research-review-receipt.dto.ts
 *   backend/src/university/dto/university-research-defence.dto.ts
 *   backend/src/university/dto/university-research-result.dto.ts
 *   backend/src/university/university-research-examiner.helper.ts (examinerAppointmentView)
 *   backend/src/university/university-research-defence.helper.ts (defenceView, decisionView)
 *   backend/src/university/university-research-result.helper.ts (resultView)
 *   backend/src/university/university-research-calendar.service.ts (deadlineState)
 *
 * Every mutation carries the caller's intent_id in the body and the same value
 * as the Idempotency-Key header. The caller owns the intent: a retry after an
 * unconfirmed response must resend the same intent and body, so the backend
 * returns the committed record instead of writing a second one.
 */

import { backendApi } from '../backendApi';

// ---------------------------------------------------------------- shared

export interface ResearchMinimisedExaminer {
  examinerRef: string;
  purpose: 'examination';
}

/** A fresh intent id for a new operation. */
export function newResearchIntentId(): string {
  return crypto.randomUUID();
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

function projectPath(projectId: string, suffix: string): string {
  return `/university/research/${encodeURIComponent(projectId)}/${suffix}`;
}

// ---------------------------------------------------------------- FR-012 / FR-013 examiner appointment

/** Body of POST /university/research/:id/examiners (AppointExaminerDto). */
export interface ResearchAppointExaminerBody {
  intent_id: string;
  examiner_id: string;
  external: boolean;
}

/** examinerAppointmentView: the examiner identity is a minimised reference. */
export interface ResearchExaminerAppointment {
  id: string;
  project_id: string;
  examiner: ResearchMinimisedExaminer;
  external: boolean;
  rule_version: number;
  created_at: string;
}

export async function appointResearchExaminer(
  projectId: string,
  body: ResearchAppointExaminerBody,
): Promise<ResearchExaminerAppointment> {
  const response = await backendApi.post<ResearchExaminerAppointment>(
    projectPath(projectId, 'examiners'),
    body,
    intentHeaders(body.intent_id),
  );
  return response.data;
}

// ---------------------------------------------------------------- FR-013 review receipts and state

/** Body of POST /university/research/:id/examiners/:aid/receipts (ResearchReviewReceiptDto). */
export interface ResearchReviewReceiptBody {
  intent_id: string;
  /** ISO 8601 instant. */
  due_at: string;
  receipt_received: boolean;
  viva_recorded: boolean;
}

export type ResearchReviewPendingReason =
  | 'receipt_missing'
  | 'viva_missing'
  | 'rule_not_configured';

/** ResearchReviewStateDto. `reason` is absent when the review is completed. */
export interface ResearchReviewState {
  appointment_id: string;
  state: 'completed' | 'pending';
  reason?: ResearchReviewPendingReason;
  overdue: boolean;
  due_at: string | null;
  examiner: ResearchMinimisedExaminer;
}

export async function recordResearchReviewReceipt(
  projectId: string,
  appointmentId: string,
  body: ResearchReviewReceiptBody,
): Promise<ResearchReviewState> {
  const response = await backendApi.post<ResearchReviewState>(
    projectPath(projectId, `examiners/${encodeURIComponent(appointmentId)}/receipts`),
    body,
    intentHeaders(body.intent_id),
  );
  return response.data;
}

export async function fetchResearchReviewState(
  projectId: string,
  appointmentId: string,
): Promise<ResearchReviewState> {
  const response = await backendApi.get<ResearchReviewState>(
    projectPath(projectId, `examiners/${encodeURIComponent(appointmentId)}/review-state`),
  );
  return response.data;
}

// ---------------------------------------------------------------- FR-014 defence and decision

/** DEFENCE_ATTENDANCE in backend/src/university/research-examination.helper.ts. */
export const RESEARCH_DEFENCE_ATTENDANCE = ['attended', 'absent', 'not_recorded'] as const;
export type ResearchDefenceAttendance = (typeof RESEARCH_DEFENCE_ATTENDANCE)[number];

/** The literal the backend accepts when no accommodation applies. */
export const RESEARCH_NO_ACCOMMODATION = 'none';

/** Body of POST /university/research/:id/defences (RecordDefenceDto). */
export interface ResearchRecordDefenceBody {
  intent_id: string;
  defence_interval_id: string;
  attendance: ResearchDefenceAttendance;
  /** Accommodation text (max 500), or the literal 'none'. */
  accommodation: string;
  /** Programme decision vocabulary version (max 64). */
  vocabulary_version: string;
}

/** defenceView. */
export interface ResearchDefenceRecord {
  id: string;
  project_id: string;
  defence_interval_id: string;
  attendance: ResearchDefenceAttendance;
  vocabulary_version: string;
  created_at: string;
}

export async function recordResearchDefence(
  projectId: string,
  body: ResearchRecordDefenceBody,
): Promise<ResearchDefenceRecord> {
  const response = await backendApi.post<ResearchDefenceRecord>(
    projectPath(projectId, 'defences'),
    body,
    intentHeaders(body.intent_id),
  );
  return response.data;
}

/** Body of POST /university/research/:id/decisions (IssueDecisionDto). */
export interface ResearchIssueDecisionBody {
  intent_id: string;
  defence_record_id: string;
  /** Must be in the vocabulary version bound to the defence (max 120). */
  label: string;
  /** 1 to 20 reasons, each up to 1000 characters. */
  reasons: string[];
}

/** decisionView. */
export interface ResearchExaminationDecision {
  id: string;
  project_id: string;
  defence_record_id: string;
  label: string;
  vocabulary_version: string;
  created_at: string;
}

export async function issueResearchDecision(
  projectId: string,
  body: ResearchIssueDecisionBody,
): Promise<ResearchExaminationDecision> {
  const response = await backendApi.post<ResearchExaminationDecision>(
    projectPath(projectId, 'decisions'),
    body,
    intentHeaders(body.intent_id),
  );
  return response.data;
}

// ---------------------------------------------------------------- FR-016 result issuance

/** ResultReasonDto. */
export interface ResearchResultReason {
  text: string;
  source_ref: string;
}

/** Body of POST /university/research/:id/results (IssueResearchResultDto). */
export interface ResearchIssueResultBody {
  intent_id: string;
  outcome_label: string;
  reasons: ResearchResultReason[];
}

/** AwardProjection.reason in research-result-publication.helper.ts. */
export type ResearchAwardProjection =
  | 'consumed_and_prerequisites_complete'
  | 'rule_does_not_consume'
  | 'prerequisites_incomplete'
  | 'rule_not_configured';

/** resultView. */
export interface ResearchResult {
  id: string;
  project_id: string;
  version: number;
  outcome_label: string;
  reasons: ResearchResultReason[];
  award_projection: ResearchAwardProjection | string;
  issued_by: string;
  created_at: string;
}

export async function issueResearchResult(
  projectId: string,
  body: ResearchIssueResultBody,
): Promise<ResearchResult> {
  const response = await backendApi.post<ResearchResult>(
    projectPath(projectId, 'results'),
    body,
    intentHeaders(body.intent_id),
  );
  return response.data;
}

// ---------------------------------------------------------------- FR-023 deadline state (read)

/** ResearchDeadlineState in research-school-time.helper.ts; null when the day is unreadable. */
export type ResearchDeadlineState = 'before_deadline' | 'on_deadline_day' | 'after_deadline';

export interface ResearchDeadlineStateView {
  interval_id: string;
  /** School-local calendar day, YYYY-MM-DD. */
  deadline_day: string;
  state: ResearchDeadlineState | null;
  rule_review_required: boolean;
}

export async function fetchResearchDeadlineState(
  projectId: string,
): Promise<ResearchDeadlineStateView> {
  const response = await backendApi.get<ResearchDeadlineStateView>(
    projectPath(projectId, 'deadline-state'),
  );
  return response.data;
}

// ---------------------------------------------------------------- FR-011 / FR-032 thesis submission

export interface ResearchThesisSubmissionBody {
  projectId: string;
  content_digest: string;
}

/** submissionView: the version-bound receipt. */
export interface ResearchThesisReceipt {
  id: string;
  project_id: string;
  version: number;
  receipt_id: string;
  created_at: string;
}

export async function submitThesis(
  intentId: string,
  body: ResearchThesisSubmissionBody,
): Promise<ResearchThesisReceipt> {
  const response = await backendApi.post<ResearchThesisReceipt>(
    projectPath(body.projectId, 'submissions'),
    { intent_id: intentId, content_digest: body.content_digest },
    intentHeaders(intentId),
  );
  return response.data;
}
