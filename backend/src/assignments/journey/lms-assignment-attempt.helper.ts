import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { JourneyAssignmentScope } from '../lms-assignment-journey.helper';
import {
  type LatenessFact,
  schoolLocalReceipt,
} from './lms-assignment-lateness.policy';

/** FR-006: the five outcomes an attempt can report, unchanged across a retry. */
export type AttemptOutcome =
  | 'COMMITTED'
  | 'REJECTED'
  | 'PENDING'
  | 'CONFLICTED'
  | 'INDETERMINATE';

export interface AttemptBody {
  attemptId: string | null;
  attemptNo: number | null;
  state: AttemptOutcome;
  submitted: boolean;
  lateness: string | null;
  receiptAt: string | null;
}

export function attemptBody(
  row: { id: string; attempt_no: number; state: string; receipt_at: Date } | null,
  lateness: string | null,
  fallback: AttemptOutcome = 'INDETERMINATE',
): AttemptBody {
  if (!row) {
    return {
      attemptId: null,
      attemptNo: null,
      state: fallback,
      submitted: false,
      lateness: null,
      receiptAt: null,
    };
  }
  const state = row.state as AttemptOutcome;
  return {
    attemptId: row.id,
    attemptNo: row.attempt_no,
    state,
    // Only a COMMITTED attempt may read as submitted (US-64.2).
    submitted: state === 'COMMITTED',
    lateness,
    receiptAt: row.receipt_at.toISOString(),
  };
}

export async function tenantTimeZone(prisma: PrismaService, tenantId: string): Promise<string> {
  const tenant = await prisma.tenants.findFirst({
    where: { id: tenantId },
    select: { timezone: true },
  });
  return tenant?.timezone ?? 'UTC';
}

/** Latest extension version in force for one learner on one assignment. */
export async function latestExtension(
  prisma: PrismaService,
  scope: JourneyAssignmentScope,
  studentId: string,
): Promise<{ version_no: number; due_at: Date } | null> {
  return prisma.assignment_extensions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      assignment_id: scope.assignmentId,
      student_id: studentId,
    },
    orderBy: { version_no: 'desc' },
    select: { version_no: true, due_at: true },
  });
}

export async function latestLatenessClassification(
  prisma: PrismaService,
  scope: Pick<JourneyAssignmentScope, 'tenantId' | 'organizationId'>,
  attemptId: string,
): Promise<string | null> {
  const fact = await prisma.assignment_lateness_facts.findFirst({
    where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, attempt_id: attemptId },
    orderBy: { fact_version: 'desc' },
    select: { classification: true },
  });
  return fact?.classification ?? null;
}

export interface WriteAttemptInput {
  scope: JourneyAssignmentScope;
  studentId: string;
  versionId: string;
  attemptNo: number;
  intentId: string;
  idempotencyKey: string;
  effectDigest: string;
  text: string | null;
  linkUrl: string | null;
  fileIds: readonly string[];
  receiptAt: Date;
  timeZone: string;
  extensionVersion: number | null;
  lateness: LatenessFact;
}

/**
 * FR-006 + FR-011: attempt, its opaque file references and the first lateness fact commit
 * together. The lateness fact never carries a mark change.
 */
export async function writeAttempt(tx: Prisma.TransactionClient, input: WriteAttemptInput) {
  const scopeCols = {
    tenant_id: input.scope.tenantId,
    organization_id: input.scope.organizationId,
  };
  const attempt = await tx.assignment_attempts.create({
    data: {
      ...scopeCols,
      assignment_id: input.scope.assignmentId,
      version_id: input.versionId,
      student_id: input.studentId,
      attempt_no: input.attemptNo,
      intent_id: input.intentId,
      idempotency_key: input.idempotencyKey,
      effect_digest: input.effectDigest,
      state: 'COMMITTED',
      text_body: input.text,
      link_url: input.linkUrl,
      receipt_at: input.receiptAt,
    },
    select: { id: true, attempt_no: true, state: true, receipt_at: true },
  });
  if (input.fileIds.length) {
    await tx.assignment_attempt_files.createMany({
      data: input.fileIds.map((fileId) => ({ ...scopeCols, attempt_id: attempt.id, file_id: fileId })),
    });
  }
  await tx.assignment_lateness_facts.create({
    data: {
      ...scopeCols,
      attempt_id: attempt.id,
      fact_version: 1,
      receipt_at: input.receiptAt,
      school_local_receipt: schoolLocalReceipt(input.receiptAt, input.timeZone),
      version_id: input.versionId,
      extension_version: input.extensionVersion,
      classification: input.lateness.classification,
      review_state: input.lateness.reviewState,
    },
  });
  return attempt;
}
