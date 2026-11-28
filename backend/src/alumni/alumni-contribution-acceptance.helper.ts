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
import {
  canTransition,
  verifyAcceptancePolicy,
} from './alumni-contribution-model-rules.helper';
import { requireAlumniScope } from './alumni-organization-scope.helper';
import type { ContributionModelPorts } from './alumni-contribution-model.helper';
import type { AcceptContributionDto } from './dto/alumni-contribution-model.dto';
import {
  acceptedView,
  writeInKindAcceptance,
} from './alumni-contribution-acceptance-write.helper';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - in-kind acceptance (US-44.4, FR-008).
 *
 * Accepting an in-kind offer writes one versioned acceptance that cites the
 * approved valuation policy version of the leaf school. Nothing is written
 * before the offer is in scope, OFFERED, under an approved policy, and checked
 * against the offering alumnus (no self-acceptance). Refusals are audited by
 * code only. An acceptance never establishes tax treatment and never settles
 * money (FR-001, FR-009). The versioned write lives in the -write helper.
 */

export interface AcceptancePorts extends Pick<
  ContributionModelPorts,
  'schoolCalendar' | 'relationshipFacts'
> {
  /** Approved valuation policy version for the school, or null (no default; LB-08). */
  approvedValuationPolicy(
    tenantId: string,
    organizationId: string,
  ): Promise<{ id: string } | null>;
  /**
   * True when the acting user is the offering alumnus, false when they are
   * not, null when no link can establish it. Null refuses (never guessed).
   */
  actorIsOfferingAlumnus(
    tenantId: string,
    alumniId: string,
    actorUserId: string,
  ): Promise<boolean | null>;
}

/** No approved policy, conflict link, relationship or calendar exists in this build. */
export const UNCONFIGURED_ACCEPTANCE_PORTS: AcceptancePorts = {
  approvedValuationPolicy: () => Promise.resolve(null),
  actorIsOfferingAlumnus: () => Promise.resolve(null),
  schoolCalendar: () => Promise.resolve(null),
  relationshipFacts: () => Promise.resolve(null),
};

export interface AcceptDeps {
  prisma: PrismaService;
  audit: AuditService;
  ports: AcceptancePorts;
}

export interface AcceptContext {
  tenantId: string;
  actorUserId: string | null;
  scope: ActorOrganizationScope | undefined;
}

async function refuse(
  deps: AcceptDeps,
  ctx: AcceptContext,
  code: string,
): Promise<void> {
  const fact = refusalAudit('contribution.accept', code);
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

export async function acceptInKindOffer(
  deps: AcceptDeps,
  ctx: AcceptContext,
  familyId: string,
  body: AcceptContributionDto,
) {
  const scope = requireAlumniScope(ctx.scope);
  // Cross-tenant and cross-school records answer 404; existence is not disclosed.
  const family = await deps.prisma.alumni_contribution_families.findFirst({
    where: {
      id: familyId,
      tenant_id: ctx.tenantId,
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
  if (!family || !family.leaf_organization_id) {
    throw new NotFoundException('Contribution not found');
  }
  const organizationId = family.leaf_organization_id;

  // Idempotent replay runs before the state check: after a lost response the
  // family is already ACCEPTED, and the same intent must return the original.
  const replay = await deps.prisma.in_kind_acceptance_versions.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    select: {
      id: true,
      version_no: true,
      contribution_family_id: true,
      custody_outcome: true,
    },
  });
  if (replay) {
    if (replay.contribution_family_id !== familyId) {
      throw new ConflictException({ code: 'intent_replay_mismatch' });
    }
    return acceptedView(familyId, replay);
  }

  if (!canTransition('in_kind', family.state, 'ACCEPTED')) {
    await refuse(deps, ctx, 'contribution_state_conflict');
    throw new ConflictException({ code: 'contribution_state_conflict' });
  }

  // FR-003: the transition binds the current principal-to-alumnus relationship
  // version. A stale, withdrawn or other-alumnus version refuses and the offer
  // remains OFFERED (no write).
  const relationship = await deps.ports.relationshipFacts(
    ctx.tenantId,
    body.relationship_version_id,
  );
  if (!verifyRelationship(relationship, family.alumni_id).ok) {
    await refuse(deps, ctx, 'relationship_stale');
    throw new ConflictException({ code: 'relationship_stale' });
  }

  const policy = await deps.ports.approvedValuationPolicy(
    ctx.tenantId,
    organizationId,
  );
  const policyVerdict = verifyAcceptancePolicy(policy?.id ?? null);
  if (!policyVerdict.ok || !policy) {
    const code = policyVerdict.ok
      ? 'valuation_policy_required'
      : policyVerdict.code;
    await refuse(deps, ctx, code);
    throw new ConflictException({ code });
  }

  if (!ctx.actorUserId) {
    throw new ForbiddenException('An authenticated acceptor is required');
  }
  const conflict = await deps.ports.actorIsOfferingAlumnus(
    ctx.tenantId,
    family.alumni_id,
    ctx.actorUserId,
  );
  if (conflict !== false) {
    const code =
      conflict === true
        ? 'acceptance_conflict_of_interest'
        : 'conflict_check_unavailable';
    await refuse(deps, ctx, code);
    throw new ConflictException({ code });
  }

  const calendar = await deps.ports.schoolCalendar(
    ctx.tenantId,
    organizationId,
  );
  if (!calendar) {
    await refuse(deps, ctx, 'school_calendar_unconfigured');
    throw new ConflictException({ code: 'school_calendar_unconfigured' });
  }

  const accepted = await writeInKindAcceptance(
    deps,
    {
      tenantId: ctx.tenantId,
      organizationId,
      actorUserId: ctx.actorUserId,
      familyId,
      policyVersionId: policy.id,
      relationshipVersionId: body.relationship_version_id,
      intentId: body.intent_id,
      expectedVersion: body.expected_version,
      calendar,
    },
    new Date(),
  );
  return acceptedView(familyId, { ...accepted, custody_outcome: 'pending' });
}
