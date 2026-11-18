import {
  AssignmentClientError,
  journeyIntentFor,
  journeyWrite,
  type AssignmentAttemptReceipt,
  type SubmissionPayload,
} from './core';

/**
 * Feature 64: POST /assignments/:id/attempts with the text, link and file-id
 * payload, intent_id and the same Idempotency-Key. A 200 is a replay.
 */
interface AttemptSubmitResponse {
  attemptId: string;
  attemptNo: number;
  state: string;
  submitted: boolean;
  lateness: string | null;
}

export async function submitAssignment(
  assignmentId: string,
  submissionData: SubmissionPayload
): Promise<AssignmentAttemptReceipt> {
  if (submissionData.submission_notes?.trim()) {
    throw new AssignmentClientError('VALIDATION.FIELD_INVALID', 'Submission notes are not part of a submission.');
  }
  const intent_id = submissionData.intent_id ?? journeyIntentFor(['attempt', assignmentId, submissionData]);
  const { body: res, replayed } = await journeyWrite<AttemptSubmitResponse>(
    `/assignments/${encodeURIComponent(assignmentId)}/attempts`,
    {
      intent_id,
      text: submissionData.text_content,
      linkUrl: submissionData.linkUrl,
      fileIds: submissionData.fileIds,
    },
  );
  return {
    id: res.attemptId,
    attemptId: res.attemptId,
    attemptNo: res.attemptNo,
    state: res.state,
    submitted: res.submitted,
    lateness: res.lateness,
    receiptAt: null,
    replayed,
  };
}
