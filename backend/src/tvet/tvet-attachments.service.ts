import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertAttachmentDateOrder,
  resolveAttachmentCreateData,
  transitionAttachmentStatus,
  AttachmentCreateInput,
} from './tvet-attachments.helpers';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { createIndustryAttachmentOnce } from './tvet-attachment-create.helper';
import { TvetOrganizationCaller } from './tvet-organization-scope.helper';
import { TvetAttachmentsCrudHelper } from './tvet-attachments-crud.helper';
export type { AttachmentUpdateInput } from './tvet-attachments-crud.helper';

@Injectable()
export class TvetAttachmentsService extends TvetAttachmentsCrudHelper {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  // R51-01: resolveAttachmentCreateData validates the student + the required
  // enrollment FK in the caller's tenant (R8-21) and maps the wire fields to the
  // real columns — the old raw spread 500'd on every call (missing enrollment_id
  // + unknown supervisor_id/notes args).
  async createAttachment(
    data: AttachmentCreateInput,
    caller?: TvetOrganizationCaller,
  ) {
    const createData = await resolveAttachmentCreateData(
      this.prisma,
      data,
      caller?.organizationScope,
    );
    // R91: reject an inverted span (end before start) before any persistence.
    assertAttachmentDateOrder(
      new Date(createData.start_date),
      new Date(createData.end_date),
    );
    // R86-03: idempotency BEFORE the create — industry_attachments has no natural
    // @@unique, so a retry/double-click/offline-replay would insert a duplicate.
    // Dedup on the tenant-scoped natural key (tenant_id, enrollment_id,
    // company_name, start_date), limited to active statuses (NOT terminal) so a fresh placement is allowed. Prior row wins.
    return createIndustryAttachmentOnce(this.prisma, createData);
  }

  // Each transition is an atomic compare-and-set (transitionAttachmentStatus):
  // guarded updateMany scoped by tenant_id + the expected source status, then a
  // re-read. A concurrent double-flip -> 409; absent/foreign row -> 404.
  async approveAttachment(
    id: string,
    tenantId: string,
    approverId: string,
    caller?: TvetOrganizationCaller,
  ) {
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
      caller?.organizationScope,
    );
  }

  async startAttachment(
    id: string,
    tenantId: string,
    caller?: TvetOrganizationCaller,
  ) {
    return transitionAttachmentStatus(
      this.prisma,
      id,
      tenantId,
      'approved',
      { status: 'ongoing' },
      'Attachment must be approved first',
      caller?.organizationScope,
    );
  }

  async completeAttachment(
    id: string,
    tenantId: string,
    evaluationScore: number,
    caller?: TvetOrganizationCaller,
  ) {
    return transitionAttachmentStatus(
      this.prisma,
      id,
      tenantId,
      'ongoing',
      { status: 'completed', final_score: evaluationScore },
      'Attachment is not ongoing',
      caller?.organizationScope,
    );
  }

  async gradeAttachment(
    id: string,
    tenantId: string,
    scores: {
      industry_supervisor_score: number;
      institution_assessor_score: number;
    },
    caller?: TvetOrganizationCaller,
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
      caller?.organizationScope,
    );
  }
}
