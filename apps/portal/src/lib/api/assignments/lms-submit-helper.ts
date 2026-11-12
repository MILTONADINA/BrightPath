import {
  AssignmentClientError,
  journeyIntentFor,
  journeyWrite,
  type AssignmentAttemptReceipt,
  type SubmissionPayload,
} from './core';

/**
 * Feature 65 (DC-1): the learner submit contract is POST /lms/assignments/:id/submit with one
 * payload (plain `text`, an https `link`, or one opaque `file_id`), an `intent_id` and the
 * same Idempotency-Key; a replay answers the original receipt. The server validates the
 * payload (400 SUBMISSION_PAYLOAD_INVALID keeps the draft).
 */
interface LmsSubmitResponse {
  attempt: { id: string; attempt_no: number; state: string };
  receipt: { received_at: string } | null;
  lateness: { is_late: boolean } | null;
}

export async function submitAssignment(
  assignmentId: string,
  submissionData: SubmissionPayload
): Promise<AssignmentAttemptReceipt> {
  if (submissionData.submission_notes?.trim()) {
    throw new AssignmentClientError('VALIDATION.FIELD_INVALID', 'Submission notes are not part of a submission.');
  }
  const fileIds = submissionData.fileIds ?? [];
  if (fileIds.length > 1) {
    throw new AssignmentClientError('SUBMISSION_PAYLOAD_INVALID', 'Attach one file only.');
  }
  const body = {
    text: submissionData.text_content || undefined,
    link: submissionData.linkUrl || undefined,
    file_id: fileIds[0],
  };
  const intent_id = submissionData.intent_id ?? journeyIntentFor(['attempt', assignmentId, body]);
  const { body: res, replayed } = await journeyWrite<LmsSubmitResponse>(
    `/lms/assignments/${encodeURIComponent(assignmentId)}/submit`,
    { intent_id, ...body }
  );
  return {
    id: res.attempt.id,
    attemptId: res.attempt.id,
    attemptNo: res.attempt.attempt_no,
    state: res.attempt.state,
    submitted: res.attempt.state === 'submitted',
    lateness: res.lateness ? (res.lateness.is_late ? 'LATE' : 'ON_TIME') : null,
    receiptAt: res.receipt?.received_at ?? null,
    replayed,
  };
}
