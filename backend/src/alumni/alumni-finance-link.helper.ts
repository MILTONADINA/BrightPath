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
} from './alumni-contribution-model-rules.helper';
import { assertAlumniInScope } from './alumni-organization-scope.helper';
import type { ContributionModelPorts } from './alumni-contribution-model.helper';
import type { LinkFinanceContributionDto } from './dto/alumni-contribution-model.dto';
import type { Prisma } from '@prisma/client';
import { financeLinkReaders } from './alumni-finance-readers.helper';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - finance link (FR-005, US-44.3).
 *
 * A monetary contribution is created only from an exact finance settlement of
 * the same currency. The typed claim carries no amount: the settlement is the
 * only money source. An unresolved or incompatible reference leaves the claim
 * unproved, so nothing is created and the refusal is audited by code only.
 *
 * FR-007: the receipt instant is the settlement's settled_at (source
 * `finance_settlement`); a resolved restricted allocation also records its own
 * allocation instant (source `finance_allocation`) from allocated_at.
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

/** Fail closed for consumers without a school and a specific contribution. */
export const UNCONFIGURED_FINANCE_LINK_PORTS: FinanceLinkPorts = {
  relationshipFacts: () => Promise.resolve(null),
  schoolCalendar: () => Promise.resolve(null),
  financeSettlement: () => Promise.resolve(null),
  financeReference: () => Promise.resolve(null),
};

export interface FinanceLinkDeps {
  prisma: PrismaService;
  audit: AuditService;
  ports?: FinanceLinkPorts;
  /**
   * The route's second read of the live grant and second factor, inside the
   * writing transaction and behind the settlement lock. Throws to refuse.
   */
  recheck?: (tx: Prisma.TransactionClient, school: string) => Promise<void>;
}

export interface FinanceLinkContext {
  tenantId: string;
  actorUserId: string | null;
  scope: ActorOrganizationScope | undefined;
}

const ALREADY_LINKED = 'This payment is already linked to a contribution.';
const INTENT_REUSED = 'This request was already used for a different link.';

/**
 * The stored answer of this person's intent, or undefined when nothing stands
 * in the way of a new link. Any other use of the intent or of the settlement
 * is refused.
 */
async function storedLink(
  deps: FinanceLinkDeps,
  ctx: FinanceLinkContext,
  school: string | null,
  body: LinkFinanceContributionDto,
) {
  const select = {
    id: true,
    state: true,
    leaf_organization_id: true,
    alumni_id: true,
    relationship_version_id: true,
    finance_settlement_id: true,
    restricted_allocation_id: true,
    mandate_id: true,
    correction_id: true,
  } as const;
  const own = await deps.prisma.alumni_contribution_families.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      linked_by: ctx.actorUserId,
      link_intent_id: body.intent_id,
    },
    select,
  });
  if (own) {
    const same =
      own.leaf_organization_id === school &&
      own.alumni_id === body.alumni_id &&
      own.relationship_version_id === body.relationship_version_id &&
      own.finance_settlement_id === body.finance_settlement_id &&
      own.restricted_allocation_id ===
        (body.restricted_allocation_id ?? null) &&
      own.mandate_id === (body.mandate_id ?? null) &&
      own.correction_id === (body.correction_id ?? null);
    if (same) return { id: own.id, family: 'finance', state: own.state };
    await refuse(deps, ctx, 'finance_link_intent_reused', INTENT_REUSED);
  }
  const taken = await deps.prisma.alumni_contribution_families.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      leaf_organization_id: school,
      finance_settlement_id: body.finance_settlement_id,
    },
    select: { id: true },
  });
  if (taken) {
    await refuse(deps, ctx, 'finance_reference_already_linked', ALREADY_LINKED);
  }
  return undefined;
}

async function refuse(
  deps: FinanceLinkDeps,
  ctx: FinanceLinkContext,
  code: string,
  sentence?: string,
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
  if (sentence) throw new ConflictException({ code, message: sentence });
}

