import {
  AssignmentClientError,
  journeyIntentFor,
  journeyWrite,
  type AssignmentAttemptReceipt,
  type SubmissionPayload,
} from './core';

/**
 * LmsAssignmentSubmitViewDto: attempt header, version, receipt, lateness. A lost commit answer
 * comes back as `attempt.state === 'INDETERMINATE'` with null version/receipt (feature 64
 * FR-006, ADR-007 AC-010); retrying with the same intent reconciles it.
 */
interface SubmitView {
  attempt: { id: string; attempt_no: number; state: string };
  version: { state: string } | null;
  receipt: { received_at: string } | null;
  lateness: { id: string } | null;
}

/**
 * LmsAssignmentModelPayloadDto members. Notes are not a payload field.
 * One opaque file id; a list is the portal form shape, not the wire shape.
 */
function payloadFields(submissionData: SubmissionPayload): Record<string, unknown> {
  if ((submissionData.fileIds?.length ?? 0) > 1) {
    throw new AssignmentClientError('VALIDATION.FIELD_INVALID', 'A submission accepts one file.');
  }
  const fields: Record<string, unknown> = {};
  if (submissionData.text_content !== undefined) fields.text = submissionData.text_content;
  if (submissionData.linkUrl !== undefined) fields.link = submissionData.linkUrl;
  const fileId = submissionData.fileIds?.[0];
  if (fileId !== undefined) fields.file_id = fileId;
  return fields;
}

/**
 * Create a draft (POST /lms/assignments/:id/attempts), then submit it
 * (POST /lms/assignments/:id/submit) with attempt_id. Each write has its own
 * intent_id and Idempotency-Key; a 200 on submit is a replay of that submit.
 */
export async function submitAssignment(
  assignmentId: string,
  submissionData: SubmissionPayload,
): Promise<AssignmentAttemptReceipt> {
  if (submissionData.submission_notes?.trim()) {
    throw new AssignmentClientError('VALIDATION.FIELD_INVALID', 'Submission notes are not part of a submission.');
  }
  const fields = payloadFields(submissionData);
  const submitIntent = submissionData.intent_id ?? journeyIntentFor(['attempt', assignmentId, submissionData]);
  const draftIntent = journeyIntentFor(['attempt-draft', assignmentId, submitIntent]);
  const assignment = encodeURIComponent(assignmentId);
  const draft = await journeyWrite<SubmitView>(`/lms/assignments/${assignment}/attempts`, {
    intent_id: draftIntent,
    ...fields,
  });
  const { body: res, replayed } = await journeyWrite<SubmitView>(`/lms/assignments/${assignment}/submit`, {
    intent_id: submitIntent,
    attempt_id: draft.body.attempt.id,
    ...fields,
  });
  if (res.attempt.state === 'INDETERMINATE') {
    // Never shown as submitted; the draft attempt is the known identity to retry against.
    return {
      id: draft.body.attempt.id,
      attemptId: draft.body.attempt.id,
      attemptNo: draft.body.attempt.attempt_no,
      state: 'INDETERMINATE',
      submitted: false,
      lateness: null,
      receiptAt: null,
      replayed,
    };
  }
  return {
    id: res.attempt.id,
    attemptId: res.attempt.id,
    attemptNo: res.attempt.attempt_no,
    state: res.attempt.state,
    submitted: res.version?.state === 'submitted' || res.receipt !== null,
    lateness: res.lateness?.id ?? null,
    receiptAt: res.receipt?.received_at ?? null,
    replayed,
  };
}
