import { NotFoundException, ConflictException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { ApproveAttachmentDto } from './dto/approve-attachment.dto';
import {
  attachmentOrganizationWhere,
  TvetOrganizationCaller,
} from './tvet-organization-scope.helper';
import { gateApprovalEvidence } from './tvet-placement-evidence.helper';
import { assertApproverNotConflicted } from './tvet-placement-conflict.helper';

type ApprovalArgs = {
  id: string;
  tenantId: string;
  approverId: string;
  input: ApproveAttachmentDto;
  approvalDate: Date;
  organizationScope?: TvetOrganizationCaller['organizationScope'];
};

function findApprovalByIntent(
  prisma: PrismaService,
  tenantId: string,
  placementId: string,
  intentId: string,
) {
  return prisma.placement_approvals.findFirst({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      intent_id: intentId,
    },
  });
}

/** Re-read the placement with the PII clamp the transition route always used. */
function withPlacement<T>(
  prisma: PrismaService,
  approval: T,
  id: string,
  tenantId: string,
  organizationWhere: Record<string, unknown>,
) {
  return prisma.industry_attachments
    .findFirst({
      where: { id, tenant_id: tenantId, ...organizationWhere },
      include: {
        // PII clamp: TEACHER reaches this route; identity fields only.
        students: { select: STUDENT_IDENTITY_SELECT },
        attachment_logbooks: { orderBy: { entry_date: 'desc' } },
      },
    })
    .then((attachment) => ({ approval, attachment }));
}

/**
 * FR-003/FR-004: one reasoned, versioned approval. A retried intent returns the
 * stored decision; a proposer, a stale base version or a non-pending placement
 * is refused with a typed code and writes nothing. The status flip, the
 * decision row and its audit row commit in one transaction.
 */
export async function approveAttachmentOnce(
  prisma: PrismaService,
  audit: AuditService,
  args: ApprovalArgs,
) {
  const { id, tenantId, approverId, input } = args;
  const organizationWhere = args.organizationScope
    ? attachmentOrganizationWhere(args.organizationScope)
    : {};
  const replay = await findApprovalByIntent(
    prisma,
    tenantId,
    id,
    input.intent_id,
  );
  if (replay)
    return withPlacement(prisma, replay, id, tenantId, organizationWhere);

  const row = await prisma.industry_attachments.findFirst({
    where: { id, tenant_id: tenantId, ...organizationWhere },
    select: {
      id: true,
      status: true,
      proposed_by: true,
      student_id: true,
      placement_version: true,
      enrollment_id: true,
      site_partner_id: true,
      requirement_version: true,
    },
  });
  if (!row) throw new NotFoundException('Attachment not found');
  await assertApproverNotConflicted(
    prisma,
    tenantId,
    { id, proposedBy: row.proposed_by, studentId: row.student_id },
    approverId,
  );
  if (row.status !== 'pending') {
    throw new ConflictException('Attachment is not pending approval');
  }
  if (row.placement_version !== input.base_version) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'Placement changed since the base version was read',
      { currentVersion: row.placement_version },
    );
  }
  // FR-001/FR-002/FR-004: approval needs current site AND plan evidence for
  // every class the bound requirement version demands, and the approver's
  // reviewed snapshot (when supplied) must still be the current one.
  const gate = await gateApprovalEvidence(
    prisma,
    {
      id,
      tenant_id: tenantId,
      enrollment_id: row.enrollment_id,
      site_partner_id: row.site_partner_id,
      requirement_version: row.requirement_version,
    },
    input.evidence_versions,
    new Date(),
  );

  let decision;
  try {
    decision = await prisma.$transaction(async (tx) => {
      const claim = await tx.industry_attachments.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          status: 'pending',
          placement_version: input.base_version,
          ...organizationWhere,
        },
        data: {
          status: 'approved',
          approved_by: approverId,
          approval_date: args.approvalDate,
          placement_version: { increment: 1 },
        },
      });
      if (claim.count === 0) {
        throw new DomainException(
          ErrorCode.WORKFLOW_VERSION_STALE,
          'Placement changed since the base version was read',
        );
      }
      const decision = await tx.placement_approvals.create({
        data: {
          tenant_id: tenantId,
          placement_id: id,
          intent_id: input.intent_id,
          base_version: input.base_version,
          actor_id: approverId,
          reason: input.reason,
          evidence_versions: gate.versions,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: approverId,
          action: 'UPDATE',
          resourceType: 'industry_attachment',
          resourceId: id,
          changes: {
            decision: 'approved',
            intent_id: input.intent_id,
            base_version: input.base_version,
          },
        },
        { tx },
      );
      return decision;
    });
  } catch (err) {
    // A concurrent retry of this same intent may have committed first: its
    // stored decision is the answer, not the stale-version error it caused.
    const prior = await findApprovalByIntent(
      prisma,
      tenantId,
      id,
      input.intent_id,
    );
    if (prior)
      return withPlacement(prisma, prior, id, tenantId, organizationWhere);
    throw err;
  }
  return withPlacement(prisma, decision, id, tenantId, organizationWhere);
}