function isValidInstant(value: Date | null | undefined): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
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

  const ports =
    deps.ports ?? financeLinkReaders(deps.prisma, leafOrganizationId, body);
  const relationship = await ports.relationshipFacts(
    ctx.tenantId,
    body.relationship_version_id,
  );
  if (!verifyRelationship(relationship, body.alumni_id).ok) {
    await refuse(deps, ctx, 'relationship_stale');
    throw new ConflictException({ code: 'relationship_stale' });
  }

  const settlement = await ports.financeSettlement(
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
  const allocation = body.restricted_allocation_id
    ? await ports.financeReference(ctx.tenantId, body.restricted_allocation_id)
    : undefined;
  const otherFacts = await Promise.all(
    [body.mandate_id, body.correction_id]
      .filter((id): id is string => id !== undefined)
      .map((id) => ports.financeReference(ctx.tenantId, id)),
  );
  const refFacts =
    allocation === undefined ? otherFacts : [allocation, ...otherFacts];
  const refVerdict = reconcileFinanceReferences(body.currency, refFacts);
  if (!refVerdict.proved && refVerdict.code) {
    await refuse(deps, ctx, refVerdict.code);
    throw new UnprocessableEntityException({ code: refVerdict.code });
  }
  // FR-007: the allocation instant is the ledger's own allocation time. An
  // allocation that resolves without one cannot be projected, so the link is
  // refused rather than stamping the link time.
  const allocatedAt = allocation?.allocated_at ?? null;
  if (allocation && !isValidInstant(allocatedAt)) {
    await refuse(deps, ctx, 'finance_reference_unreconciled');
    throw new UnprocessableEntityException({
      code: 'finance_reference_unreconciled',
    });
  }
  // reconcileFinanceClaim proves settlement is non-null and well-formed; this
  // re-check keeps the write fail-closed (a typed refusal, never a TypeError
  // or a received-money row) even if that rule ever proves an absent one.
  if (!settlement) {
    await refuse(deps, ctx, 'finance_reference_unreconciled');
    throw new UnprocessableEntityException({
      code: 'finance_reference_unreconciled',
    });
  }
  const settledAt = settlement.settled_at;

  // One settlement backs one contribution, and one intent one link.
  const replay = await storedLink(deps, ctx, leafOrganizationId, body);
  if (replay) return replay;

  const calendar = leafOrganizationId
    ? await ports.schoolCalendar(ctx.tenantId, leafOrganizationId)
    : null;
  if (!leafOrganizationId || !calendar) {
    await refuse(deps, ctx, 'school_calendar_unconfigured');
    throw new ConflictException({ code: 'school_calendar_unconfigured' });
  }

  try {
    const family = await deps.prisma.$transaction(async (tx) => {
      if (deps.recheck) {
        const key = `alumni-finance-link:${ctx.tenantId}:${body.finance_settlement_id}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
        await deps.recheck(tx, leafOrganizationId);
      }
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
          linked_by: ctx.actorUserId,
          link_intent_id: body.intent_id,
        },
        select: { id: true },
      });
      // FR-007: the receipt instant is the ledger settlement time, never the
      // link time; each instant carries the school-local value and the
      // timezone/calendar version from the school calendar.
      const instants = [
        { kind: 'receipt', at: settledAt, source: 'finance_settlement' },
        ...(allocation && allocatedAt
          ? [
              {
                kind: 'allocation',
                at: allocatedAt,
                source: 'finance_allocation',
              },
            ]
          : []),
      ];
      for (const instant of instants) {
        await tx.alumni_contribution_instants.create({
          data: {
            tenant_id: ctx.tenantId,
            organization_id: leafOrganizationId,
            contribution_family_id: created.id,
            kind: instant.kind,
            instant_utc: instant.at,
            local_value: localValue(instant.at, calendar.timezone),
            timezone_calendar_version: calendar.timezone_calendar_version,
            source: instant.source,
          },
        });
      }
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
    // The unique indexes are the backstop for a concurrent second link: the
    // same request reads its stored answer, any other one is refused.
    if ((error as { code?: string }).code === 'P2002') {
      const raced = await storedLink(deps, ctx, leafOrganizationId, body);
      if (raced) return raced;
      await refuse(
        deps,
        ctx,
        'finance_reference_already_linked',
        ALREADY_LINKED,
      );
    }
    throw error;
  }
}
