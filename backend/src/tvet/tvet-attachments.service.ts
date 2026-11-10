import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  assertAttachmentDateOrder,
  resolveAttachmentCreateData,
  transitionAttachmentStatus,
  AttachmentCreateInput,
} from './tvet-attachments.helpers';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { createIndustryAttachmentOnce } from './tvet-attachment-create.helper';
import { approveAttachmentOnce } from './tvet-attachment-approval.helper';
import { ApproveAttachmentDto } from './dto/approve-attachment.dto';
import { TvetOrganizationCaller } from './tvet-organization-scope.helper';
import { TvetAttachmentsCrudHelper } from './tvet-attachments-crud.helper';
import { latestRequirementVersion } from './tvet-placement-evidence.helper';
import { assertSiteInTenant } from './tvet-placement-evidence-write.helper';
import { startPlacementOnce } from './tvet-placement-start.helper';
import { StartAttachmentDto } from './dto/placement-plan.dto';
export type { AttachmentUpdateInput } from './tvet-attachments-crud.helper';

@Injectable()
export class TvetAttachmentsService extends TvetAttachmentsCrudHelper {
  constructor(
    prisma: PrismaService,
    private readonly audit: AuditService,
  ) {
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
    const resolved = await resolveAttachmentCreateData(
      this.prisma,
      data,
      caller?.organizationScope,
    );
    // FR-004: the proposer is the authenticated requester, carried to the row.
    // FR-001/FR-002: the site is a tenant-scoped partner; the requirement version
    // is bound now, so a later publication cannot change this placement's duty.
    if (data.site_partner_id) {
      await assertSiteInTenant(
        this.prisma,
        data.tenant_id,
        data.site_partner_id,
      );
    }
    const createData = {
      ...resolved,
      proposed_by: data.proposed_by ?? null,
      site_partner_id: data.site_partner_id ?? null,
      requirement_version: await latestRequirementVersion(
        this.prisma,
        data.tenant_id,
        resolved.enrollment_id,
      ),
    };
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

  // FR-003/FR-004: approval is a recorded, idempotent decision bound to the
  // placement version (see tvet-attachment-approval.helper.ts). It never writes
  // `status` through the generic transition path.
  async approveAttachment(
    id: string,
    tenantId: string,
    approverId: string,
    input: ApproveAttachmentDto,
    caller?: TvetOrganizationCaller,
  ) {
    const approvalDate = await startOfTenantLocalDay(this.prisma, tenantId);
    return approveAttachmentOnce(this.prisma, this.audit, {
      id,
      tenantId,
      approverId,
      input,
      approvalDate,
      organizationScope: caller?.organizationScope,
    });
  }

  // FR-005: start revalidates authority and records an immutable start
  // (see tvet-placement-start.helper.ts); it never flips status unconditionally.
  async startAttachment(
    id: string,
    tenantId: string,
    actorId: string,
    input: StartAttachmentDto,
    caller?: TvetOrganizationCaller,
  ) {
    return startPlacementOnce(this.prisma, this.audit, {
      id,
      tenantId,
      actorId,
      intentId: input.intent_id,
      organizationScope: caller?.organizationScope,
    });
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
