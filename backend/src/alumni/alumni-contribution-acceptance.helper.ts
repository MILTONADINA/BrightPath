import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { refusalAudit } from '../common/graph-alumni-contribution-model-policy-helper';
import {
  canTransition,
  projectOffer,
  verifyAcceptancePolicy,
} from '../common/graph-alumni-contribution-model-rules-helper';
import { requireAlumniScope } from './alumni-organization-scope.helper';
import type { ContributionModelPorts } from './alumni-contribution-model.helper';
import type { AcceptContributionDto } from './dto/alumni-contribution-model.dto';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - in-kind acceptance (US-44.4, FR-008).
 *
 * Accepting an in-kind offer writes one versioned acceptance that cites the
 * approved valuation policy version of the leaf school. Nothing is written
 * before the offer is in scope, OFFERED, under an approved policy, and checked
 * against the offering alumnus (no self-acceptance). Refusals are audited by
 * code only. An acceptance never establishes tax treatment and never settles
 * money (FR-001, FR-009).
 */

export interface AcceptancePorts extends Pick<
  ContributionModelPorts,
  'schoolCalendar'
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

/** No approved policy, conflict link or calendar exists in this build. */
export const UNCONFIGURED_ACCEPTANCE_PORTS: AcceptancePorts = {
  approvedValuationPolicy: async () => null,
  actorIsOfferingAlumnus: async () => null,
  schoolCalendar: async () => null,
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

function localValue(instant: Date, timezone: string): string {
  return instant
    .toLocaleString('sv-SE', { timeZone: timezone })
    .replace(' ', 'T');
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

  if (!canTransition('in_kind', family.state, 'ACCEPTED')) {
    await refuse(deps, ctx, 'contribution_state_conflict');
    throw new ConflictException({ code: 'contribution_state_conflict' });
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

  // Idempotent replay: the same intent returns the original acceptance; the
  // same intent with different effect-defining content is a conflict.
  const replay = await deps.prisma.in_kind_acceptance_versions.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    select: {
      id: true,
      version_no: true,
      contribution_family_id: true,
      valuation_policy_version_id: true,
      custody_outcome: true,
    },
  });
  if (replay) {
    if (
      replay.contribution_family_id !== familyId ||
      replay.valuation_policy_version_id !== policy?.id
    ) {
      throw new ConflictException({ code: 'intent_replay_mismatch' });
    }
    return {
      id: familyId,
      acceptance_id: replay.id,
      acceptance_version: replay.version_no,
      ...projectOffer('in_kind'),
      state: 'ACCEPTED' as const,
      custody_outcome: replay.custody_outcome,
    };
  }

  const now = new Date();
  const accepted = await deps.prisma.$transaction(async (tx) => {
    const last = await tx.in_kind_acceptance_versions.findFirst({
      where: { tenant_id: ctx.tenantId, contribution_family_id: familyId },
      orderBy: { version_no: 'desc' },
      select: { version_no: true },
    });
    const current = last?.version_no ?? 0;
    if (
      body.expected_version !== undefined &&
      body.expected_version !== current
    ) {
      throw new ConflictException({ code: 'contribution_version_conflict' });
    }
    // Compare-and-swap on the family state: only one OFFERED -> ACCEPTED wins.
    const moved = await tx.alumni_contribution_families.updateMany({
      where: { id: familyId, tenant_id: ctx.tenantId, state: 'OFFERED' },
      data: { state: 'ACCEPTED' },
    });
    if (moved.count !== 1) {
      throw new ConflictException({ code: 'contribution_state_conflict' });
    }
    const row = await tx.in_kind_acceptance_versions.create({
      data: {
        tenant_id: ctx.tenantId,
        contribution_family_id: familyId,
        version_no: current + 1,
        valuation_policy_version_id: policy!.id,
        accepted_by_user_id: ctx.actorUserId,
        custody_outcome: 'pending',
        intent_id: body.intent_id,
        accepted_at: now,
      },
      select: { id: true, version_no: true },
    });
    await tx.alumni_contribution_instants.create({
      data: {
        tenant_id: ctx.tenantId,
        contribution_family_id: familyId,
        kind: 'acceptance',
        instant_utc: now,
        local_value: localValue(now, calendar.timezone),
        timezone_calendar_version: calendar.timezone_calendar_version,
        source: 'acceptance_operation',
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
  });

  return {
    id: familyId,
    acceptance_id: accepted.id,
    acceptance_version: accepted.version_no,
    ...projectOffer('in_kind'),
    state: 'ACCEPTED' as const,
    custody_outcome: 'pending' as const,
  };
}
