-- Add the student's grader-facing note to assignment_submissions.
--
-- Problem: CreateSubmissionDto/SaveDraftDto accept `submission_notes` ("note
-- shown to the grader") and the student-submission UI (StudentAssignmentSubmission)
-- exposes a live input the student types into, but assignment_submissions had NO
-- such column — the submit/draft write helpers silently dropped it, so the note
-- was never persisted nor shown to any grader (sweep-7 LOW). The `submission_notes`
-- column that DID exist belonged to the unrelated homework_submissions table.
--
-- Fix: add the nullable column so the write path (assignment-submit.helper) can
-- persist it and listForAssignment can surface it to the grader. Additive and
-- nullable — no backfill needed.
ALTER TABLE "public"."assignment_submissions"
  ADD COLUMN IF NOT EXISTS "submission_notes" TEXT;
