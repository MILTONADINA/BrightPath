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
  return presentPurchaseOrders(prisma, tenantId, rows, actorScope);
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
  return rows.map((supplier) => ({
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
}
