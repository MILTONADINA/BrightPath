/**
 * Feature 43 (BPA-WORK-AND-LEAVE) assessment client: FR-013 / FR-014 / US-43.8.
 *
 * Backend: backend/src/staff/work-leave/work-leave-assessment.controller.ts.
 * Every mutation carries `intent_id` plus the same `Idempotency-Key` header.
 * The request types deliberately have no pay, promotion, discipline or
 * termination field: an assessment never carries an employment effect.
 */
import { backendApi } from '@/lib/api/backendApi';
import { postWorkLeaveIntent } from './timesheets';

export interface WorkLeaveCriterion {
  code: string;
  description: string;
}

export interface WorkLeavePublishCriteriaInput {
  organization_id: string;
  purpose: string;
  criteria: WorkLeaveCriterion[];
  permitted_sources: string[];
}

/** The published criteria row returned by POST /staff/assessments/criteria. */
export interface WorkLeaveCriteriaVersion {
  id: string;
  organization_id: string;
  version: number;
  purpose: string;
  criteria: WorkLeaveCriterion[];
  permitted_sources: string[];
  state: string;
}

export interface WorkLeaveSourceRef {
  kind: string;
  ref: string;
  version: string;
}

export interface WorkLeaveRating {
  criterion_code: string;
  rating: string;
}

export interface WorkLeaveRecordAssessmentInput {
  staff_id: string;
  purpose: string;
  criteria_version_id: string;
  source_refs: WorkLeaveSourceRef[];
  ratings: WorkLeaveRating[];
  reasons: string;
  /** Present only when correcting an existing assessment as a new linked version. */
  assessment_id?: string;
  expected_version?: number;
}

export interface WorkLeaveAssessmentRecorded {
  assessment_id: string;
  version: number;
  corrects_version_id: string | null;
}

export interface WorkLeaveAssessmentVersion {
  version: number;
  criteria_version_id: string;
  source_refs: WorkLeaveSourceRef[];
  ratings: WorkLeaveRating[];
  reasons: string;
  corrects_version_id: string | null;
  recorded_at: string;
}

export type WorkLeaveResponseKind = 'RESPONSE' | 'ACCOMMODATION_REQUEST';

export interface WorkLeaveAssessmentResponseRow {
  version: number;
  kind: WorkLeaveResponseKind | string;
  body: string;
  created_at: string;
}

export interface WorkLeaveAssessmentAppealRow {
  version: number;
  state: string;
  created_at: string;
}

/** GET /staff/assessments/:id (employee self or in-scope assessor). */
export interface WorkLeaveAssessmentView {
  id: string;
  staff_id: string;
  purpose: string;
  current_version: number;
  versions: WorkLeaveAssessmentVersion[];
  responses: WorkLeaveAssessmentResponseRow[];
  appeals: WorkLeaveAssessmentAppealRow[];
}

export interface WorkLeaveAssessmentResponseInput {
  version: number;
  kind: WorkLeaveResponseKind;
  body: string;
}

export interface WorkLeaveAssessmentAppealInput {
  version: number;
  grounds: string;
}

const BASE = '/staff/assessments';

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** POST /staff/assessments/criteria: publish job-related criteria and permitted source kinds. */
export async function publishAssessmentCriteria(
  input: WorkLeavePublishCriteriaInput,
  intentId: string,
): Promise<WorkLeaveCriteriaVersion> {
  const row = await postWorkLeaveIntent<WorkLeaveCriteriaVersion>(`${BASE}/criteria`, input, intentId);
  return { ...row, criteria: asArray<WorkLeaveCriterion>(row.criteria), permitted_sources: asArray<string>(row.permitted_sources) };
}

/** POST /staff/assessments: record, or correct (assessment_id + expected_version) as a new linked version. */
export function recordAssessment(
  input: WorkLeaveRecordAssessmentInput,
  intentId: string,
): Promise<WorkLeaveAssessmentRecorded> {
  const body: WorkLeaveRecordAssessmentInput = {
    staff_id: input.staff_id,
    purpose: input.purpose,
    criteria_version_id: input.criteria_version_id,
    source_refs: input.source_refs,
    ratings: input.ratings,
    reasons: input.reasons.trim(),
  };
  if (input.assessment_id) {
    body.assessment_id = input.assessment_id;
    body.expected_version = input.expected_version;
  }
  return postWorkLeaveIntent<WorkLeaveAssessmentRecorded>(BASE, body, intentId);
}

/** GET /staff/assessments/:id: versions, permitted evidence, responses and appeals. */
export async function getAssessment(assessmentId: string): Promise<WorkLeaveAssessmentView> {
  const { data } = await backendApi.get<WorkLeaveAssessmentView>(`${BASE}/${encodeURIComponent(assessmentId)}`);
  return {
    ...data,
    versions: asArray<WorkLeaveAssessmentVersion>(data?.versions).map((v) => ({
      ...v,
      source_refs: asArray<WorkLeaveSourceRef>(v.source_refs),
      ratings: asArray<WorkLeaveRating>(v.ratings),
    })),
    responses: asArray<WorkLeaveAssessmentResponseRow>(data?.responses),
    appeals: asArray<WorkLeaveAssessmentAppealRow>(data?.appeals),
  };
}

/** POST /staff/assessments/:id/responses: the employee's retained response or accommodation request. */
export function respondToAssessment(
  assessmentId: string,
  input: WorkLeaveAssessmentResponseInput,
  intentId: string,
): Promise<unknown> {
  return postWorkLeaveIntent<unknown>(
    `${BASE}/${encodeURIComponent(assessmentId)}/responses`,
    { version: input.version, kind: input.kind, body: input.body.trim() },
    intentId,
  );
}

/** POST /staff/assessments/:id/appeals: the employee's appeal of an exact version. */
export function appealAssessment(
  assessmentId: string,
  input: WorkLeaveAssessmentAppealInput,
  intentId: string,
): Promise<unknown> {
  return postWorkLeaveIntent<unknown>(
    `${BASE}/${encodeURIComponent(assessmentId)}/appeals`,
    { version: input.version, grounds: input.grounds.trim() },
    intentId,
  );
}
