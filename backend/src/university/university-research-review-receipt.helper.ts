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
import { toExaminerRule } from './university-research-examiner.helper';
import { recordedPublication } from './examination-policies/published-policy.helper';
import type { ResearchReviewReceiptDto } from './dto/university-research-review-receipt.dto';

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
    select: {
      id: true,
      examiner_id: true,
      external: true,
      rule_version: true,
    },
  });
  if (!appointment)
    throw new NotFoundException('Examiner appointment not found');
  return appointment;
}

/**
 * The examiner rule the appointment was made under, or null: the state then
 * stays pending. A later publication or withdrawal does not move the
 * examination to another rule.
 */
export async function appointedExaminerRule(
  prisma: Pick<PrismaService, 'examiner_rules' | 'research_policy_events'>,
  tenantId: string,
  project: ResearchProjectInScope,
  ruleVersion: number,
): Promise<ExaminerRule | null> {
  const row = await prisma.examiner_rules.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: project.organizationId,
      programme_id: project.programId,
      version: ruleVersion,
    },
    select: {
      id: true,
      version: true,
      external_examiner_required: true,
      viva_required: true,
    },
  });
  if (!row) return null;
  const publication = await recordedPublication(
    prisma,
    { ...project, tenantId },
    'examiner_rules',
    row.id,
  );
  return publication ? toExaminerRule(row) : null;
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
