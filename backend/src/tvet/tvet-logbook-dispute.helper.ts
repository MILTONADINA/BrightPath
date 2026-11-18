import { NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlacementLogDisputeDto,
  PlacementLogDisputeResolutionDto,
} from './dto/placement-supervision.dto';
import {
  assertAttachmentOwnedBySelf,
  AttachmentOwnershipContext,
  isStudentOnlyCaller,
} from './tvet-attachments.helpers';
import { entryDisputeHold } from './tvet-logbook-hold.helper';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { logPlacementDenial } from './tvet-placement-conflict.helper';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';
import { currentSupervisorAssignment } from './tvet-placement-supervisor.helper';

/**
 * feature-92 FR-009: the learner of the placement or its CURRENT staff
 * supervisor disputes one exact entry version. The dispute holds that version
 * from attestation until a human resolution is appended. A second dispute on
 * a version that is already held returns the held one.
 */
export async function raiseLogbookDispute(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    entryId: string;
    ctx: AttachmentOwnershipContext;
    input: PlacementLogDisputeDto;
  },
) {
  const { entryId, ctx, input } = args;
  const { tenantId } = ctx;
  const entry = await prisma.attachment_logbooks.findFirst({
    where: {
      id: entryId,
      tenant_id: tenantId,
      industry_attachments: ctx.organizationScope
        ? attachmentOrganizationWhere(ctx.organizationScope)
        : {},
    },
    select: {
      attachment_id: true,
      entry_version: true,
      industry_attachments: {
        select: { students: { select: { organization_id: true } } },
      },
    },
  });
  if (!entry) throw new NotFoundException('Logbook entry not found');

  let raisedAs: 'learner' | 'supervisor' = 'learner';
  if (isStudentOnlyCaller(ctx.userRoles)) {
    await assertAttachmentOwnedBySelf(prisma, ctx, entry.attachment_id);
  } else {
    const assignment = await currentSupervisorAssignment(
      prisma,
      tenantId,
      entry.attachment_id,
    );
    if (
      assignment?.kind !== 'staff' ||
      assignment.staff_user_id !== ctx.userId
    ) {
      logPlacementDenial(
        'placement.dispute.raise',
        ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT,
      );
      throw new DomainException(
        ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT,
        'Only the placement learner or its current supervisor can dispute an entry',
      );
    }
    raisedAs = 'supervisor';
  }

  const replay = await prisma.placement_log_disputes.findFirst({
    where: {
      tenant_id: tenantId,
      logbook_id: entryId,
      intent_id: input.intent_id,
    },
  });
  if (replay) {
    return replayOrIntentConflict(
      replay,
      replay.raised_by === ctx.userId &&
        replay.entry_version === input.entry_version &&
        replay.reason === input.reason,
    );
  }
  if (entry.entry_version !== input.entry_version) {
    throw new DomainException(
      ErrorCode.PLACEMENT_ENTRY_VERSION_STALE,
      'The log entry changed since the version was read',
      { currentVersion: entry.entry_version },
    );
  }
  const hold = await entryDisputeHold(
    prisma,
    tenantId,
    entryId,
    entry.entry_version,
  );
  if (hold.open) return hold.open;

  return prisma.$transaction(async (tx) => {
    const dispute = await tx.placement_log_disputes.create({
      data: {
        tenant_id: tenantId,
        organization_id: entry.industry_attachments.students.organization_id,
        logbook_id: entryId,
        entry_version: entry.entry_version,
        raised_by: ctx.userId,
        raised_as: raisedAs,
        reason: input.reason,
        intent_id: input.intent_id,
      },
    });
    await audit.logAwait(
      {
        tenantId,
        userId: ctx.userId,
        action: 'CREATE',
        resourceType: 'placement_log_dispute',
        resourceId: dispute.id,
        changes: {
          logbook_id: entryId,
          entry_version: entry.entry_version,
          raised_as: raisedAs,
          intent_id: input.intent_id,
        },
      },
      { tx },
    );
    return dispute;
  });
}

/**
 * FR-009: a human resolution of a dispute. Capability-gated (deny by default)
 * and independent: the party who raised the dispute cannot resolve it. A
 * dispute resolves once; nothing resolves it by elapsed time.
 */
export async function resolveLogbookDispute(
  prisma: PrismaService,
  audit: AuditService,
  grants: PlacementGrantSource,
  args: {
    disputeId: string;
    tenantId: string;
    actorId: string;
    input: PlacementLogDisputeResolutionDto;
    organizationScope?: ActorOrganizationScope;
  },
) {
  const { disputeId, tenantId, actorId, input } = args;
  const dispute = await prisma.placement_log_disputes.findFirst({
    where: {
      id: disputeId,
      tenant_id: tenantId,
      attachment_logbooks: {
        industry_attachments: args.organizationScope
          ? attachmentOrganizationWhere(args.organizationScope)
          : {},
      },
    },
    include: { resolutions: true },
  });
  if (!dispute) throw new NotFoundException('Dispute not found');
  await assertPlacementCapability(
    grants,
    { tenantId, actorId, organizationId: dispute.organization_id },
    'placement.dispute.adjudicate',
  );

  const resolved = dispute.resolutions[0];
  if (resolved) {
    if (resolved.intent_id !== input.intent_id) {
      throw new DomainException(
        ErrorCode.WORKFLOW_VERSION_STALE,
        'The dispute is already resolved',
      );
    }
    return replayOrIntentConflict(
      resolved,
      resolved.outcome === input.outcome && resolved.reason === input.reason,
    );
  }
  if (dispute.raised_by === actorId) {
    logPlacementDenial(
      'placement.dispute.resolve',
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
    );
    throw new DomainException(
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
      'The party who raised a dispute cannot resolve it',
    );
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const row = await tx.placement_log_dispute_resolutions.create({
        data: {
          tenant_id: tenantId,
          organization_id: dispute.organization_id,
          dispute_id: disputeId,
          outcome: input.outcome,
          reason: input.reason,
          resolved_by: actorId,
          intent_id: input.intent_id,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: actorId,
          action: 'CREATE',
          resourceType: 'placement_log_dispute_resolution',
          resourceId: row.id,
          changes: {
            dispute_id: disputeId,
            outcome: input.outcome,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return row;
    });
  } catch (err) {
    const prior = await prisma.placement_log_dispute_resolutions.findFirst({
      where: { tenant_id: tenantId, dispute_id: disputeId },
    });
    if (prior && prior.intent_id === input.intent_id) return prior;
    if (prior) {
      throw new DomainException(
        ErrorCode.WORKFLOW_VERSION_STALE,
        'The dispute is already resolved',
      );
    }
    throw err;
  }
}
