import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { assertMergedAttachmentDateOrder } from './tvet-attachments.helpers';
import {
  attachmentOrganizationWhere,
  TvetOrganizationCaller,
} from './tvet-organization-scope.helper';

export interface AttachmentUpdateInput {
  company_name?: string;
  start_date?: string;
  end_date?: string;
}

/** Organization-scoped attachment reads and mutable-field update. */
export class TvetAttachmentsCrudHelper {
  constructor(protected readonly prisma: PrismaService) {}

  async findAttachments(
    tenantId: string,
    filters?: {
      studentId?: string;
      status?: string;
      supervisorId?: string;
      upcoming?: boolean;
      ongoing?: boolean;
    },
    caller?: TvetOrganizationCaller,
  ) {
    const where: Prisma.industry_attachmentsWhereInput = {
      tenant_id: tenantId,
      ...(caller ? attachmentOrganizationWhere(caller.organizationScope) : {}),
    };
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.status) where.status = filters.status;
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

  async findAttachmentById(
    id: string,
    tenantId: string,
    caller?: TvetOrganizationCaller,
  ) {
    const attachment = await this.prisma.industry_attachments.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...(caller
          ? attachmentOrganizationWhere(caller.organizationScope)
          : {}),
      },
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        attachment_logbooks: {
          where: { tenant_id: tenantId },
          orderBy: { entry_date: 'desc' },
        },
      },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    return attachment;
  }

  async updateAttachment(
    id: string,
    tenantId: string,
    data: AttachmentUpdateInput,
    caller?: TvetOrganizationCaller,
  ) {
    const existing = await this.findAttachmentById(id, tenantId, caller);
    assertMergedAttachmentDateOrder(existing, data);
    const updateData: Prisma.industry_attachmentsUncheckedUpdateInput = {
      updated_at: new Date(),
    };
    if (data.company_name !== undefined)
      updateData.company_name = data.company_name;
    if (data.start_date !== undefined)
      updateData.start_date = new Date(data.start_date);
    if (data.end_date !== undefined)
      updateData.end_date = new Date(data.end_date);
    return this.prisma.industry_attachments.update({
      where: { id, tenant_id: tenantId },
      data: updateData,
    });
  }
}
