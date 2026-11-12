import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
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

  /**
   * FR-012: completing a placement by writing a score is retired. `completed`
   * is only ever recorded by the outcome transition
   * (POST /tvet/attachments/:id/outcomes) after the approved schema's rule is
   * met; nothing here writes a status or a final score.
   */
  completeAttachment(): never {
    throw new DomainException(
      ErrorCode.PLACEMENT_OUTCOME_REQUIRED,
      'Completing a placement by score is retired; record an outcome with a reason and evidence',
      { replacement: 'POST /tvet/attachments/:id/outcomes' },
    );
  }

  /**
   * FR-011/BR-03: the plain average of two 0-100 scores that also completed the
   * placement is retired. Component outcomes are recorded against the approved
   * schema (POST /tvet/attachments/:id/assessments) and a completion only ever
   * comes from the outcome transition.
   */
  gradeAttachment(): never {
    throw new DomainException(
      ErrorCode.PLACEMENT_SCHEMA_MISMATCH,
      'The two-score average grade is retired; record component outcomes against the approved schema',
      { replacement: 'POST /tvet/attachments/:id/assessments' },
    );
  }
}
