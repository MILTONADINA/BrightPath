import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { purchaseOrderUnits } from './procurement-applied-schema.helper';
import { procurementOrganizationWhere } from './procurement-organization-scope.helper';

type PurchaseOrderRow = {
  id: string;
  tenant_id: string;
  organization_id?: string | null;
  po_number: string;
  supplier_id?: string | null;
  total_amount: unknown;
  currency?: string | null;
  status?: string | null;
  order_date?: Date | null;
  expected_delivery?: Date | null;
};

export async function presentPurchaseOrders(
  prisma: PrismaService,
  tenantId: string,
  rows: PurchaseOrderRow[],
  scope?: ActorOrganizationScope,
) {
  const units = await purchaseOrderUnits(
    prisma,
    tenantId,
    rows.map((row) => row.id),
    scope,
  );
  const ids = [
    ...new Set(rows.map((row) => row.supplier_id).filter(Boolean)),
  ] as string[];
  const names = new Map<string, string>();
  if (ids.length) {
    const suppliers = await prisma.suppliers.findMany({
      // prisma-scan-allow-unbounded: bounded by supplier ids from the
      // already-capped 200-row order page; an arbitrary take could omit a name.
      where: {
        id: { in: ids },
        tenant_id: tenantId,
        ...procurementOrganizationWhere(scope),
      },
      select: { id: true, name: true },
    });
    for (const supplier of suppliers) names.set(supplier.id, supplier.name);
  }
  return rows.map((row) => ({
    id: row.id,
    tenant_id: row.tenant_id,
    organization_id: row.organization_id ?? null,
    po_number: row.po_number,
    supplier_id: row.supplier_id ?? null,
    total_amount: new Prisma.Decimal(
      row.total_amount as Prisma.Decimal.Value,
    ).toFixed(2),
    currency: units.get(row.id) ?? row.currency ?? null,
    status: row.status ?? 'pending',
    order_date: row.order_date,
    expected_delivery: row.expected_delivery ?? null,
    suppliers: row.supplier_id
      ? { name: names.get(row.supplier_id) ?? null }
      : null,
  }));
}
