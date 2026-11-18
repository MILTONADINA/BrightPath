import { ConflictException, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import { PublishPlanObligationsDto } from './dto/placement-plan.dto';

/**
 * feature-92 FR-006: plan obligations are append-only and versioned. They can
 * only be published while the placement is still pending, so an approved
 * placement keeps the obligations it was approved against. Replay by intent
 * returns the stored version; the next version must be exactly current+1.
 */
export async function publishPlanObligations(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    placementId: string;
    tenantId: string;
    actorId: string;
    input: PublishPlanObligationsDto;
    organizationScope?: ActorOrganizationScope;
  },
) {
  const { placementId, tenantId, actorId, input } = args;
  const scope = args.organizationScope
    ? attachmentOrganizationWhere(args.organizationScope)
    : {};
  const replay = await prisma.placement_plan_obligations.findFirst({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      intent_id: input.intent_id,
    },
  });
  if (replay) return replay;

  const plan = await prisma.industry_attachments.findFirst({
    where: { id: placementId, tenant_id: tenantId, ...scope },
    select: { id: true, status: true },
  });
  if (!plan) throw new NotFoundException('Attachment not found');
  if (plan.status !== 'pending') {
    throw new ConflictException(
      'Plan obligations can only change while the placement is pending',
    );
  }
  const latest = await prisma.placement_plan_obligations.findFirst({
    where: { tenant_id: tenantId, placement_id: placementId },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const currentVersion = latest?.version ?? 0;
  if (input.version !== currentVersion + 1) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'Plan obligations version does not follow the current version',
      { currentVersion },
    );
  }
  return prisma.$transaction(async (tx) => {
    const record = await tx.placement_plan_obligations.create({
      data: {
        tenant_id: tenantId,
        placement_id: placementId,
        version: input.version,
        intent_id: input.intent_id,
        duration_days: input.duration_days,
        attendance_min_percent: input.attendance_min_percent,
        log_frequency_days: input.log_frequency_days,
        min_evidence_items: input.min_evidence_items,
        evidence_obligations: input.evidence_obligations,
        published_by: actorId,
      },
    });
    await audit.logAwait(
      {
        tenantId,
        userId: actorId,
        action: 'CREATE',
        resourceType: 'placement_plan_obligations',
        resourceId: record.id,
        changes: { placement_id: placementId, version: input.version },
      },
      { tx },
    );
    return record;
  });
}
