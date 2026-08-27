import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createStoreTransactionAtomic,
  StoreTransactionInput,
} from './assets-stores-transaction.helper';
import {
  resolveStoreActorContext,
  storeReadScopeSql,
  storeWriteScopeSql,
} from './assets-stores-scope.helper';
import { processScopedStoreRequisition } from './assets-stores-requisition.helper';
import { listScopedStoreItems } from './assets-stores-items.helper';

/**
 * AssetsStoresService — backs the Storekeeper Dashboard (/stores/dashboard) via
 * /assets/stores/{stats,items,transactions,requisitions} (R5-04). The backing
 * tables (store_items, store_transactions, store_requisitions) are created by
 * supabase/migrations/20260612020000_stores_dashboard.sql (owner-applied) and
 * are not yet in the Prisma schema, so these use parameterized $queryRaw.
 * tenant_id is always resolved from the JWT (profiles.tenant_id) and bound as a
 * query parameter. Every query is tenant-scoped and row-bounded.
 */
@Injectable()
export class AssetsStoresService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(userId: string) {
    const { tenantId, scope } = await resolveStoreActorContext(
      this.prisma,
      userId,
    );
    const [stats] = await this.prisma.$queryRaw<
      Array<{
        total_items: bigint;
        low_stock: bigint;
        out_of_stock: bigint;
        pending_requests: bigint;
      }>
    >(Prisma.sql`
      SELECT
        (SELECT count(*) FROM public.store_items
           WHERE tenant_id = ${tenantId}::uuid ${storeReadScopeSql(scope)} AND is_active = true) AS total_items,
        (SELECT count(*) FROM public.store_items
           WHERE tenant_id = ${tenantId}::uuid ${storeReadScopeSql(scope)} AND is_active = true
             AND current_quantity > 0
             AND current_quantity <= COALESCE(min_stock_level, 0)) AS low_stock,
        (SELECT count(*) FROM public.store_items
           WHERE tenant_id = ${tenantId}::uuid ${storeReadScopeSql(scope)} AND is_active = true
             AND current_quantity <= 0) AS out_of_stock,
        (SELECT count(*) FROM public.store_requisitions
           WHERE tenant_id = ${tenantId}::uuid ${storeReadScopeSql(scope)} AND status = 'pending') AS pending_requests
    `);
    return {
      totalItems: Number(stats?.total_items ?? 0), // justified: dimensionless PostgreSQL row count, never asset value or money.
      lowStock: Number(stats?.low_stock ?? 0), // justified: dimensionless PostgreSQL row count, never asset value or money.
      outOfStock: Number(stats?.out_of_stock ?? 0), // justified: dimensionless PostgreSQL row count, never asset value or money.
      pendingRequests: Number(stats?.pending_requests ?? 0), // justified: dimensionless PostgreSQL row count, never asset value or money.
    };
  }

  listItems(userId: string, search?: string, limit = 50, page = 1) {
    return listScopedStoreItems(this.prisma, userId, search, limit, page);
  }

  async listTransactions(userId: string, limit = 20) {
    const { tenantId, scope } = await resolveStoreActorContext(
      this.prisma,
      userId,
    );
    const take = Math.min(Math.max(limit, 1), 100);
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT t.*,
        json_build_object('name', i.name, 'sku', i.sku) AS store_item
      FROM public.store_transactions t
      LEFT JOIN public.store_items i ON i.id = t.item_id
      WHERE t.tenant_id = ${tenantId}::uuid ${storeReadScopeSql(scope, 'i.organization_id')}
      ORDER BY t.created_at DESC
      LIMIT ${take}
    `);
  }

  async createTransaction(userId: string, data: StoreTransactionInput) {
    const { tenantId, scope } = await resolveStoreActorContext(
      this.prisma,
      userId,
    );
    // Backend is the single authoritative atomic path: stock validated +
    // on-hand decremented/incremented inside one tx (see helper).
    return createStoreTransactionAtomic(
      this.prisma,
      tenantId,
      userId,
      data,
      scope,
    );
  }

  async listRequisitions(userId: string, status?: string) {
    const { tenantId, scope } = await resolveStoreActorContext(
      this.prisma,
      userId,
    );
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT * FROM public.store_requisitions
      WHERE tenant_id = ${tenantId}::uuid ${storeReadScopeSql(scope)}
        AND (${status ?? null}::text IS NULL OR status = ${status ?? null}::text)
      ORDER BY created_at DESC
      LIMIT 100
    `);
  }

  // Single tenant-scoped store item. The portal's adjustStock() re-fetches the
  // item after committing a stock movement; without this the GET 404'd, the
  // mutation rejected after the movement already applied, and a retry (the
  // transaction has no idempotency key) risked a duplicate stock movement.
  async getItem(userId: string, itemId: string) {
    const { tenantId, scope } = await resolveStoreActorContext(
      this.prisma,
      userId,
    );
    const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        SELECT * FROM public.store_items
        WHERE id = ${itemId}::uuid AND tenant_id = ${tenantId}::uuid ${storeReadScopeSql(scope)}
      `,
    );
    if (!row) throw new NotFoundException('Store item not found');
    return row;
  }

  async updateItemQuantity(userId: string, itemId: string, quantity: number) {
    const { tenantId, scope } = await resolveStoreActorContext(
      this.prisma,
      userId,
    );
    // tenant_id is in the UPDATE … WHERE so another tenant's row never matches
    // (no bare-id update). UPDATE … RETURNING is empty for a miss → 404.
    const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        UPDATE public.store_items
        SET current_quantity = ${quantity}, updated_at = now()
        WHERE id = ${itemId}::uuid AND tenant_id = ${tenantId}::uuid ${storeWriteScopeSql(scope)}
        RETURNING *
      `,
    );
    if (!row) throw new NotFoundException('Store item not found');
    return row;
  }

  async processRequisition(
    userId: string,
    requisitionId: string,
    status: string,
  ) {
    return processScopedStoreRequisition(
      this.prisma,
      userId,
      requisitionId,
      status,
    );
  }
}
