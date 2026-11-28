import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  CONTRIBUTION_FAMILIES,
  FORBIDDEN_TAX_AND_AMOUNT_KEYS,
  refusalAudit,
  validateFamilyReferences,
  verifyRelationship,
  type RelationshipFacts,
} from '../common/graph-alumni-contribution-model-policy-helper';
import {
  lifecycleStateFor,
  projectOffer,
  taxTreatmentFor,
} from './alumni-contribution-model-rules.helper';
import { assertAlumniInScope } from './alumni-organization-scope.helper';
import type { CreateContributionOfferDto } from './dto/alumni-contribution-model.dto';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL D3 - offer operation (US-44.1, US-44.2, FR-004).
 *
 * Creates one OFFERED contribution family record. It writes nothing before the
 * family reference, the alumnus scope, the relationship version and the school
 * calendar have all been verified. Refusals are audited by code only.
 */

export interface SchoolCalendar {
  timezone: string;
  timezone_calendar_version: string;
}

/** Adapters for facts owned by other features. */
export interface ContributionModelPorts {
  relationshipFacts(
    tenantId: string,
    relationshipVersionId: string,
  ): Promise<RelationshipFacts | null>;
  schoolCalendar(
    tenantId: string,
    organizationId: string,
  ): Promise<SchoolCalendar | null>;
}

/**
 * No provider is configured in this build. Relationship versions belong to
 * BPB-ALUMNI-PROFILE-CONSENT and the school calendar version has no record yet
 * (LB-07 values are refused until configured). Both lookups answer null, so
 * the offer operation refuses rather than guessing.
 */
export const UNCONFIGURED_CONTRIBUTION_PORTS: ContributionModelPorts = {
  relationshipFacts: () => Promise.resolve(null),
  schoolCalendar: () => Promise.resolve(null),
};

export interface OfferDeps {
  prisma: PrismaService;
  audit: AuditService;
  ports: ContributionModelPorts;
}

export interface OfferContext {
  tenantId: string;
  alumniId: string;
  actorUserId: string | null;
  scope: ActorOrganizationScope | undefined;
}

async function refuse(
  deps: OfferDeps,
  ctx: OfferContext,
  code: string,
): Promise<void> {
  // Audit fact carries the code and operation only; no alumnus or family id.
  const fact = refusalAudit('contribution.offer', code);
  await deps.audit.logAwait(
    {
      tenantId: ctx.tenantId,
      userId: ctx.actorUserId,
      action: 'CREATE',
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

export async function offerContribution(
  deps: OfferDeps,
  ctx: OfferContext,
  body: CreateContributionOfferDto,
) {
  // FR-009 / US-44.4: tax or typed-amount keys never reach the write. The
  // global whitelist pipe refuses them first; this is the service-side guard.
  const forbidden = FORBIDDEN_TAX_AND_AMOUNT_KEYS.filter(
    (key) => key in (body as object),
  );
  if (forbidden.length > 0) {
    throw new BadRequestException({
      message: 'Validation failed',
      errors: forbidden.map((field) => ({
        field,
        constraints: { whitelistValidation: 'property should not exist' },
      })),
    });
  }

  const verdict = validateFamilyReferences({
    in_kind: body.in_kind_aggregate_id,
    engagement: body.engagement_aggregate_id,
    finance: body.finance_settlement_id,
  });
  // Finance is never offered: money enters only through a settlement reference.
  // The discriminator must name the same family as the single reference.
  if (
    !verdict.ok ||
    verdict.family === 'finance' ||
    !CONTRIBUTION_FAMILIES.includes(body.family) ||
    body.family !== verdict.family
  ) {
    await refuse(deps, ctx, 'contribution_family_invalid');
    throw new UnprocessableEntityException({
      code: 'contribution_family_invalid',
    });
  }

  const leafOrganizationId = await assertAlumniInScope(
    deps.prisma,
    ctx.tenantId,
    ctx.alumniId,
    ctx.scope,
  );

  const facts = await deps.ports.relationshipFacts(
    ctx.tenantId,
    body.relationship_version_id,
  );
  if (!verifyRelationship(facts, ctx.alumniId).ok) {
    await refuse(deps, ctx, 'relationship_stale');
    throw new ConflictException({ code: 'relationship_stale' });
  }

  const calendar = leafOrganizationId
    ? await deps.ports.schoolCalendar(ctx.tenantId, leafOrganizationId)
    : null;
  if (!leafOrganizationId || !calendar) {
    await refuse(deps, ctx, 'school_calendar_unconfigured');
    throw new ConflictException({ code: 'school_calendar_unconfigured' });
  }

  const now = new Date();
  const created = await deps.prisma.$transaction(async (tx) => {
    const family = await tx.alumni_contribution_families.create({
      data: {
        tenant_id: ctx.tenantId,
        alumni_id: ctx.alumniId,
        leaf_organization_id: leafOrganizationId,
        family: verdict.family,
        state: lifecycleStateFor(verdict.family, 'OFFERED'),
        relationship_version_id: body.relationship_version_id,
        in_kind_aggregate_id: body.in_kind_aggregate_id ?? null,
        engagement_aggregate_id: body.engagement_aggregate_id ?? null,
      },
      select: { id: true },
    });
    await tx.alumni_contribution_instants.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: leafOrganizationId,
        contribution_family_id: family.id,
        kind: 'offer',
        instant_utc: now,
        local_value: localValue(now, calendar.timezone),
        timezone_calendar_version: calendar.timezone_calendar_version,
        source: 'offer_operation',
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: ctx.tenantId,
        userId: ctx.actorUserId,
        action: 'CREATE',
        resourceType: 'alumni_contribution_family',
        resourceId: family.id,
      },
      { tx },
    );
    return family.id;
  });

  return {
    id: created,
    ...projectOffer(verdict.family),
    tax_treatment: taxTreatmentFor({}),
  };
}
