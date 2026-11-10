import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementSupervisorAssignmentDto } from './dto/placement-supervision.dto';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';

/** The plan's current, un-ended supervisor assignment, or null. */
export function currentSupervisorAssignment(
  prisma: PrismaService,
  tenantId: string,
  placementId: string,
) {
  return prisma.placement_supervisor_assignments.findFirst({
    where: { tenant_id: tenantId, placement_id: placementId, valid_to: null },
  });
}

/**
 * feature-92 FR-009: assign or replace the plan's supervisor of record.
 * Capability-gated (deny by default), versioned by validity window: replacing
 * closes the current row and appends the new one in one transaction with its
 * audit row. Attestations already recorded are never touched, so prior
 * versions stay attributable to the authority that signed them.
 */
export async function assignPlacementSupervisor(
  prisma: PrismaService,
  audit: AuditService,
  grants: PlacementGrantSource,
  args: {
    placementId: string;
    tenantId: string;
    actorId: string;
    input: PlacementSupervisorAssignmentDto;
    organizationScope?: ActorOrganizationScope;
  },
) {
  const { placementId, tenantId, actorId, input } = args;
  const placement = await prisma.industry_attachments.findFirst({
    where: {
      id: placementId,
      tenant_id: tenantId,
      ...(args.organizationScope
        ? attachmentOrganizationWhere(args.organizationScope)
        : {}),
    },
    select: { students: { select: { organization_id: true } } },
  });
  if (!placement) throw new NotFoundException('Attachment not found');
  const organizationId = placement.students.organization_id;
  await assertPlacementCapability(
    grants,
    { tenantId, actorId, organizationId },
    'placement.supervisor.assign',
  );

  const replay = await prisma.placement_supervisor_assignments.findFirst({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      intent_id: input.intent_id,
    },
  });
  if (replay) {
    return replayOrIntentConflict(
      replay,
      replay.kind === input.kind &&
        replay.staff_user_id === (input.staff_user_id ?? null) &&
        replay.external_contact_name ===
          (input.external_contact_name ?? null) &&
        replay.reason === input.reason,
    );
  }

  if (input.kind === 'staff') {
    const staff = await prisma.user_roles.findFirst({
      where: {
        user_id: input.staff_user_id,
        tenant_id: tenantId,
        OR: [{ organization_id: null }, { organization_id: organizationId }],
      },
      select: { id: true },
    });
    if (!staff) {
      throw new BadRequestException('Supervisor is not staff of this school');
    }
  }

  const current = await currentSupervisorAssignment(
    prisma,
    tenantId,
    placementId,
  );
  if ((current?.id ?? undefined) !== input.replaces_assignment_id) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'The supervisor assignment changed since it was read',
      { currentAssignmentId: current?.id ?? null },
    );
  }

  const now = new Date();
  try {
    return await prisma.$transaction(async (tx) => {
      if (current) {
        const closed = await tx.placement_supervisor_assignments.updateMany({
          where: {
            id: current.id,
            tenant_id: tenantId,
            placement_id: placementId,
            valid_to: null,
          },
          data: { valid_to: now },
        });
        if (closed.count === 0) {
          throw new DomainException(
            ErrorCode.WORKFLOW_VERSION_STALE,
            'The supervisor assignment changed since it was read',
          );
        }
      }
      const created = await tx.placement_supervisor_assignments.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          placement_id: placementId,
          kind: input.kind,
          staff_user_id: input.staff_user_id ?? null,
          external_contact_name: input.external_contact_name ?? null,
          valid_from: now,
          assigned_by: actorId,
          intent_id: input.intent_id,
          reason: input.reason,
          replaces_id: current?.id ?? null,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: actorId,
          action: 'CREATE',
          resourceType: 'placement_supervisor_assignment',
          resourceId: created.id,
          changes: {
            placement_id: placementId,
            kind: input.kind,
            replaces_id: current?.id ?? null,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return created;
    });
  } catch (err) {
    const prior = await prisma.placement_supervisor_assignments.findFirst({
      where: {
        tenant_id: tenantId,
        placement_id: placementId,
        intent_id: input.intent_id,
      },
    });
    if (prior) return prior;
    if (err instanceof DomainException) throw err;
    throw new ConflictException('The supervisor assignment changed');
  }
}
