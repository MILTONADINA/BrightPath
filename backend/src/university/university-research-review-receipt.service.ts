import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  loadProjectForCaller,
  type ResearchProjectInScope,
} from './university-research-project-scope.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import {
  appointedExaminerRule,
  latestReceipt,
  loadAppointment,
  receiptDenied,
  receiptDigest,
  reviewStateView,
  type ReviewReceiptRow,
} from './university-research-review-receipt.helper';
import type { ResearchReviewReceiptDto } from './dto/university-research-review-receipt.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

interface Appointment {
  id: string;
  examiner_id: string;
  external: boolean;
  rule_version: number;
}

/**
 * UniversityResearchReviewReceiptService - FR-013 / US-77.6. The registrar records
 * receipt events for one examiner appointment (EXAMINER_APPOINT capability in the
 * project's school; role labels grant nothing). Events are append-only; the review
 * state is the pure FR-013 verdict over the latest event and the programme's
 * examiner rule. A lost receipt, an omitted viva or an unconfigured rule keeps the
 * review pending with the original examiner identity. A receipt already held cannot
 * be withdrawn by a later event. The project row is locked FOR UPDATE and the audit
 * row is written in the same transaction.
 */
@Injectable()
export class UniversityResearchReviewReceiptService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async record(
    context: UniversityAuthorizationContext,
    projectId: string,
    appointmentId: string,
    dto: ResearchReviewReceiptDto,
  ) {
    const { tenantId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.EXAMINER_APPOINT,
      project.organizationId,
    );
    const appointment = await loadAppointment(
      this.prisma,
      context,
      project,
      appointmentId,
    );
    const digest = receiptDigest(project.id, appointment.id, dto);
    const committed = await this.prisma.research_review_receipts.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return this.view(project, appointment, committed);
    }
    try {
      const outcome = await this.prisma.$transaction((tx: Db) =>
        this.append(tx, context, project, appointment, dto, digest),
      );
      if (outcome.kind === 'denied') {
        throw new DomainException(
          ErrorCode.RESEARCH_VERSION_CONFLICT,
          'A receipt that is already held cannot be withdrawn',
        );
      }
      return this.view(project, appointment, outcome.row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  async state(
    context: UniversityAuthorizationContext,
    projectId: string,
    appointmentId: string,
  ) {
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.EXAMINER_APPOINT,
      project.organizationId,
    );
    const appointment = await loadAppointment(
      this.prisma,
      context,
      project,
      appointmentId,
    );
    const latest = await latestReceipt(
      this.prisma,
      context.tenantId,
      project,
      appointment.id,
    );
    return this.view(project, appointment, latest);
  }

  private async view(
    project: ResearchProjectInScope,
    appointment: Appointment,
    receipt: ReviewReceiptRow | null,
  ) {
    const now = new Date();
    const rule = await appointedExaminerRule(
      this.prisma,
      project.tenantId,
      project,
      appointment.rule_version,
    );
    return reviewStateView(appointment, receipt, rule, now);
  }

  private async append(
    tx: Db,
    context: UniversityAuthorizationContext,
    project: ResearchProjectInScope,
    appointment: Appointment,
    dto: ResearchReviewReceiptDto,
    digest: string,
  ): Promise<{ kind: 'written'; row: ReviewReceiptRow } | { kind: 'denied' }> {
    const { tenantId, userId } = context;
    await tx.$queryRaw`SELECT id FROM research_projects WHERE id = ${project.id}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
    const latest = await latestReceipt(tx, tenantId, project, appointment.id);
    if (latest && latest.receipt_received && !dto.receipt_received) {
      await receiptDenied(tx, project, userId);
      return { kind: 'denied' };
    }
    const row = await tx.research_review_receipts.create({
      data: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        appointment_id: appointment.id,
        due_at: new Date(dto.due_at),
        receipt_received: dto.receipt_received,
        viva_recorded: dto.viva_recorded,
        recorded_by: userId,
        intent_id: dto.intent_id,
        intent_digest: digest,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.review.receipt.recorded',
        resource_type: 'research_review_receipt',
        resource_id: row.id,
        school_id: project.organizationId,
        changes: {
          receipt_received: row.receipt_received,
          viva_recorded: row.viva_recorded,
        },
        status: 'success',
      },
    });
    return { kind: 'written', row };
  }
}
