import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import { gateApprovalEvidence } from './tvet-placement-evidence.helper';

/**
 * feature-92 FR-005: a start re-reads current authority (approval, site/plan
 * evidence at server time, the published plan obligations) and then records one
 * immutable placement_starts row in the same transaction as the status flip.
 * A retried intent returns the stored start. A start refused for lost
 * authority marks the placement under review and produces no start effect.
 */
export async function startPlacementOnce(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    id: string;
    tenantId: string;
    actorId: string;
    intentId: string;
    organizationScope?: ActorOrganizationScope;
  },
) {
  const { id, tenantId, actorId, intentId } = args;
  const scope = args.organizationScope
    ? attachmentOrganizationWhere(args.organizationScope)
    : {};
  const replay = await prisma.placement_starts.findFirst({
    where: { tenant_id: tenantId, placement_id: id, intent_id: intentId },
  });
  if (replay) return replay;

  const row = await prisma.industry_attachments.findFirst({
    where: { id, tenant_id: tenantId, ...scope },
    select: {
      id: true,
      status: true,
      placement_version: true,
      enrollment_id: true,
      site_partner_id: true,
      requirement_version: true,
    },
  });
  if (!row) throw new NotFoundException('Attachment not found');
  if (row.status !== 'approved') {
    throw new ConflictException('Attachment must be approved first');
  }
  const approval = await prisma.placement_approvals.findFirst({
    where: { tenant_id: tenantId, placement_id: id },
    orderBy: { created_at: 'desc' },
  });
  if (!approval) {
    throw new DomainException(
      ErrorCode.PLACEMENT_EVIDENCE_MISSING,
      'Placement has no recorded approval',
    );
  }

  try {
    await gateApprovalEvidence(
      prisma,
      {
        id,
        tenant_id: tenantId,
        enrollment_id: row.enrollment_id,
        site_partner_id: row.site_partner_id,
        requirement_version: row.requirement_version,
      },
      undefined,
      new Date(),
      'placement.start',
    );
  } catch (err) {
    await markUnderReview(prisma, audit, {
      id,
      tenantId,
      actorId,
      intentId,
      reason: 'authority_lost',
      scope,
    });
    throw err;
  }

  const obligations = await prisma.placement_plan_obligations.findFirst({
    where: { tenant_id: tenantId, placement_id: id },
    orderBy: { version: 'desc' },
  });
  if (!obligations) {
    throw new DomainException(
      ErrorCode.PLACEMENT_PLAN_UNCONFIGURED,
      'The plan has no published duration, attendance or evidence obligations',
    );
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const claim = await tx.industry_attachments.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          status: 'approved',
          placement_version: row.placement_version,
          ...scope,
        },
        data: {
          status: 'ongoing',
          under_review: false,
          placement_version: { increment: 1 },
        },
      });
      if (claim.count === 0) {
        throw new DomainException(
          ErrorCode.WORKFLOW_VERSION_STALE,
          'Placement changed since it was read',
        );
      }
      const start = await tx.placement_starts.create({
        data: {
          tenant_id: tenantId,
          placement_id: id,
          intent_id: intentId,
          approval_id: approval.id,
          obligations_id: obligations.id,
          obligations_version: obligations.version,
          duration_days: obligations.duration_days,
          attendance_min_percent: obligations.attendance_min_percent,
          log_frequency_days: obligations.log_frequency_days,
          min_evidence_items: obligations.min_evidence_items,
          evidence_obligations:
            obligations.evidence_obligations as Prisma.InputJsonValue,
          started_by: actorId,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: actorId,
          action: 'UPDATE',
          resourceType: 'industry_attachment',
          resourceId: id,
          changes: {
            transition: 'start',
            intent_id: intentId,
            obligations_version: obligations.version,
          },
        },
        { tx },
      );
      return start;
    });
  } catch (err) {
    // A concurrent retry of this intent may have committed first.
    const prior = await prisma.placement_starts.findFirst({
      where: { tenant_id: tenantId, placement_id: id, intent_id: intentId },
    });
    if (prior) return prior;
    throw err;
  }
}

async function markUnderReview(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    id: string;
    tenantId: string;
    actorId: string;
    intentId: string;
    reason: string;
    scope: Prisma.industry_attachmentsWhereInput;
  },
): Promise<void> {
  await prisma.industry_attachments.updateMany({
    where: { id: args.id, tenant_id: args.tenantId, ...args.scope },
    data: { under_review: true },
  });
  await audit.logAwait({
    tenantId: args.tenantId,
    userId: args.actorId,
    action: 'UPDATE',
    resourceType: 'industry_attachment',
    resourceId: args.id,
    changes: {
      transition: 'start_refused',
      reason: args.reason,
      intent_id: args.intentId,
    },
  });
}
