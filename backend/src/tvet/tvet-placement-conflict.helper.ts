import { Logger, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DeclarePlacementConflictDto } from './dto/placement-conflict.dto';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';

/** Upper bound on declarations read per placement; beyond it approval is refused. */
const MAX_CONFLICT_DECLARATIONS = 100;

const denialLogger = new Logger('TvetPlacementAuthority');

/**
 * Denials carry the operation and the registered code only: no placement,
 * learner, actor or payload identifier (CLAUDE.md rule 8).
 */
export function logPlacementDenial(operation: string, code: string): void {
  denialLogger.warn(
    `placement authority denied operation=${operation} code=${code}`,
  );
}

/**
 * feature-92 FR-003: the actors who may not approve a placement are its
 * proposer, the learner's own account (students.profile_id) and every actor
 * with a recorded conflict declaration for it. The site supervisor has no
 * principal link in the current schema, so it is covered by declarations.
 */
async function placementConflictActors(
  prisma: PrismaService,
  tenantId: string,
  placement: { id: string; proposedBy: string | null; studentId: string },
): Promise<Set<string>> {
  const declared = await prisma.placement_conflict_declarations.findMany({
    where: { tenant_id: tenantId, placement_id: placement.id },
    select: { declared_actor_id: true },
    take: MAX_CONFLICT_DECLARATIONS + 1,
  });
  if (declared.length > MAX_CONFLICT_DECLARATIONS) {
    // Fail closed: a truncated list could hide a conflicted approver.
    logPlacementDenial(
      'placement.approve',
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
    );
    throw new DomainException(
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
      'Too many conflict declarations to evaluate; a reviewer must resolve them',
    );
  }
  const learner = await prisma.students.findFirst({
    where: { id: placement.studentId, tenant_id: tenantId },
    select: { profile_id: true },
  });
  const actors = new Set(declared.map((row) => row.declared_actor_id));
  if (placement.proposedBy) actors.add(placement.proposedBy);
  if (learner?.profile_id) actors.add(learner.profile_id);
  return actors;
}

/** Throws PLACEMENT.ACTOR.CONFLICTED when the approver is a conflicted party. */
export async function assertApproverNotConflicted(
  prisma: PrismaService,
  tenantId: string,
  placement: { id: string; proposedBy: string | null; studentId: string },
  approverId: string,
): Promise<void> {
  // Fail closed: a placement with no recorded proposer cannot prove the
  // proposer/approver separation, so it cannot be approved.
  if (placement.proposedBy === null) {
    logPlacementDenial(
      'placement.approve',
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
    );
    throw new DomainException(
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
      'The placement has no recorded proposer, so approval cannot be checked',
    );
  }
  const actors = await placementConflictActors(prisma, tenantId, placement);
  if (!actors.has(approverId)) return;
  logPlacementDenial('placement.approve', ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
  throw new DomainException(
    ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
    'A conflicted party cannot approve this placement',
  );
}

/**
 * FR-011/FR-012 independence: the learner's own account and any actor with a conflict
 * declaration for the placement cannot record an assessment or placement outcome. (The
 * proposer is a conflict for approval only, not for assessment.)
 */
export async function assertAssessorIndependent(
  prisma: PrismaService,
  tenantId: string,
  placement: { id: string; studentId: string },
  assessorId: string,
  operation: 'placement.assess' | 'placement.outcome' = 'placement.assess',
): Promise<void> {
  const actors = await placementConflictActors(prisma, tenantId, {
    ...placement,
    proposedBy: null,
  });
  if (!actors.has(assessorId)) return;
  logPlacementDenial(operation, ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
  throw new DomainException(
    ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
    'A conflicted party cannot assess this placement',
  );
}

/**
 * FR-003 write path: records a declared conflict of interest. The learner's
 * organization is read from the placement, never from the client. A retried
 * intent returns the stored row; a second declaration for the same actor
 * returns the existing one. The row and its audit commit together.
 */
export async function declarePlacementConflict(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    placementId: string;
    tenantId: string;
    declaredBy: string;
    input: DeclarePlacementConflictDto;
    organizationScope?: ActorOrganizationScope;
  },
) {
  const { placementId, tenantId, declaredBy, input } = args;
  const scope = args.organizationScope
    ? attachmentOrganizationWhere(args.organizationScope)
    : {};
  const replay = await prisma.placement_conflict_declarations.findFirst({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      intent_id: input.intent_id,
    },
  });
  if (replay) return replay;

  const placement = await prisma.industry_attachments.findFirst({
    where: { id: placementId, tenant_id: tenantId, ...scope },
    select: { students: { select: { organization_id: true } } },
  });
  if (!placement) throw new NotFoundException('Attachment not found');
  const organizationId = placement.students.organization_id;

  const existing = await prisma.placement_conflict_declarations.findFirst({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      declared_actor_id: input.actor_id,
    },
  });
  if (existing) return existing;

  try {
    return await prisma.$transaction(async (tx) => {
      const declaration = await tx.placement_conflict_declarations.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          placement_id: placementId,
          declared_actor_id: input.actor_id,
          declared_by: declaredBy,
          intent_id: input.intent_id,
          reason: input.reason,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: declaredBy,
          action: 'CREATE',
          resourceType: 'placement_conflict_declaration',
          resourceId: declaration.id,
          changes: {
            placement_id: placementId,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return declaration;
    });
  } catch (err) {
    // A concurrent retry of the same intent or actor may have committed first.
    const prior = await prisma.placement_conflict_declarations.findFirst({
      where: {
        tenant_id: tenantId,
        placement_id: placementId,
        OR: [
          { intent_id: input.intent_id },
          { declared_actor_id: input.actor_id },
        ],
      },
    });
    if (prior) return prior;
    throw err;
  }
}
