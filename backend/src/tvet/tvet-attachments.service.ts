import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import { assertAttachmentInTenant } from './tvet-attachments.helpers';

@Injectable()
export class TvetAttachmentsService {
  constructor(private prisma: PrismaService) {}

  async createAttachment(
    data: Prisma.industry_attachmentsUncheckedCreateInput,
  ) {
    // R8-21: the body student_id is a client-supplied FK — validate it belongs
    // to the caller's tenant before the create. The DB role bypasses RLS and
    // the FK only requires the student to exist in SOME tenant, so without this
    // a tenant-A caller could place an attachment against tenant-B's student
    // (row stamped tenant A); findAttachments then joins students by FK id and
    // leaks tenant-B's full student record. 404s on a missing/foreign id.
    await assertStudentInTenant(this.prisma, data.tenant_id, data.student_id);
    return this.prisma.industry_attachments.create({ data });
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
    data: Prisma.industry_attachmentsUncheckedUpdateInput,
  ) {
    await this.findAttachmentById(id, tenantId);
    return this.prisma.industry_attachments.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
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

  async addLogbookEntry(data: Prisma.attachment_logbooksUncheckedCreateInput) {
    // R8-21 (sibling): the URL-supplied attachment_id is a client FK — confirm
    // the parent attachment is in the caller's tenant before the create.
    await assertAttachmentInTenant(
      this.prisma,
      String(data.tenant_id),
      String(data.attachment_id),
    );
    return this.prisma.attachment_logbooks.create({ data });
  }

  async findLogbookEntries(attachmentId: string, tenantId = '') {
    // Fail-closed tenant scope (R4-04): always filter by tenant_id so a caller
    // in tenant A cannot read tenant B's logbook by passing a foreign
    // attachmentId. An empty tenant context matches no rows (no leak) rather
    // than returning every tenant's entries.
    return this.prisma.attachment_logbooks.findMany({
      where: { attachment_id: attachmentId, tenant_id: tenantId },
      orderBy: { entry_date: 'desc' },
      take: 100,
    });
  }

  async updateLogbookEntry(
    id: string,
    data: Prisma.attachment_logbooksUncheckedUpdateInput,
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.attachment_logbooks.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async approveLogbookEntry(id: string, approverId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.attachment_logbooks.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: { supervisor_comments: `Approved by ${approverId}` },
    });
  }
}
