import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAlumniScope } from './alumni-organization-scope.helper';
import type { AcceptancePorts } from './alumni-contribution-acceptance.helper';
import {
  FIELD_TO_KIND,
  projectStoredInstants,
} from './alumni-contribution-projection.helper';
import type { AlumniContributionReadQueryDto } from './dto/alumni-contribution-read.dto';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - contribution reads (US-44.1, FR-007).
 *
 * GET /alumni/contributions (keyset index) and GET /alumni/contributions/{id}.
 * Prisma connects as service_role and bypasses RLS, so every query here
 * predicates tenant_id and, unless the actor is tenant-wide, the leaf school.
 * A record of another tenant or leaf answers 404 (existence not disclosed).
 *
 * Neither view has an amount, tax or receipt field: money is only the finance
 * settlement reference (FR-005). The five instants are projected from their
 * own stored rows; the offer instant is never reused as the accepted or
 * completed time (FR-007).
 */

const ACCEPTANCE_VERSION_LIMIT = 100;

const INSTANT_SELECT = {
  kind: true,
  local_value: true,
  timezone_calendar_version: true,
  source: true,
} as const;

export interface ContributionReadDeps {
  prisma: PrismaService;
  /** Same port the accept operation asks, so the read never shows another policy. */
  ports: Pick<AcceptancePorts, 'approvedValuationPolicy'>;
}

export interface ContributionReadContext {
  tenantId: string;
  scope: ActorOrganizationScope | undefined;
}

/** Tenant plus leaf-school predicate. A missing scope is denial, never a wildcard. */
function scopedWhere(
  ctx: ContributionReadContext,
): Prisma.alumni_contribution_familiesWhereInput {
  const scope = requireAlumniScope(ctx.scope);
  return {
    tenant_id: ctx.tenantId,
    ...(scope.tenantWide
      ? {}
      : { leaf_organization_id: { in: scope.organizationIds } }),
  };
}

/** The calendar day after a YYYY-MM-DD value (date arithmetic only, no timezone). */
function dayAfter(localDate: string): string {
  const [year, month, day] = localDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1))
    .toISOString()
    .slice(0, 10);
}

/**
 * School-local period filter. It compares the STORED school-local text of the
 * offer instant (written as `YYYY-MM-DDTHH:mm:ss` by the offer operation), so
 * no timezone or calendar rule is applied here.
 *
 * Open question (FR-007): a finance link writes a receipt instant and a legacy
 * row has no instant, so neither has an offer instant and neither matches a
 * period. The spec does not say which instant a period selects for those
 * families; no other instant is substituted.
 */
function periodWhere(
  ctx: ContributionReadContext,
  query: AlumniContributionReadQueryDto,
): Prisma.alumni_contribution_familiesWhereInput {
  if (!query.from && !query.to) return {};
  if (query.from && query.to && query.from > query.to) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'from must not be after to',
    );
  }
  return {
    alumni_contribution_instants: {
      some: {
        tenant_id: ctx.tenantId,
        kind: FIELD_TO_KIND.offer_at,
        local_value: {
          ...(query.from ? { gte: query.from } : {}),
          ...(query.to ? { lt: dayAfter(query.to) } : {}),
        },
      },
    },
  };
}

export async function listContributions(
  deps: ContributionReadDeps,
  ctx: ContributionReadContext,
  query: AlumniContributionReadQueryDto,
) {
  const rows = await deps.prisma.alumni_contribution_families.findMany({
    where: {
      ...scopedWhere(ctx),
      ...(query.family ? { family: query.family } : {}),
      ...(query.state ? { state: query.state } : {}),
      ...(query.alumni_id ? { alumni_id: query.alumni_id } : {}),
      ...(query.after ? { id: { gt: query.after } } : {}),
      ...periodWhere(ctx, query),
    },
    select: {
      id: true,
      family: true,
      state: true,
      alumni_id: true,
      relationship_version_id: true,
      finance_settlement_id: true,
      alumni_contribution_instants: {
        where: { tenant_id: ctx.tenantId },
        select: INSTANT_SELECT,
      },
    },
    orderBy: { id: 'asc' },
    take: query.limit + 1,
  });

  const page = rows.slice(0, query.limit);
  return {
    items: page.map((row) => ({
      id: row.id,
      family: row.family,
      state: row.state,
      alumni_id: row.alumni_id,
      relationship_version_id: row.relationship_version_id,
      finance_settlement_id: row.finance_settlement_id,
      instants: projectStoredInstants(row.alumni_contribution_instants),
    })),
    next_cursor: rows.length > query.limit ? page[page.length - 1].id : null,
  };
}

