import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { readCompleteSet } from '../common/complete-read.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { presentRequisitions } from './finance-procurement.helpers';
import { presentPurchaseOrders } from './procurement-order-rows.helper';
import { procurementOrganizationWhere } from './procurement-organization-scope.helper';
import {
  PURCHASE_ORDERS_UNAPPLIED_OMIT,
  PURCHASE_REQUISITIONS_UNAPPLIED_OMIT,
} from './procurement-applied-schema.helper';
import {
  governedInForce,
  governedOrderRows,
  presentGovernedSupplier,
} from './procurement-governance-read.helper';

const numericRating = (value: unknown) => Number(value ?? 0); // justified: dimensionless supplier rating projected for display, never money.

/**
 * One bounded page of requisitions (INV-TRUTH-022): newest first, keyset
 * continuation, `total` counted by the database under the same where clause.
 */
export async function listRequisitionPage(
  prisma: PrismaService,
  tenantId: string,
  limit: number,
  after?: string,
  actorScope?: ActorOrganizationScope,
) {
  const pageLimit = Math.min(Math.max(limit, 1), 100);
  const where = {
    tenant_id: tenantId,
    ...procurementOrganizationWhere(actorScope),
  };
  const [total, rows] = await Promise.all([
    prisma.purchase_requisitions.count({ where }),
    prisma.purchase_requisitions.findMany({
      ...createdAtCursorArgs(decodeCreatedAtCursor(after)),
      where,
      take: pageLimit + 1,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      omit: PURCHASE_REQUISITIONS_UNAPPLIED_OMIT,
    }),
  ]);
  const page = toCursorPage(rows, pageLimit, total);
  return {
    ...page,
    data: await presentRequisitions(prisma, tenantId, page.data, actorScope),
  };
}

export async function listCompletePurchaseOrders(
  prisma: PrismaService,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
) {
  const rows = await readCompleteSet(
    "this tenant's purchase orders",
    (take, cursorId) =>
      prisma.purchase_orders.findMany({
        where: {
          tenant_id: tenantId,
          ...procurementOrganizationWhere(actorScope),
        },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        omit: PURCHASE_ORDERS_UNAPPLIED_OMIT,
      }),
    { pageSize: 200, ceiling: 5_000 },
  );
  const held = await presentPurchaseOrders(prisma, tenantId, rows, actorScope);
  const governed = await governedOrderRows(
    prisma,
    tenantId,
    actorScope,
    async (ids) => {
      const suppliers = await prisma.suppliers.findMany({
        // prisma-scan-allow-unbounded: bounded by the supplier ids of the
        // ceiling-checked governed orders.
        where: {
          id: { in: ids },
          tenant_id: tenantId,
          ...procurementOrganizationWhere(actorScope),
        },
        select: { id: true, name: true },
      });
      return new Map(suppliers.map((row) => [row.id, row.name]));
    },
  );
  return [...governed, ...held];
}

export async function listCompleteSuppliers(
  prisma: PrismaService,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
) {
  const rows = await readCompleteSet(
    "this tenant's procurement suppliers",
    (take, cursorId) =>
      prisma.suppliers.findMany({
        where: {
          tenant_id: tenantId,
          ...procurementOrganizationWhere(actorScope),
        },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
    { pageSize: 500, ceiling: 10_000 },
  );
  const held = rows.map((supplier) => ({
    id: supplier.id,
    tenant_id: supplier.tenant_id,
    organization_id: supplier.organization_id ?? null,
    name: supplier.name,
    category: supplier.category ?? null,
    contact_email: supplier.contact_email ?? null,
    contact_phone: supplier.contact_phone ?? null,
    rating: supplier.rating != null ? numericRating(supplier.rating) : null,
    is_active: supplier.is_active ?? true,
  }));
  const governed = await governedInForce(
    prisma,
    tenantId,
    actorScope,
    'SUPPLIER',
  );
  if (!governed.length) return held;
  return [
    ...held,
    ...governed.map((row) => presentGovernedSupplier(tenantId, row)),
  ].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
