import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createStoreTransactionAtomic,
  StoreTransactionInput,
} from './assets-stores-transaction.helper';

// Terminal requisition states match the ProcessRequisitionDto enum's closed
// values ('fulfilled' = stock dispensed, 'rejected' = denied). Once a
// requisition reaches either, no further transition is allowed. 'completed'
// is NOT a DTO-reachable status, so it must not appear here.
const TERMINAL_REQ_STATUSES = ['fulfilled', 'rejected'];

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

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id)
      throw new NotFoundException('User tenant not found');
    return profile.tenant_id;
  }

  async getStats(userId: string) {
    const tenantId = await this.resolveTenant(userId);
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
           WHERE tenant_id = ${tenantId}::uuid AND is_active = true) AS total_items,
        (SELECT count(*) FROM public.store_items
           WHERE tenant_id = ${tenantId}::uuid AND is_active = true
             AND current_quantity > 0
             AND current_quantity <= COALESCE(min_stock_level, 0)) AS low_stock,
        (SELECT count(*) FROM public.store_items
           WHERE tenant_id = ${tenantId}::uuid AND is_active = true
             AND current_quantity <= 0) AS out_of_stock,
        (SELECT count(*) FROM public.store_requisitions
           WHERE tenant_id = ${tenantId}::uuid AND status = 'pending') AS pending_requests
    `);
    return {
      totalItems: Number(stats?.total_items ?? 0),
      lowStock: Number(stats?.low_stock ?? 0),
      outOfStock: Number(stats?.out_of_stock ?? 0),
      pendingRequests: Number(stats?.pending_requests ?? 0),
    };
  }

  async listItems(userId: string, search?: string, limit = 50) {
    const tenantId = await this.resolveTenant(userId);
    const take = Math.min(Math.max(limit, 1), 100);
    // Escape LIKE metacharacters (\, %, _) so a search for '100%' or 'a_b' is
    // matched literally instead of as a wildcard pattern (which would match
    // unintended rows / force an expensive scan). ESCAPE '\\' pairs with these.
    const term = search ? `%${search.replace(/[\\%_]/g, '\\$&')}%` : null;
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT * FROM public.store_items
      WHERE tenant_id = ${tenantId}::uuid AND is_active = true
        AND (${term}::text IS NULL
             OR name ILIKE ${term}::text ESCAPE '\\'
             OR sku ILIKE ${term}::text ESCAPE '\\')
      ORDER BY name ASC
      LIMIT ${take}
    `);
  }

  async listTransactions(userId: string, limit = 20) {
    const tenantId = await this.resolveTenant(userId);
    const take = Math.min(Math.max(limit, 1), 100);
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT t.*,
        json_build_object('name', i.name, 'sku', i.sku) AS store_item
      FROM public.store_transactions t
      LEFT JOIN public.store_items i ON i.id = t.item_id
      WHERE t.tenant_id = ${tenantId}::uuid
      ORDER BY t.created_at DESC
      LIMIT ${take}
    `);
  }

  async createTransaction(userId: string, data: StoreTransactionInput) {
    const tenantId = await this.resolveTenant(userId);
    // Backend is the single authoritative atomic path: stock validated +
    // on-hand decremented/incremented inside one tx (see helper).
    return createStoreTransactionAtomic(this.prisma, tenantId, userId, data);
  }

  async listRequisitions(userId: string, status?: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.$queryRaw(Prisma.sql`
      SELECT * FROM public.store_requisitions
      WHERE tenant_id = ${tenantId}::uuid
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
    const tenantId = await this.resolveTenant(userId);
    const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        SELECT * FROM public.store_items
        WHERE id = ${itemId}::uuid AND tenant_id = ${tenantId}::uuid
      `,
    );
    if (!row) throw new NotFoundException('Store item not found');
    return row;
  }

  async updateItemQuantity(userId: string, itemId: string, quantity: number) {
    const tenantId = await this.resolveTenant(userId);
    // tenant_id is in the UPDATE … WHERE so another tenant's row never matches
    // (no bare-id update). UPDATE … RETURNING is empty for a miss → 404.
    const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        UPDATE public.store_items
        SET current_quantity = ${quantity}, updated_at = now()
        WHERE id = ${itemId}::uuid AND tenant_id = ${tenantId}::uuid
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
    const tenantId = await this.resolveTenant(userId);
    // Read the current status first (tenant-scoped) so the state machine can be
    // enforced — a bare keyed UPDATE would let an already-approved requisition
    // be re-approved or a terminal one ('fulfilled'/'rejected') be driven back
    // to pending (mirror finance assertRequisitionTransition).
    const [current] = await this.prisma.$queryRaw<Array<{ status: string }>>(
      Prisma.sql`
        SELECT status FROM public.store_requisitions
        WHERE id = ${requisitionId}::uuid AND tenant_id = ${tenantId}::uuid
        LIMIT 1
      `,
    );
    if (!current) throw new NotFoundException('Requisition not found');
    const from = current.status ?? 'pending';
    if (from === status) {
      if (status === 'approved')
        throw new BadRequestException('Requisition is already approved');
    } else if (TERMINAL_REQ_STATUSES.includes(from)) {
      throw new BadRequestException(
        `Invalid requisition status transition: ${from} → ${status}`,
      );
    }

    // TOCTOU: pre-read is advisory. Make the UPDATE itself the compare-and-set
    // (AND status = <from>) so a concurrent flip yields 0 rows -> 409.
    const [row] = await this.prisma.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`
        UPDATE public.store_requisitions
        SET status = ${status}, processed_at = now(), updated_at = now()
        WHERE id = ${requisitionId}::uuid AND tenant_id = ${tenantId}::uuid
          AND status = ${from}
        RETURNING *
      `,
    );
    if (!row) throw new ConflictException('Requisition changed concurrently');
    return row;
  }
}
