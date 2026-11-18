import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsLearnerContext } from './lms-attempt-context.helper';
import { deriveLateness } from './lms-lateness.helper';
import {
  instantToLocal,
  tzCalendarVersion,
} from './lms-assignment-policy-tz.helper';
import type { LmsValidPayload } from './lms-submission-payload.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

type Tx = Prisma.TransactionClient;
type AttemptRow = Prisma.lms_assignment_attemptsGetPayload<object>;

/** The payload columns of an attempt version; absent members are null. */
export function payloadColumns(payload: LmsValidPayload | null) {
  return {
    payload_type: payload?.payload_type ?? null,
    text_content:
      payload?.payload_type === 'text' ? payload.text_content : null,
    link_url: payload?.payload_type === 'link' ? payload.link_url : null,
    file_id: payload?.payload_type === 'file' ? payload.file_id : null,
  };
}

export interface LmsAttemptWriteInput {
  ctx: LmsLearnerContext;
  userId: string;
  intentId: string;
  idempotencyKey: string;
  digest: string;
  /** A draft attempt being continued, or null to open a new one. */
  draft: AttemptRow | null;
  /** All the learner's attempts for the assignment, used to number and supersede. */
  attempts: readonly AttemptRow[];
  payload: LmsValidPayload | null;
}

/** Open a new attempt row (draft or submitted) with a server-allocated number. */
export async function openAttempt(
  tx: Tx,
  input: LmsAttemptWriteInput,
  state: 'draft' | 'submitted',
): Promise<AttemptRow> {
  const { ctx } = input;
  const attemptNo =
    input.attempts.reduce((m, a) => Math.max(m, a.attempt_no), 0) + 1;
  return tx.lms_assignment_attempts.create({
    data: {
      tenant_id: ctx.tenantId,
      assignment_id: ctx.assignment.id,
      student_id: ctx.student.id,
      attempt_no: attemptNo,
      intent_id: input.intentId,
      idempotency_key: input.idempotencyKey,
      assignment_version: ctx.assignment.assignment_version,
      base_version: ctx.assignment.assignment_version,
      policy_version: ctx.policy.version,
      audience_version: ctx.audienceVersion,
      state,
      current_version_no: 1,
    },
  });
}

/** Append one immutable version to an attempt. */
export function appendVersion(
  tx: Tx,
  input: LmsAttemptWriteInput,
  attemptId: string,
  versionNo: number,
  state: string,
  extra: {
    payload?: LmsValidPayload | null;
    reason?: string;
    intentId?: string;
  },
) {
  return tx.lms_attempt_versions.create({
    data: {
      tenant_id: input.ctx.tenantId,
      assignment_id: input.ctx.assignment.id,
      attempt_id: attemptId,
      version_no: versionNo,
      state,
      ...payloadColumns(extra.payload ?? null),
      actor_id: input.userId,
      reason: extra.reason ?? null,
      intent_id: extra.intentId ?? input.intentId,
      request_digest: input.digest,
    },
  });
}

/** Move an attempt's latest-state projection under a compare-and-set on its version. */
export async function moveAttempt(
  tx: Tx,
  attempt: AttemptRow,
  from: string,
  to: string,
  versionNo: number,
): Promise<void> {
  const changed = await tx.lms_assignment_attempts.updateMany({
    where: {
      id: attempt.id,
      tenant_id: attempt.tenant_id,
      assignment_id: attempt.assignment_id,
      student_id: attempt.student_id,
      state: from,
      current_version_no: attempt.current_version_no,
    },
    data: { state: to, current_version_no: versionNo, updated_at: new Date() },
  });
  if (changed.count !== 1) {
    throw new DomainException(
      ErrorCode.SUBMISSION_ATTEMPT_STATE_INVALID,
      'This attempt changed while you were working. Reload and try again.',
    );
  }
}

/**
 * Commit a submission in the caller's transaction: the submitted version, the immutable
 * receipt (server clock, never the client's), the derived lateness fact, the supersession
 * of earlier submitted attempts and the audit fact.
 */
export async function writeSubmission(
  tx: Tx,
  input: LmsAttemptWriteInput,
  now: Date,
  clientCapturedAt: Date | null,
): Promise<string> {
  const { ctx } = input;
  const submitted = input.draft ?? (await openAttempt(tx, input, 'submitted'));
  const versionNo = input.draft ? input.draft.current_version_no + 1 : 1;
  const version = await appendVersion(
    tx,
    input,
    submitted.id,
    versionNo,
    'submitted',
    {
      payload: input.payload,
    },
  );
  if (input.draft) {
    await moveAttempt(tx, input.draft, 'draft', 'submitted', versionNo);
  }
  for (const prior of input.attempts.filter((a) => a.state === 'submitted')) {
    await appendVersion(
      tx,
      input,
      prior.id,
      prior.current_version_no + 1,
      'superseded',
      {
        reason: 'superseded_by_a_newer_attempt',
        intentId: randomUUID(),
      },
    );
    await moveAttempt(
      tx,
      prior,
      'submitted',
      'superseded',
      prior.current_version_no + 1,
    );
  }
  const receipt = await tx.lms_submission_receipts.create({
    data: {
      tenant_id: ctx.tenantId,
      assignment_id: ctx.assignment.id,
      attempt_id: submitted.id,
      attempt_version_id: version.id,
      received_at: now,
      local_value: new Date(`${instantToLocal(ctx.policy.tz_name, now)}.000Z`),
      tz_name: ctx.policy.tz_name,
      tz_calendar_version:
        ctx.policy.tz_calendar_version || tzCalendarVersion(),
      client_captured_at: clientCapturedAt,
      policy_version: ctx.policy.version,
      assignment_version: ctx.assignment.assignment_version,
      operation_id: LMS_OPERATION.assignmentSubmissionReceipt,
    },
  });
  const lateness = deriveLateness(now, ctx.policy.due_instant);
  await tx.lms_lateness_facts.create({
    data: {
      tenant_id: ctx.tenantId,
      assignment_id: ctx.assignment.id,
      attempt_id: submitted.id,
      receipt_id: receipt.id,
      operation_id: LMS_OPERATION.assignmentLatenessFact,
      policy_version: ctx.policy.version,
      deadline_instant: ctx.policy.due_instant,
      extension_version: ctx.policy.version,
      ...lateness,
    },
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      user_id: input.userId,
      school_id: ctx.assignment.organization_id ?? null,
      action: 'LMS_ATTEMPT_SUBMITTED',
      resource_type: 'LmsAssignmentAttempt',
      resource_id: submitted.id,
      changes: { version_no: versionNo, is_late: lateness.is_late },
      status: 'success',
    },
  });
  return version.id;
}
