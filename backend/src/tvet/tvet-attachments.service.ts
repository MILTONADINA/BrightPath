import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  assertAttachmentDateOrder,
  assertMergedAttachmentDateOrder,
  resolveAttachmentCreateData,
  transitionAttachmentStatus,
  AttachmentCreateInput,
} from './tvet-attachments.helpers';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';

// R55-sib: the only mutable industry_attachments columns the portal PATCH sends.
// Matches UpdateAttachmentDto exactly so the controller body flows in untyped
// drift would fail tsc, and there is no path for a phantom column (e.g. `notes`).
export interface AttachmentUpdateInput {
  company_name?: string;
  start_date?: string;
  end_date?: string;
  // R63: NO `status` — status changes go via the CAS transition endpoints only.
}

@Injectable()
export class TvetAttachmentsService {
  constructor(private prisma: PrismaService) {}

  // R51-01: resolveAttachmentCreateData validates the student + the required
  // enrollment FK in the caller's tenant (R8-21) and maps the wire fields to the
  // real columns — the old raw spread 500'd on every call (missing enrollment_id
  // + unknown supervisor_id/notes args).
  async createAttachment(data: AttachmentCreateInput) {
    const createData = await resolveAttachmentCreateData(this.prisma, data);
    // R91: reject an inverted span (end before start) before any persistence.
    assertAttachmentDateOrder(
      new Date(createData.start_date),
      new Date(createData.end_date),
    );
    // R86-03: idempotency BEFORE the create — industry_attachments has no natural
    // @@unique, so a retry/double-click/offline-replay would insert a duplicate.
    // Dedup on the tenant-scoped natural key (tenant_id, enrollment_id,
    // company_name, start_date), limited to active statuses (NOT terminal) so a fresh placement is allowed. Prior row wins.
    const existing = await this.prisma.industry_attachments.findFirst({
      where: {
        tenant_id: createData.tenant_id,
        enrollment_id: createData.enrollment_id,
        company_name: createData.company_name,
        start_date: createData.start_date,
        status: { notIn: ['completed', 'rejected', 'cancelled'] },
      },
    });
    if (existing) return existing;
    return this.prisma.industry_attachments.create({ data: createData });
  }

  async findAttachments(
    tenantId: string,
    filters?: {
      studentId?: string;
      status?: string;
      supervisorId?: string;
      upcoming?: boolean;
      ongoing?: boolean;
    },
  ) {
    const where: Prisma.industry_attachmentsWhereInput = {
      tenant_id: tenantId,
    };
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.status) where.status = filters.status;
    // start_date/end_date are @db.Date: use the tenant-local start-of-day, not the `new Date()` instant which mis-buckets a same-day row in a UTC+ tenant.
    const dayStart = await startOfTenantLocalDay(this.prisma, tenantId);
    if (filters?.upcoming) {
      where.start_date = { gt: dayStart };
      where.status = { in: ['pending', 'approved'] };
    }
    if (filters?.ongoing) {
      where.start_date = { lte: dayStart };
      where.end_date = { gte: dayStart };
      where.status = 'ongoing';
    }
    return this.prisma.industry_attachments.findMany({
      where,
      include: { students: { select: STUDENT_IDENTITY_SELECT } },
      orderBy: { start_date: 'desc' },
      take: 100,
    });
  }

  async findAttachmentById(id: string, tenantId: string) {
    const attachment = await this.prisma.industry_attachments.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        attachment_logbooks: { orderBy: { entry_date: 'desc' } },
      },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    return attachment;
  }

  async updateAttachment(
    id: string,
    tenantId: string,
    data: AttachmentUpdateInput,
  ) {
    const existing = await this.findAttachmentById(id, tenantId);
    // R91: a PATCH moving only one bound must not invert the stored span.
    assertMergedAttachmentDateOrder(existing, data);
    // R55-sib: explicit allowlist of the real industry_attachments columns — a
    // raw `...data` spread previously passed unknown fields (e.g. the phantom
    // `notes`) straight to Prisma and 500'd. Only set fields actually supplied.
    const updateData: Prisma.industry_attachmentsUncheckedUpdateInput = {
      updated_at: new Date(),
    };
    if (data.company_name !== undefined)
      updateData.company_name = data.company_name;
    if (data.start_date !== undefined)
      updateData.start_date = new Date(data.start_date);
    if (data.end_date !== undefined)
      updateData.end_date = new Date(data.end_date);
    // R63: status is NOT written here — it is not in AttachmentUpdateInput.
    return this.prisma.industry_attachments.update({
      where: { id },
      data: updateData,
    });
  }

  // Each transition is an atomic compare-and-set (transitionAttachmentStatus):
  // guarded updateMany scoped by tenant_id + the expected source status, then a
  // re-read. A concurrent double-flip -> 409; absent/foreign row -> 404.
  async approveAttachment(id: string, tenantId: string, approverId: string) {
    const approvalDate = await startOfTenantLocalDay(this.prisma, tenantId);
    return transitionAttachmentStatus(
      this.prisma,
      id,
      tenantId,
      'pending',
      {
        status: 'approved',
        approved_by: approverId,
        approval_date: approvalDate,
      },
      'Attachment is not pending approval',
    );
  }

  async startAttachment(id: string, tenantId: string) {
    return transitionAttachmentStatus(
      this.prisma,
      id,
      tenantId,
      'approved',
      { status: 'ongoing' },
      'Attachment must be approved first',
    );
  }

  async completeAttachment(
    id: string,
    tenantId: string,
    evaluationScore: number,
  ) {
    return transitionAttachmentStatus(
      this.prisma,
      id,
      tenantId,
      'ongoing',
      { status: 'completed', final_score: evaluationScore },
      'Attachment is not ongoing',
    );
  }

  async gradeAttachment(
    id: string,
    tenantId: string,
    scores: {
      industry_supervisor_score: number;
      institution_assessor_score: number;
    },
  ) {
    const finalScore =
      (scores.industry_supervisor_score + scores.institution_assessor_score) /
      2;
    return transitionAttachmentStatus(
      this.prisma,
      id,
      tenantId,
      'ongoing',
      {
        industry_supervisor_score: scores.industry_supervisor_score,
        institution_assessor_score: scores.institution_assessor_score,
        final_score: finalScore,
        status: 'completed',
        updated_at: new Date(),
      },
      'Attachment must be ongoing to grade',
    );
  }
}