export async function getContribution(
  deps: ContributionReadDeps,
  ctx: ContributionReadContext,
  contributionId: string,
) {
  const row = await deps.prisma.alumni_contribution_families.findFirst({
    where: { ...scopedWhere(ctx), id: contributionId },
    select: {
      id: true,
      family: true,
      state: true,
      alumni_id: true,
      leaf_organization_id: true,
      relationship_version_id: true,
      finance_settlement_id: true,
      restricted_allocation_id: true,
      alumni_contribution_instants: {
        where: { tenant_id: ctx.tenantId },
        select: INSTANT_SELECT,
      },
    },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Contribution not found',
    );
  }

  const base = {
    id: row.id,
    family: row.family,
    state: row.state,
    alumni_id: row.alumni_id,
    relationship_version_id: row.relationship_version_id,
    finance_settlement_id: row.finance_settlement_id,
    restricted_allocation_id: row.restricted_allocation_id,
    instants: projectStoredInstants(row.alumni_contribution_instants),
  };
  if (row.family !== 'in_kind') {
    return {
      ...base,
      acceptance_versions: [],
      acceptance_versions_truncated: false,
      custody_completion: null,
      approved_valuation_policy_version_id: null,
    };
  }

  // In-kind custody records. Both reads carry the tenant predicate and the
  // family id that was just resolved inside the caller's tenant and leaf.
  const inKindWhere = {
    tenant_id: ctx.tenantId,
    contribution_family_id: row.id,
  };
  const [versions, completion, policy] = await Promise.all([
    deps.prisma.in_kind_acceptance_versions.findMany({
      where: inKindWhere,
      select: {
        version_no: true,
        valuation_policy_version_id: true,
        custody_outcome: true,
        accepted_at: true,
        corrects_version_no: true,
      },
      orderBy: { version_no: 'desc' },
      take: ACCEPTANCE_VERSION_LIMIT + 1,
    }),
    deps.prisma.in_kind_custody_completions.findFirst({
      where: inKindWhere,
      select: {
        acceptance_version_no: true,
        evidence_reference: true,
        custody_outcome: true,
        completed_at: true,
      },
      orderBy: { acceptance_version_no: 'desc' },
    }),
    row.leaf_organization_id
      ? deps.ports.approvedValuationPolicy(
          ctx.tenantId,
          row.leaf_organization_id,
        )
      : Promise.resolve(null),
  ]);

  return {
    ...base,
    acceptance_versions: versions
      .slice(0, ACCEPTANCE_VERSION_LIMIT)
      .map((version) => ({
        version_no: version.version_no,
        valuation_policy_version_id: version.valuation_policy_version_id,
        custody_outcome: version.custody_outcome,
        accepted_at: version.accepted_at.toISOString(),
        corrects_version_no: version.corrects_version_no,
      })),
    acceptance_versions_truncated: versions.length > ACCEPTANCE_VERSION_LIMIT,
    custody_completion: completion
      ? {
          acceptance_version_no: completion.acceptance_version_no,
          evidence_reference: completion.evidence_reference,
          custody_outcome: completion.custody_outcome,
          completed_at: completion.completed_at.toISOString(),
        }
      : null,
    approved_valuation_policy_version_id: policy?.id ?? null,
  };
}
