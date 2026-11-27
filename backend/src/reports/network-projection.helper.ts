import {
  totalsByCurrency,
  type CurrencyTotal,
} from '../common/cohort-totals.helper';

/**
 * Feature 37 FR-012 (BP-REPORT-VIEW-001, BP-BLUEPRINT-0088-R01,
 * BP-BLUEPRINT-0501-FRESH013).
 *
 * - A tenant-wide report principal WITHOUT the projection's resource
 *   authority (clinical, guardian, finance) receives only the minimum approved
 *   aggregate: per-school counts, never learner-level rows.
 * - A principal authorized separately in schools A and B receives a complete
 *   network projection: every row attributed to its source school, totals per
 *   school and per currency (never summed across currencies).
 * - Authority is evaluated at projection time from the caller's CURRENT grants:
 *   removing B removes B from rows, counts, totals and any export built from
 *   this projection.
 */
export type ResourceAuthority = 'CLINICAL' | 'GUARDIAN' | 'FINANCE';

export interface ProjectionAuthority {
  tenantId: string;
  /** Leaf organization ids the caller currently holds the capability in. */
  authorizedOrganizationIds: string[];
  /** Resource authorities the caller holds for this projection. */
  resourceAuthorities: ResourceAuthority[];
}

export interface ProjectionSourceRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  currency?: string | null;
  amount?: string | null;
  /** Learner-level fields; dropped from a minimum aggregate. */
  detail: Record<string, unknown>;
}

export interface AttributedRow {
  id: string;
  source_organization_id: string;
  currency: string | null;
  amount: string | null;
  detail: Record<string, unknown>;
}

export interface SchoolAggregate {
  source_organization_id: string;
  row_count: number;
  totals: CurrencyTotal[];
}

export type NetworkProjection =
  | {
      shape: 'MINIMUM_AGGREGATE';
      schools: { source_organization_id: string; row_count: number }[];
    }
  | {
      shape: 'NETWORK';
      rows: AttributedRow[];
      schools: SchoolAggregate[];
      totals: CurrencyTotal[];
    };

/**
 * Rows outside the caller's tenant or current school authority are dropped
 * before anything is counted, so counts and totals never reveal them.
 */
export function projectNetwork(
  rows: ProjectionSourceRow[],
  authority: ProjectionAuthority,
  requiredAuthority: ResourceAuthority | null,
): NetworkProjection {
  const allowed = new Set(authority.authorizedOrganizationIds);
  const scoped = rows.filter(
    (row) =>
      row.tenant_id === authority.tenantId && allowed.has(row.organization_id),
  );
  const bySchool = new Map<string, ProjectionSourceRow[]>();
  for (const row of scoped) {
    const list = bySchool.get(row.organization_id) ?? [];
    list.push(row);
    bySchool.set(row.organization_id, list);
  }
  const schoolIds = [...bySchool.keys()].sort();
  const minimumOnly =
    requiredAuthority !== null &&
    !authority.resourceAuthorities.includes(requiredAuthority);
  if (minimumOnly) {
    return {
      shape: 'MINIMUM_AGGREGATE',
      schools: schoolIds.map((id) => ({
        source_organization_id: id,
        row_count: bySchool.get(id)!.length,
      })),
    };
  }
  const money = (list: ProjectionSourceRow[]) =>
    list
      .filter((r) => r.currency && r.amount != null)
      .map((r) => ({ currency: r.currency!, amount: r.amount! }));
  return {
    shape: 'NETWORK',
    rows: scoped.map((row) => ({
      id: row.id,
      source_organization_id: row.organization_id,
      currency: row.currency ?? null,
      amount: row.amount ?? null,
      detail: row.detail,
    })),
    schools: schoolIds.map((id) => ({
      source_organization_id: id,
      row_count: bySchool.get(id)!.length,
      totals: totalsByCurrency(money(bySchool.get(id)!)),
    })),
    totals: totalsByCurrency(money(scoped)),
  };
}

/**
 * A LIVE page of rows: attributed to the source school and filtered to the
 * caller's current authority, with NO counts or totals (O-52-3 / FR-010: a
 * page sum is never presented as a total).
 */
export function attributePageRows(
  rows: ProjectionSourceRow[],
  authority: ProjectionAuthority,
): AttributedRow[] {
  const allowed = new Set(authority.authorizedOrganizationIds);
  return rows
    .filter(
      (row) =>
        row.tenant_id === authority.tenantId &&
        allowed.has(row.organization_id),
    )
    .map((row) => ({
      id: row.id,
      source_organization_id: row.organization_id,
      currency: row.currency ?? null,
      amount: row.amount ?? null,
      detail: row.detail,
    }));
}

/** True when the caller lacks the projection's resource authority. */
export function minimumAggregateOnly(
  authority: ProjectionAuthority,
  requiredAuthority: ResourceAuthority | null,
): boolean {
  return (
    requiredAuthority !== null &&
    !authority.resourceAuthorities.includes(requiredAuthority)
  );
}
