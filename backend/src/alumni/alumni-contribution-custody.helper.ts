import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  refusalAudit,
  verifyRelationship,
} from '../common/graph-alumni-contribution-model-policy-helper';
import { canTransition } from './alumni-contribution-model-rules.helper';
import { requireAlumniScope } from './alumni-organization-scope.helper';
import {
  appendContributionTransition,
  rethrowUniqueRace,
} from './alumni-contribution-engagement-write.helper';
import type { CompleteInKindDto } from './dto/alumni-contribution-custody.dto';
import {
  UNCONFIGURED_CONTRIBUTION_PORTS,
  type ContributionModelPorts,
} from './alumni-contribution-model.helper';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - in-kind custody completion (FR-008, US-44.4).
 *
 * Completion attaches independent evidence that custody actually passed to the
 * school. It moves ACCEPTED -> CUSTODY_CONFIRMED by compare-and-swap, cites the
 * latest acceptance version, and never edits an acceptance or the offer. Shared
 * loading and refusal audit for the custody operations live here.
 */

export interface CustodyContext {
  tenantId: string;
  actorUserId: string | null;
  scope: ActorOrganizationScope | undefined;
}

export interface CustodyDeps {
  prisma: PrismaService;
  audit: AuditService;
  /**
   * Relationship facts for the FR-003 re-check. Absent means unconfigured:
   * every lookup answers null and the transition is refused (deny by default).
   */
  ports?: Pick<ContributionModelPorts, 'relationshipFacts'>;
}

/**
 * FR-003: every custody transition re-checks the current principal-to-alumnus
 * relationship version and records it on the transition. A stale, withdrawn
 * or foreign version is refused before any write.
 */
export async function assertCustodyRelationship(
  deps: CustodyDeps,
  ctx: CustodyContext,
  operation: string,
  relationshipVersionId: string,
  alumniId: string,
): Promise<void> {
  const ports = deps.ports ?? UNCONFIGURED_CONTRIBUTION_PORTS;
  const facts = await ports.relationshipFacts(
    ctx.tenantId,
    relationshipVersionId,
  );
  if (!verifyRelationship(facts, alumniId).ok) {
    await auditRefusal(deps, ctx, operation, 'relationship_stale');
    throw new ConflictException({ code: 'relationship_stale' });
  }
}

/** Tenant + school scoped load of an in-kind family; out of scope answers 404. */
export async function loadInKindFamily(
  prisma: PrismaService,
  tenantId: string,
  rawScope: ActorOrganizationScope | undefined,
  familyId: string,
) {
  const scope = requireAlumniScope(rawScope);
  const family = await prisma.alumni_contribution_families.findFirst({
    where: {
      id: familyId,
      tenant_id: tenantId,
      family: 'in_kind',
      ...(scope.tenantWide
        ? {}
        : { leaf_organization_id: { in: scope.organizationIds } }),
    },
    select: {
      id: true,
      state: true,
      alumni_id: true,
      leaf_organization_id: true,
    },
  });
  // A record without a leaf school cannot bind FR-003 scope: not found.
  if (!family || !family.leaf_organization_id) {
    throw new NotFoundException('Contribution not found');
  }
  return { ...family, leaf_organization_id: family.leaf_organization_id };
}

/** Refusal audit: the code and operation only, no family or alumnus identifier. */
export async function auditRefusal(
  deps: CustodyDeps,
  ctx: CustodyContext,
  operation: string,
  code: string,
): Promise<void> {
  const fact = refusalAudit(operation, code);
  await deps.audit.logAwait(
    {
      tenantId: ctx.tenantId,
      userId: ctx.actorUserId,
      action: 'UPDATE',
      resourceType: `alumni_contribution_refusal:${fact.code}`,
    },
    { failClosed: true },
  );
}

