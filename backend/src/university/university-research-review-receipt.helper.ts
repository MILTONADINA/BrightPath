import { createHash } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import {
  evaluateReviewState,
  minimisedExaminerView,
  type ExaminerRule,
  type ReviewState,
} from './research-examination.helper';
import {
  toExaminerRule,
  type ExaminerRuleRow,
} from './university-research-examiner.helper';
import type { ResearchReviewReceiptDto } from './dto/university-research-review-receipt.dto';
import {
  inForceRowId,
  recordedPublication,
} from './examination-policies/published-policy.helper';

/** Row shape of research_review_receipts as read by the service. */
export interface ReviewReceiptRow {
  id: string;
  appointment_id: string;
  due_at: Date;
  receipt_received: boolean;
  viva_recorded: boolean;
  intent_digest: string;
}

export function receiptDigest(
  projectId: string,
  appointmentId: string,
  dto: ResearchReviewReceiptDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        projectId,
        appointmentId,
        new Date(dto.due_at).toISOString(),
        dto.receipt_received,
        dto.viva_recorded,
      ]),
    )
    .digest('hex');
}

/** The appointment inside tenant, school and project scope; otherwise 404. */
export async function loadAppointment(
  prisma: Pick<PrismaService, 'examiner_appointments'>,
  context: Pick<UniversityAuthorizationContext, 'tenantId'>,
  project: ResearchProjectInScope,
  appointmentId: string,
) {
  const appointment = await prisma.examiner_appointments.findFirst({
    where: {
      id: appointmentId,
      tenant_id: context.tenantId,
      organization_id: project.organizationId,
      project_id: project.id,
    },
    select: { id: true, examiner_id: true, external: true, rule_version: true },
  });
  if (!appointment)
    throw new NotFoundException('Examiner appointment not found');
  return appointment;
}

/** In-flight receipts follow the appointment, not today's publication window. */
export async function appointmentRule(
  prisma: Pick<PrismaService, 'examiner_rules' | 'research_policy_events'>,
  project: ResearchProjectInScope,
  version: number,
) {
  if (!Number.isInteger(version)) return null;
  const row = await prisma.examiner_rules.findFirst({
    where: {
      tenant_id: project.tenantId,
      organization_id: project.organizationId,
      programme_id: project.programId,
      version,
    },
    select: {
      id: true,
      version: true,
      external_examiner_required: true,
      viva_required: true,
    },
  });
  if (
    !row ||
    !(await recordedPublication(prisma, project, 'examiner_rules', row.id))
  )
    return null;
  return toExaminerRule(row);
}

/** The programme's current examiner rule, or null: the state then stays pending. */
export async function currentExaminerRule(
  prisma: Pick<PrismaService, 'examiner_rules' | 'research_policy_events'>,
  tenantId: string,
  project: ResearchProjectInScope,
  now: Date,
): Promise<{ rule: ExaminerRule | null; version: number | null }> {
  const row: ExaminerRuleRow | null = await prisma.examiner_rules.findFirst({
    where: {
      id: await inForceRowId(prisma, project, 'examiner_rules', now),
      tenant_id: tenantId,
      organization_id: project.organizationId,
      programme_id: project.programId,
      valid_from: { lte: now },
      OR: [{ valid_to: null }, { valid_to: { gt: now } }],
    },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      external_examiner_required: true,
      viva_required: true,
    },
  });
  return { rule: toExaminerRule(row), version: row ? row.version : null };
}

/**
 * The review state through the pure FR-013 verdict. Before any receipt row exists
 * the deadline is unknown, so the review is pending with receipt_missing and never
 * overdue (an unknown deadline is not a passed one).
 */
export function reviewStateView(
  appointment: { id: string; examiner_id: string; external: boolean },
  receipt: ReviewReceiptRow | null,
  rule: ExaminerRule | null,
  now: Date,
) {
  const state: ReviewState = evaluateReviewState(
    {
      examinerId: appointment.examiner_id,
      external: appointment.external,
      dueAt: receipt ? receipt.due_at.getTime() : Number.POSITIVE_INFINITY,
      receiptReceived: receipt ? receipt.receipt_received : false,
      vivaRecorded: receipt ? receipt.viva_recorded : false,
    },
    rule,
    now.getTime(),
  );
  return {
    appointment_id: appointment.id,
    state: state.state,
    reason: state.state === 'pending' ? state.reason : undefined,
    overdue: state.state === 'pending' ? state.overdue : false,
    due_at: receipt ? receipt.due_at.toISOString() : null,
    examiner: minimisedExaminerView(appointment.examiner_id),
  };
}

/** The latest receipt event for one appointment, inside tenant and school scope. */
export function latestReceipt(
  db: Pick<PrismaService, 'research_review_receipts'>,
  tenantId: string,
  project: ResearchProjectInScope,
  appointmentId: string,
): Promise<ReviewReceiptRow | null> {
  return db.research_review_receipts.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: project.organizationId,
      project_id: project.id,
      appointment_id: appointmentId,
    },
    orderBy: { created_at: 'desc' },
  });
}

/** Audits the refusal to withdraw a receipt that is already held (no payload). */
export async function receiptDenied(
  db: Pick<PrismaService, 'audit_logs'>,
  project: ResearchProjectInScope,
  userId: string,
): Promise<void> {
  await db.audit_logs.create({
    data: {
      tenant_id: project.tenantId,
      user_id: userId,
      action: 'research.review.receipt.denied',
      resource_type: 'research_project',
      resource_id: project.id,
      school_id: project.organizationId,
      changes: { code: 'RECEIPT_ALREADY_HELD' },
      status: 'denied',
    },
  });
}
