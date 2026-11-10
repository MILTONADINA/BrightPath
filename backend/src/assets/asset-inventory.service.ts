import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateInventoryItemDto,
  UpdateInventoryItemDto,
} from './dto/assets.dto';
import { Prisma } from '@prisma/client';
import { InventoryListQueryDto } from './dto/inventory-list-query.dto';
import {
  INVENTORY_READ_ROLES,
  INVENTORY_WRITE_ROLES,
  inventoryScopeWhere,
  resolveInventoryActor,
  resolveInventoryOrganizationId,
} from './asset-inventory-scope.helper';

/**
 * Inventory items service. Backs the portal "/admin/inventory" board via the
 * /assets/inventory endpoints. tenant_id is always resolved from the JWT
 * (profiles.tenant_id) — never trusted from the request body or params.
 */
@Injectable()
export class AssetInventoryService {
  constructor(private prisma: PrismaService) {}

  private actor(userId: string, roles: readonly string[]) {
    return resolveInventoryActor(this.prisma, userId, roles);
  }

  async list(
    userId: string,
    query: InventoryListQueryDto = new InventoryListQueryDto(),
  ) {
    const ctx = await this.actor(userId, INVENTORY_READ_ROLES);
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const search = query.search?.trim();
    const where: Prisma.inventory_itemsWhereInput = {
      ...inventoryScopeWhere(ctx),
      ...(search
        ? {
            OR: [
              { item_name: { contains: search, mode: 'insensitive' } },
              { item_code: { contains: search, mode: 'insensitive' } },
              { category: { contains: search, mode: 'insensitive' } },
              { location: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.inventory_items.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.inventory_items.count({ where }),
    ]);

    return {
      data,
      meta: { page, limit, total, hasMore: page * limit < total },
    };
  }

  async create(data: CreateInventoryItemDto, userId: string) {
    const ctx = await this.actor(userId, INVENTORY_WRITE_ROLES);
    const tenantId = ctx.tenantId;
    const organizationId = await resolveInventoryOrganizationId(
      this.prisma,
      ctx,
      data.organization_id,
    );

    // Idempotency: item_code is the human-facing SKU. When one is supplied,
    // reject a duplicate within the tenant so a double-submit cannot create two
    // rows for the same physical item. Code-less items are unaffected.
    const itemCode = data.item_code?.trim();
    if (itemCode) {
      const existing = await this.prisma.inventory_items.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          item_code: itemCode,
        },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException(
          `Inventory item with code "${itemCode}" already exists`,
        );
      }
    }

    return this.prisma.inventory_items.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        item_name: data.item_name,
        // Persist the same canonical code used by the duplicate lookup. Storing
        // surrounding spaces creates a second logical SKU that the guard misses.
        item_code: itemCode || undefined,
        category: data.category,
        quantity: data.quantity ?? 0,
        unit: data.unit,
        unit_price: data.unit_price,
        reorder_level: data.reorder_level,
        location: data.location,
        supplier: data.supplier,
      },
    });
  }

  async update(id: string, data: UpdateInventoryItemDto, userId: string) {
    const ctx = await this.actor(userId, INVENTORY_WRITE_ROLES);
    const tenantId = ctx.tenantId;

    const existing = await this.prisma.inventory_items.findFirst({
      where: { id, ...inventoryScopeWhere(ctx) },
    });

    if (!existing) {
      throw new NotFoundException('Inventory item not found');
    }

    // Mirror create()'s SKU uniqueness guard on update so a collision produces
    // a domain error before the database's tenant/code unique index rejects it.
    // Only check when the canonical code changes: a whitespace-padded re-send
    // of the same code must not self-conflict against its own row.
    const newCode = data.item_code?.trim();
    if (newCode && newCode !== existing.item_code) {
      const collision = await this.prisma.inventory_items.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: existing.organization_id,
          item_code: newCode,
          id: { not: id },
        },
        select: { id: true },
      });
      if (collision) {
        throw new ConflictException(
          `Inventory item with code "${newCode}" already exists`,
        );
      }
    }

    return this.prisma.inventory_items.update({
      // FR-014 (BP-BLUEPRINT-0755-001): the write itself carries the tenant and
      // the school the in-scope read found, not only the check above it, so a
      // row moved between the check and the write cannot be updated elsewhere.
      where: {
        id,
        tenant_id: tenantId,
        organization_id: existing.organization_id,
      },
      data: {
        item_name: data.item_name,
        // A trimmed lookup followed by a raw write lets " INV-1 " and "INV-1"
        // coexist as separate stock rows. Blank explicitly clears the code.
        item_code: data.item_code === undefined ? undefined : newCode || null,
        category: data.category,
        quantity: data.quantity,
        unit: data.unit,
        unit_price: data.unit_price,
        reorder_level: data.reorder_level,
        location: data.location,
        supplier: data.supplier,
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, userId: string): Promise<void> {
    const ctx = await this.actor(userId, INVENTORY_WRITE_ROLES);

    const existing = await this.prisma.inventory_items.findFirst({
      where: { id, ...inventoryScopeWhere(ctx) },
    });

    if (!existing) {
      throw new NotFoundException('Inventory item not found');
    }

    await this.prisma.inventory_items.deleteMany({
      where: { id, ...inventoryScopeWhere(ctx) },
    });
  }
}
