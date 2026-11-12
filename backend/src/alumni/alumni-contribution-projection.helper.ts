import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  INSTANT_FIELDS,
  projectInstants,
  type InstantField,
  type InstantRow,
} from './alumni-contribution-model-rules.helper';
import { assertAlumniInScope } from './alumni-organization-scope.helper';
import type { ContributionIndexQueryDto } from './dto/alumni-contribution-index.dto';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL D3 - contribution index projection
 * (US-44.1, FR-007).
 *
 * Lists one alumnus's contribution families for an in-scope caller. Each row
 * returns its lifecycle state and the five authoritative instants as separate
 * fields. The projection has no monetary field: money comes only from a
 * finance settlement reference (FR-005), and a completion instant exists only
 * when it was evidenced (US-44.1).
 */

/**
 * Instant kind as stored in `alumni_contribution_instants.kind` (the database
 * CHECK admits exactly these five values; the service-completion kind is
 * `service_completion`, so the earlier `service_completed` label could never
 * match a stored row).
 */
export const FIELD_TO_KIND: Record<InstantField, string> = {
  offer_at: 'offer',
  receipt_at: 'receipt',
  acceptance_at: 'acceptance',
  allocation_at: 'allocation',
  service_completed_at: 'service_completion',
};

export const KIND_TO_FIELD: Record<string, InstantField> = Object.fromEntries(
  INSTANT_FIELDS.map((field) => [FIELD_TO_KIND[field], field]),
);

export interface StoredInstant {
  kind: string;
  local_value: string;
  timezone_calendar_version: string;
  source: string;
}

/**
 * Maps stored instant rows to the five separate projection fields (FR-007).
 * Each field is filled only from the row of its own kind; an unknown kind is
 * ignored and a missing kind stays null (never the offer instant).
 */
export function projectStoredInstants(
  instants: readonly StoredInstant[],
): ReturnType<typeof projectInstants> {
  const instantRow: InstantRow = {};
  for (const instant of instants) {
    const field = KIND_TO_FIELD[instant.kind];
    if (!field) continue;
    instantRow[field] = {
      local: instant.local_value,
      timezone_calendar_version: instant.timezone_calendar_version,
      source: instant.source,
    };
  }
  return projectInstants(instantRow);
}

export interface ContributionIndexDeps {
  prisma: PrismaService;
}

export interface ContributionIndexContext {
  tenantId: string;
  scope: ActorOrganizationScope | undefined;
}

export interface ContributionIndexItem {
  id: string;
  family: string;
  state: string;
  relationship_version_id: string | null;
  finance_settlement_id: string | null;
  instants: ReturnType<typeof projectInstants>;
}

export async function listContributionFamilies(
  deps: ContributionIndexDeps,
  ctx: ContributionIndexContext,
  alumniId: string,
  query: ContributionIndexQueryDto,
) {
  await assertAlumniInScope(deps.prisma, ctx.tenantId, alumniId, ctx.scope);
  const scopedOrgs =
    ctx.scope && !ctx.scope.tenantWide ? ctx.scope.organizationIds : null;

  const rows = await deps.prisma.alumni_contribution_families.findMany({
    where: {
      tenant_id: ctx.tenantId,
      alumni_id: alumniId,
      ...(scopedOrgs ? { leaf_organization_id: { in: scopedOrgs } } : {}),
      ...(query.after ? { id: { gt: query.after } } : {}),
    },
    select: {
      id: true,
      family: true,
      state: true,
      relationship_version_id: true,
      finance_settlement_id: true,
      alumni_contribution_instants: {
        select: {
          kind: true,
          local_value: true,
          timezone_calendar_version: true,
          source: true,
        },
      },
    },
    orderBy: { id: 'asc' },
    take: query.limit + 1,
  });

  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const items: ContributionIndexItem[] = page.map((row) => ({
    id: row.id,
    family: row.family,
    state: row.state,
    relationship_version_id: row.relationship_version_id,
    finance_settlement_id: row.finance_settlement_id,
    instants: projectStoredInstants(row.alumni_contribution_instants),
  }));

  return {
    items,
    next_cursor: hasMore ? page[page.length - 1].id : null,
  };
}
