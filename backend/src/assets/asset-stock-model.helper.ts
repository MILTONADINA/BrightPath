import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { type AssetStockCapability } from '../common/capabilities/asset-stock.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssetCapability } from './asset-capability.helper';
import { assertAssetClassEnabled } from './asset-class-enablement.helper';

/**
 * Feature 59 (US-59.1/59.2/59.4) shared read rules.
 *
 * FR-014: every read and write predicates the tenant AND an explicit school
 * leaf. A tenant-wide (group-root) role row alone is not a leaf grant: the
 * caller must hold the capability through at least one school-scoped row, and
 * only those schools are ever searched. Prisma is service_role (RLS bypassed),
 * so these predicates are the only isolation between schools.
 */
export interface AssetLeafContext {
  tenantId: string;
  leafIds: string[];
}

export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

export async function resolveAssetLeafContext(
  prisma: PrismaService,
  userId: string,
  capability: AssetStockCapability,
): Promise<AssetLeafContext> {
  const ctx = await resolveAssetCapability(prisma, userId, capability);
  const leafIds = [...new Set(ctx.scope.organizationIds)];
  if (leafIds.length === 0) {
    throw new DomainException(
      ErrorCode.ASSET_SCOPE_LEAF_GRANT_REQUIRED,
      'This operation needs a grant at a specific school.',
    );
  }
  return { tenantId: ctx.tenantId, leafIds };
}

/** True when the caller holds a leaf grant for `organizationId`. */
export function leafCovers(ctx: AssetLeafContext, organizationId: string) {
  return ctx.leafIds.includes(organizationId);
}

export function pageSize(limit?: number): number {
  if (!limit || !Number.isInteger(limit) || limit < 1) return DEFAULT_PAGE_SIZE;
  return Math.min(limit, MAX_PAGE_SIZE);
}

/** Opaque keyset cursor: base64url JSON of the last row's sort key. */
export function encodeCursor(key: Record<string, string | number>): string {
  return Buffer.from(JSON.stringify(key), 'utf8').toString('base64url');
}

export function decodeCursor<T extends Record<string, unknown>>(
  cursor: string | undefined,
): T | null {
  if (!cursor) return null;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    if (parsed && typeof parsed === 'object') return parsed as T;
  } catch {
    // fall through to the typed refusal
  }
  throw new BadRequestException({
    code: 'VALIDATION.CURSOR.INVALID',
    message: 'The page cursor is not valid; reload the first page.',
  });
}

/**
 * Keyset predicate on (timestamp field, id) ascending. Use with
 * `orderBy: [{ [field]: 'asc' }, { id: 'asc' }]` and `take: size + 1`.
 */
export function keysetAfterTime(
  field: string,
  cursor: string | undefined,
): Record<string, unknown> {
  const key = decodeCursor<{ t?: string; id?: string }>(cursor);
  if (!key) return {};
  const at = new Date(String(key.t));
  if (Number.isNaN(at.getTime()) || typeof key.id !== 'string') {
    throw new BadRequestException({
      code: 'VALIDATION.CURSOR.INVALID',
      message: 'The page cursor is not valid; reload the first page.',
    });
  }
  return {
    OR: [{ [field]: { gt: at } }, { [field]: at, id: { gt: key.id } }],
  };
}

/** Splits a `take: size + 1` result into the page and its next cursor. */
export function keysetPage<T extends { id: string }>(
  rows: T[],
  size: number,
  timeOf: (row: T) => Date,
): { items: T[]; next_cursor: string | null } {
  const items = rows.slice(0, size);
  const last = items[items.length - 1];
  const next_cursor =
    rows.length > size && last
      ? encodeCursor({ t: timeOf(last).toISOString(), id: last.id })
      : null;
  return { items, next_cursor };
}

export interface LeafStockItem {
  id: string;
  organization_id: string;
  unit: string;
  asset_class_code: string | null;
}

/**
 * US-59.4: the stock item inside the caller's tenant and school leaves. Unknown,
 * wrong-tenant or wrong-school items are STOCK.ITEM.NOT_FOUND (404, never 403).
 * A specialist or unclassified item stays disabled (ASSET.CLASS.NOT_ENABLED).
 */
export async function readLeafStockItem(
  db: Prisma.TransactionClient | PrismaService,
  ctx: AssetLeafContext,
  itemId: string,
): Promise<LeafStockItem> {
  const leaves = Prisma.join(ctx.leafIds.map((id) => Prisma.sql`${id}::uuid`));
  const [row] = await db.$queryRaw<
    {
      id: string;
      organization_id: string | null;
      unit: string | null;
      asset_class_code: string | null;
    }[]
  >(Prisma.sql`
    SELECT id, organization_id, unit, asset_class_code
      FROM public.store_items
     WHERE id = ${itemId}::uuid
       AND tenant_id = ${ctx.tenantId}::uuid
       AND organization_id IN (${leaves})
  `);
  if (!row || !row.organization_id) {
    throw new DomainException(
      ErrorCode.STOCK_ITEM_NOT_FOUND,
      'Stock item not found.',
    );
  }
  assertAssetClassEnabled(row.asset_class_code);
  return {
    id: row.id,
    organization_id: row.organization_id,
    unit: row.unit ?? '',
    asset_class_code: row.asset_class_code,
  };
}

/** Decimal or null to its exact string form; never a float. */
export function decimalString(value: Prisma.Decimal | null | undefined) {
  return value === null || value === undefined ? null : value.toString();
}

export function isoDate(value: Date | null | undefined): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}
