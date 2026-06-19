import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  resolveAttachmentCreateData,
  AttachmentCreateInput,
} from './tvet-attachments.helpers';

// R55-sib: the only mutable industry_attachments columns the portal PATCH sends.
// Matches UpdateAttachmentDto exactly so the controller body flows in untyped
// drift would fail tsc, and there is no path for a phantom column (e.g. `notes`).
export interface AttachmentUpdateInput {
  company_name?: string;
  start_date?: string;
  end_date?: string;
  status?: string;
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
    // R86-03: idempotency BEFORE the create — industry_attachments has no natural
    // @@unique, so a retry/double-click/offline-replay would insert a duplicate
    // attachment for the same placement. Dedup on the tenant-scoped natural key
    // as resolved: (tenant_id, enrollment_id, company_name, start_date), limited
    // to active statuses (NOT terminal: completed/rejected/cancelled) so a fresh
    // placement after a prior one ended is still allowed. Tenant-scoped because
    // the Prisma DB role bypasses RLS. Return the prior row on hit.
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
    if (filters?.upcoming) {
      where.start_date = { gt: new Date() };
      where.status = { in: ['pending', 'approved'] };
    }
    if (filters?.ongoing) {
      where.start_date = { lte: new Date() };
      where.end_date = { gte: new Date() };
      where.status = 'ongoing';
    }
    return this.prisma.industry_attachments.findMany({
      where,
      include: { students: true },
      orderBy: { start_date: 'desc' },
      take: 100,
    });
  }

  async findAttachmentById(id: string, tenantId: string) {
    const attachment = await this.prisma.industry_attachments.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: true,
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
    await this.findAttachmentById(id, tenantId);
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
    if (data.status !== undefined) updateData.status = data.status;
    return this.prisma.industry_attachments.update({
      where: { id },
      data: updateData,
    });
  }

  async approveAttachment(id: string, tenantId: string, approverId: string) {
    const attachment = await this.findAttachmentById(id, tenantId);
    if (attachment.status !== 'pending')
      throw new BadRequestException('Attachment is not pending approval');
    return this.prisma.industry_attachments.update({
      where: { id },
      data: {
        status: 'approved',
        approved_by: approverId,
        approval_date: new Date(),
      },
    });
  }

  async startAttachment(id: string, tenantId: string) {
    const attachment = await this.findAttachmentById(id, tenantId);
    if (attachment.status !== 'approved')
      throw new BadRequestException('Attachment must be approved first');
    return this.prisma.industry_attachments.update({
      where: { id },
      data: { status: 'ongoing' },
    });
  }

  async completeAttachment(
    id: string,
    tenantId: string,
    evaluationScore: number,
  ) {
    const attachment = await this.findAttachmentById(id, tenantId);
    if (attachment.status !== 'ongoing')
      throw new BadRequestException('Attachment is not ongoing');
    return this.prisma.industry_attachments.update({
      where: { id },
      data: { status: 'completed', final_score: evaluationScore },
    });
  }

  async gradeAttachment(
    id: string,
    tenantId: string,
    scores: {
      industry_supervisor_score: number;
      institution_assessor_score: number;
    },
  ) {
    const attachment = await this.findAttachmentById(id, tenantId);
    if (attachment.status !== 'ongoing')
      throw new BadRequestException('Attachment must be ongoing to grade');
    const finalScore =
      (scores.industry_supervisor_score + scores.institution_assessor_score) /
      2;
    return this.prisma.industry_attachments.update({
      where: { id },
      data: {
        industry_supervisor_score: scores.industry_supervisor_score,
        institution_assessor_score: scores.institution_assessor_score,
        final_score: finalScore,
        status: 'completed',
        updated_at: new Date(),
      },
    });
  }
}