export async function completeInKindCustody(
  deps: CustodyDeps,
  ctx: CustodyContext,
  familyId: string,
  body: CompleteInKindDto,
) {
  const family = await loadInKindFamily(
    deps.prisma,
    ctx.tenantId,
    ctx.scope,
    familyId,
  );

  // Replay runs before the state check: after a lost response the family is
  // already CUSTODY_CONFIRMED and the same intent returns the original record.
  const replay = await deps.prisma.in_kind_custody_completions.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    select: {
      id: true,
      contribution_family_id: true,
      acceptance_version_no: true,
      custody_outcome: true,
    },
  });
  if (replay) {
    if (replay.contribution_family_id !== familyId) {
      throw new ConflictException({ code: 'intent_replay_mismatch' });
    }
    return completionView(familyId, replay);
  }

  if (!canTransition('in_kind', family.state, 'CUSTODY_CONFIRMED')) {
    await auditRefusal(
      deps,
      ctx,
      'contribution.complete',
      'contribution_state_conflict',
    );
    throw new ConflictException({ code: 'contribution_state_conflict' });
  }
  if (!ctx.actorUserId) {
    throw new ForbiddenException('An authenticated actor is required');
  }
  await assertCustodyRelationship(
    deps,
    ctx,
    'contribution.complete',
    body.relationship_version_id,
    family.alumni_id,
  );

  const latest = await deps.prisma.in_kind_acceptance_versions.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: family.leaf_organization_id,
      contribution_family_id: familyId,
    },
    orderBy: { version_no: 'desc' },
    select: { version_no: true },
  });
  if (!latest) {
    await auditRefusal(
      deps,
      ctx,
      'contribution.complete',
      'contribution_state_conflict',
    );
    throw new ConflictException({ code: 'contribution_state_conflict' });
  }
  if (
    body.expected_version !== undefined &&
    body.expected_version !== latest.version_no
  ) {
    throw new ConflictException({ code: 'contribution_version_conflict' });
  }

  const now = new Date();
  const actorUserId = ctx.actorUserId;
  const created = await deps.prisma
    .$transaction(async (tx) => {
      const moved = await tx.alumni_contribution_families.updateMany({
        where: {
          id: familyId,
          tenant_id: ctx.tenantId,
          leaf_organization_id: family.leaf_organization_id,
          state: 'ACCEPTED',
        },
        data: { state: 'CUSTODY_CONFIRMED' },
      });
      if (moved.count !== 1) {
        throw new ConflictException({ code: 'contribution_state_conflict' });
      }
      // FR-001: append-only transition row in the same transaction.
      await appendContributionTransition(tx, {
        tenantId: ctx.tenantId,
        organizationId: family.leaf_organization_id,
        familyId,
        fromState: 'ACCEPTED',
        toState: 'CUSTODY_CONFIRMED',
        actorId: actorUserId,
        intentId: body.intent_id,
        requestDigest: null,
        reason: null,
        relationshipVersionId: body.relationship_version_id,
      });
      const row = await tx.in_kind_custody_completions.create({
        data: {
          tenant_id: ctx.tenantId,
          organization_id: family.leaf_organization_id,
          contribution_family_id: familyId,
          acceptance_version_no: latest.version_no,
          evidence_reference: body.evidence_reference,
          custody_outcome: body.custody_outcome,
          completed_by_user_id: ctx.actorUserId,
          intent_id: body.intent_id,
          completed_at: now,
        },
        select: {
          id: true,
          acceptance_version_no: true,
          custody_outcome: true,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: ctx.tenantId,
          userId: ctx.actorUserId,
          action: 'UPDATE',
          resourceType: 'alumni_contribution_family',
          resourceId: familyId,
        },
        { tx },
      );
      return row;
    })
    .catch(rethrowUniqueRace);
  return completionView(familyId, created);
}

function completionView(
  familyId: string,
  completion: {
    id?: string;
    acceptance_version_no: number;
    custody_outcome: string;
  },
) {
  return {
    id: familyId,
    completion_id: completion.id ?? null,
    state: 'CUSTODY_CONFIRMED' as const,
    acceptance_version: completion.acceptance_version_no,
    custody_outcome: completion.custody_outcome,
  };
}
