import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  readTvetCursor,
  tvetCursorPage,
  tvetPageLimit,
  TvetPageQuery,
} from './tvet-catalog-pagination.helper';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';

// Trade-department CRUD extracted from TvetIndustryService for Q-10.
// `trade_departments` are the academic-side concept (carpentry, masonry,
// welding, etc.) — separate from `industry_partners`, which are the
// employer-side companies that host attachments. Splitting along the
// entity boundary leaves both sub-services tightly cohesive.

@Injectable()
export class TvetTradesService {
  constructor(private prisma: PrismaService) {}

  async getTrades(tenantId: string, page?: TvetPageQuery) {
    const limit = tvetPageLimit(page);
    const where: Prisma.trade_departmentsWhereInput = {
      tenant_id: tenantId,
      is_active: true,
    };
    const cursor = readTvetCursor(page?.after, 'trades');
    if (cursor) where.AND = [{ OR: [
      { name: { gt: cursor.name } },
      { name: cursor.name, id: { gt: cursor.id } },
    ] }]; // prettier-ignore
    const trades = await this.prisma.trade_departments.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    const rows = trades.map((t) => ({
      id: t.id,
      name: t.name,
      code: t.code,
      trade_category: t.trade_category,
      is_active: t.is_active,
      description: t.description,
      created_at: t.created_at,
      updated_at: t.updated_at,
    }));
    return tvetCursorPage(rows, limit, 'trades', (row) => ({
      name: row.name,
      id: row.id,
    }));
  }

  async getTradeById(id: string, tenantId: string) {
    const trade = await this.prisma.trade_departments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!trade) throw new NotFoundException(`Trade with ID ${id} not found`);
    return {
      id: trade.id,
      name: trade.name,
      code: trade.code,
      trade_category: trade.trade_category,
      is_active: trade.is_active,
      description: trade.description,
      created_at: trade.created_at,
      updated_at: trade.updated_at,
    };
  }

  async createTrade(
    tenantId: string,
    data: {
      name: string;
      code: string;
      trade_category?: string;
      description?: string;
    },
  ) {
    const existing = await this.prisma.trade_departments.findFirst({
      where: { tenant_id: tenantId, code: data.code.toUpperCase() },
    });
    if (existing)
      throw new BadRequestException(
        `Trade with code ${data.code} already exists`,
      );
    const trade = await this.prisma.trade_departments.create({
      data: {
        tenant_id: tenantId,
        name: data.name.trim(),
        code: data.code.toUpperCase().trim(),
        trade_category: data.trade_category?.trim() || null,
        description: data.description?.trim() || null,
        is_active: true,
      },
    });
    return {
      id: trade.id,
      name: trade.name,
      code: trade.code,
      trade_category: trade.trade_category,
      is_active: trade.is_active,
      created_at: trade.created_at,
      updated_at: trade.updated_at,
    };
  }

  async updateTrade(
    id: string,
    tenantId: string,
    data: {
      name?: string;
      code?: string;
      trade_category?: string;
      description?: string;
      is_active?: boolean;
    },
  ) {
    const existing = await this.prisma.trade_departments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException(`Trade with ID ${id} not found`);
    if (data.code && data.code.toUpperCase() !== existing.code) {
      const duplicate = await this.prisma.trade_departments.findFirst({
        where: {
          tenant_id: tenantId,
          code: data.code.toUpperCase(),
          NOT: { id },
        },
      });
      if (duplicate)
        throw new BadRequestException(
          `Trade with code ${data.code} already exists`,
        );
    }
    const updated = await this.prisma.trade_departments.update({
      where: { id, tenant_id: tenantId },
      data: {
        ...(data.name && { name: data.name.trim() }),
        ...(data.code && { code: data.code.toUpperCase().trim() }),
        ...(data.trade_category !== undefined && {
          trade_category: data.trade_category?.trim() || null,
        }),
        ...(data.description !== undefined && {
          description: data.description?.trim() || null,
        }),
        ...(data.is_active !== undefined && { is_active: data.is_active }),
        updated_at: new Date(),
      },
    });
    return {
      id: updated.id,
      name: updated.name,
      code: updated.code,
      trade_category: updated.trade_category,
      is_active: updated.is_active,
      created_at: updated.created_at,
      updated_at: updated.updated_at,
    };
  }

  async deleteTrade(id: string, tenantId: string) {
    return deleteParentWithLockedGuard(
      this.prisma,
      'trade_departments',
      id,
      tenantId,
      () => new NotFoundException(`Trade with ID ${id} not found`),
      async (tx) => {
        const placementCount = await tx.attachment_placements.count({
          where: { trade_department_id: id, tenant_id: tenantId },
        });
        if (placementCount > 0) {
          throw new BadRequestException(
            `Cannot delete trade with ${placementCount} active placements. Remove them first.`,
          );
        }
        await tx.trade_departments.deleteMany({
          where: { id, tenant_id: tenantId },
        });
        return { success: true, message: 'Trade deleted successfully' };
      },
    );
  }
}
