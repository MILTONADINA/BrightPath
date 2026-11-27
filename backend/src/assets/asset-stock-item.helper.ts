import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { type ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertAssetClassEnabled } from './asset-class-enablement.helper';
import {
  storeReadScopeSql,
  storeWriteScopeSql,
} from './assets-stores-scope.helper';

export interface StockItemRow {
  id: string;
  organization_id: string;
  unit: string | null;
  asset_class_code: string | null;
  is_active: boolean;
}

interface RawStockItem extends Omit<StockItemRow, 'organization_id'> {
  organization_id: string | null;
}

function toStockItem(row: RawStockItem | undefined): StockItemRow {
  if (!row) throw new NotFoundException('Store item not found');
  // A legacy item with no school cannot carry a ledger: fail closed.
  if (!row.organization_id) {
    throw new UnprocessableEntityException({
      code: 'ASSET.INVENTORY.SCHOOL_REQUIRED',
      message: 'This stock item has no school; assign it before using it.',
    });
  }
  return { ...row, organization_id: row.organization_id };
}

/**
 * FR-014: the stock item, inside the caller's tenant and school scope, locked
 * for the rest of the transaction so a movement, reservation or count cannot
 * interleave with another on the same item. Outside the scope it is a 404.
 */
export async function lockStockItem(
  tx: Prisma.TransactionClient,
  tenantId: string,
  scope: ActorOrganizationScope,
  itemId: string,
): Promise<StockItemRow> {
  const [row] = await tx.$queryRaw<RawStockItem[]>(Prisma.sql`
    SELECT id, organization_id, unit, asset_class_code, is_active
      FROM public.store_items
     WHERE id = ${itemId}::uuid AND tenant_id = ${tenantId}::uuid
       ${storeWriteScopeSql(scope)}
     FOR UPDATE
  `);
  return toStockItem(row);
}

/** Read-only variant for the balance, using the read scope. */
export async function readStockItem(
  tx: Prisma.TransactionClient,
  tenantId: string,
  scope: ActorOrganizationScope,
  itemId: string,
): Promise<StockItemRow> {
  const [row] = await tx.$queryRaw<RawStockItem[]>(Prisma.sql`
    SELECT id, organization_id, unit, asset_class_code, is_active
      FROM public.store_items
     WHERE id = ${itemId}::uuid AND tenant_id = ${tenantId}::uuid
       ${storeReadScopeSql(scope)}
  `);
  return toStockItem(row);
}

/**
 * An item may carry ledger records only when it is active, its class is enabled
 * (FR-012: medical, laboratory, food and hazardous stay disabled; an
 * unclassified legacy item fails closed) and `unit` is its one exact unit.
 */
export function assertStockItemOperable(
  item: StockItemRow,
  unit: string,
): void {
  if (!item.is_active) {
    throw new UnprocessableEntityException('The stock item is not active');
  }
  assertAssetClassEnabled(item.asset_class_code);
  if (!item.unit || item.unit.trim() === '') {
    throw new UnprocessableEntityException({
      code: 'STOCK.UNIT.MISSING',
      message: 'The stock item has no unit of measure.',
    });
  }
  if (item.unit !== unit) {
    throw new UnprocessableEntityException({
      code: 'STOCK.UNIT.MISMATCH',
      message: `Quantities for this item are counted in ${item.unit}; ${unit} cannot be mixed in.`,
    });
  }
}
