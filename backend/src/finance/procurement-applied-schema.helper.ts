import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { organizationIdScopeSql } from './finance-organization-scope.helper';

/**
 * The desired Prisma model includes the pending row-currency columns. These
 * omits keep ordinary reads on the deployed projection; a separate JSON row
 * projection below observes the unit automatically once the migration lands.
 */
export const PURCHASE_REQUISITIONS_UNAPPLIED_OMIT = {
  currency: true,
} as const;

export const PURCHASE_ORDERS_UNAPPLIED_OMIT = { currency: true } as const;

/** Safe constant used as a bound JSON-object key, never as SQL syntax. */
export const PROCUREMENT_UNIT_KEY = 'currency';

export const PROCUREMENT_ROW_CURRENCY_MIGRATION =
  '20260825110000_procurement_row_currency.sql';

type UnitRow = { id: string; unit_code: string | null };

type RawClient = Pick<PrismaService, '$queryRaw'>;

function idsSql(ids: string[]) {
  return Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`));
}

/**
 * `to_jsonb(row)->>key` returns null when the pending column is absent and its
 * immutable value after deployment. Thus reads never 500 before migration and
 * never relabel legacy null rows with today's tenant setting.
 */
export async function requisitionUnits(
  prisma: RawClient,
  tenantId: string,
  ids: string[],
  scope?: ActorOrganizationScope,
): Promise<Map<string, string | null>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.$queryRaw<UnitRow[]>(Prisma.sql`
    SELECT req.id,
           to_jsonb(req)->>${PROCUREMENT_UNIT_KEY} AS unit_code
    FROM purchase_requisitions req
    WHERE req.tenant_id = ${tenantId}::uuid
      AND req.id IN (${idsSql(ids)})
      ${organizationIdScopeSql(Prisma.sql`req.organization_id`, scope)}
  `);
  return new Map(rows.map((row) => [row.id, row.unit_code]));
}

/** Same applied-schema-compatible projection for a capped purchase-order page. */
export async function purchaseOrderUnits(
  prisma: RawClient,
  tenantId: string,
  ids: string[],
  scope?: ActorOrganizationScope,
): Promise<Map<string, string | null>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.$queryRaw<UnitRow[]>(Prisma.sql`
    SELECT po.id,
           to_jsonb(po)->>${PROCUREMENT_UNIT_KEY} AS unit_code
    FROM purchase_orders po
    WHERE po.tenant_id = ${tenantId}::uuid
      AND po.id IN (${idsSql(ids)})
      ${organizationIdScopeSql(Prisma.sql`po.organization_id`, scope)}
  `);
  return new Map(rows.map((row) => [row.id, row.unit_code]));
}
