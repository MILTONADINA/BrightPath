import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  refusalAudit,
  verifyRelationship,
} from '../common/graph-alumni-contribution-model-policy-helper';
import {
  reconcileFinanceClaim,
  reconcileFinanceReferences,
  type FinanceReferenceFacts,
  type FinanceSettlementFacts,
} from '../common/graph-alumni-contribution-model-rules-helper';
import { assertAlumniInScope } from './alumni-organization-scope.helper';
import type { ContributionModelPorts } from './alumni-contribution-model.helper';
import type { LinkFinanceContributionDto } from './dto/alumni-contribution-model.dto';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - finance link (FR-005, US-44.3).
 *
 * A monetary contribution is created only from an exact finance settlement of
 * the same currency. The typed claim carries no amount: the settlement is the
 * only money source. An unresolved or incompatible reference leaves the claim
 * unproved, so nothing is created and the refusal is audited by code only.
 */

export interface FinanceLinkPorts extends Pick<
  ContributionModelPorts,
  'relationshipFacts' | 'schoolCalendar'
> {
  /** The exact settlement, or null when unresolved. No provider is wired (OWNER-PROVIDER-001). */
  financeSettlement(
    tenantId: string,
    settlementId: string,
  ): Promise<FinanceSettlementFacts | null>;
  /**
   * A restricted allocation, mandate or correction/refund in the tenant's
   * finance ledger (FR-006), or null when it does not resolve.
   */
  financeReference(
    tenantId: string,
    referenceId: string,
  ): Promise<FinanceReferenceFacts | null>;
}

/** No finance, relationship or calendar adapter exists in this build: every link refuses. */
export const UNCONFIGURED_FINANCE_LINK_PORTS: FinanceLinkPorts = {
  relationshipFacts: async () => null,
  schoolCalendar: async () => null,
  financeSettlement: async () => null,
  financeReference: async () => null,
};

export interface FinanceLinkDeps {
  prisma: PrismaService;
  audit: AuditService;
  ports: FinanceLinkPorts;
}

export interface FinanceLinkContext {
  tenantId: string;
  actorUserId: string | null;
  scope: ActorOrganizationScope | undefined;
}

async function refuse(
  deps: FinanceLinkDeps,
  ctx: FinanceLinkContext,
  code: string,
): Promise<void> {
  const fact = refusalAudit('contribution.link-finance', code);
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

export async function linkFinanceContribution(
  deps: FinanceLinkDeps,
  ctx: FinanceLinkContext,
  body: LinkFinanceContributionDto,
) {
  const leafOrganizationId = await assertAlumniInScope(
    deps.prisma,
    ctx.tenantId,
    body.alumni_id,
    ctx.scope,
  );

  const relationship = await deps.ports.relationshipFacts(
    ctx.tenantId,
    body.relationship_version_id,
  );
  if (!verifyRelationship(relationship, body.alumni_id).ok) {
    await refuse(deps, ctx, 'relationship_stale');
    throw new ConflictException({ code: 'relationship_stale' });
  }

  const settlement = await deps.ports.financeSettlement(
    ctx.tenantId,
    body.finance_settlement_id,
  );
  const claim = reconcileFinanceClaim(body.currency, settlement);
  if (!claim.proved) {
    const code =
      settlement && settlement.currency !== body.currency
        ? 'contribution_currency_incompatible'
        : 'finance_reference_unreconciled';
    await refuse(deps, ctx, code);
    throw new UnprocessableEntityException({ code });
  }

  // FR-006: every other supplied finance reference must resolve to the same
  // ledger and currency, or the claim stays unproved and nothing is written.
  const refIds = [
    body.restricted_allocation_id,
    body.mandate_id,
    body.correction_id,
  ];
  const refFacts = await Promise.all(
    refIds
      .filter((id): id is string => id !== undefined)
      .map((id) => deps.ports.financeReference(ctx.tenantId, id)),
  );
  const refVerdict = reconcileFinanceReferences(body.currency, refFacts);
  if (!refVerdict.proved && refVerdict.code) {
    await refuse(deps, ctx, refVerdict.code);
    throw new UnprocessableEntityException({ code: refVerdict.code });
  }

  // One settlement backs one contribution. The same alumnus repeating the
  // link is a replay (same record); another alumnus is a conflict.
  const linked = await deps.prisma.alumni_contribution_families.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      finance_settlement_id: body.finance_settlement_id,
    },
    select: { id: true, alumni_id: true, state: true },
  });
  if (linked) {
    if (linked.alumni_id === body.alumni_id) {
      return { id: linked.id, family: 'finance', state: linked.state };
    }
    await refuse(deps, ctx, 'finance_reference_already_linked');
    throw new ConflictException({ code: 'finance_reference_already_linked' });
  }

  const calendar = leafOrganizationId
    ? await deps.ports.schoolCalendar(ctx.tenantId, leafOrganizationId)
    : null;
  if (!leafOrganizationId || !calendar) {
    await refuse(deps, ctx, 'school_calendar_unconfigured');
    throw new ConflictException({ code: 'school_calendar_unconfigured' });
  }

  const now = new Date();
  try {
    const family = await deps.prisma.$transaction(async (tx) => {
      const created = await tx.alumni_contribution_families.create({
        data: {
          tenant_id: ctx.tenantId,
          alumni_id: body.alumni_id,
          leaf_organization_id: leafOrganizationId,
          family: 'finance',
          state: 'RECEIVED_SETTLED',
          relationship_version_id: body.relationship_version_id,
          finance_settlement_id: body.finance_settlement_id,
          restricted_allocation_id: body.restricted_allocation_id ?? null,
          mandate_id: body.mandate_id ?? null,
          correction_id: body.correction_id ?? null,
        },
        select: { id: true },
      });
      await tx.alumni_contribution_instants.create({
        data: {
          tenant_id: ctx.tenantId,
          contribution_family_id: created.id,
          kind: 'receipt',
          instant_utc: now,
          local_value: localValue(now, calendar.timezone),
          timezone_calendar_version: calendar.timezone_calendar_version,
          source: 'finance_link_operation',
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: ctx.tenantId,
          userId: ctx.actorUserId,
          action: 'CREATE',
          resourceType: 'alumni_contribution_family',
          resourceId: created.id,
        },
        { tx },
      );
      return created;
    });
    return {
      id: family.id,
      family: 'finance' as const,
      state: 'RECEIVED_SETTLED' as const,
    };
  } catch (error) {
    // The partial unique index is the backstop for a concurrent second link.
    if ((error as { code?: string }).code === 'P2002') {
      await refuse(deps, ctx, 'finance_reference_already_linked');
      throw new ConflictException({ code: 'finance_reference_already_linked' });
    }
    throw error;
  }
}
