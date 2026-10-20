import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  actionPrefixesForCategory,
  AUDIT_ACTION_CATEGORY_OPTIONS,
  AuditActionCategory,
} from './audit-action-taxonomy';
import { requireTenantId } from '../common/require-tenant-id';

export interface ActivityFeedItem {
  id: string;
  tenant_id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  details?: Record<string, unknown>;
  created_at: string;
}

export interface ActivityFeedPage {
  data: ActivityFeedItem[];
  meta: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
    categories: Array<{ value: string; label: string }>;
  };
}

interface AuditLogRow {
  id: string;
  tenant_id: string | null;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  changes: unknown;
  created_at: Date;
}

/**
 * Derives an audit-style activity feed from the `audit_logs` table. Used by
 * both the analytics (tenant-wide) and teacher (own-user) feed endpoints.
 */
@Injectable()
export class ActivityFeedService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve the caller's tenant from their profile. */
  async resolveTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return requireTenantId(profile?.tenant_id);
  }

  /** Tenant-wide feed (every audit entry for the authenticated tenant). */
  async getTenantFeed(
    tenantId: string,
    limit = 20,
    offset = 0,
    search?: string,
    category?: AuditActionCategory,
  ): Promise<ActivityFeedPage> {
    if (!tenantId) {
      return {
        data: [],
        meta: {
          total: 0,
          limit,
          offset,
          hasMore: false,
          categories: AUDIT_ACTION_CATEGORY_OPTIONS,
        },
      };
    }
    return this.query({ tenant_id: tenantId }, limit, offset, search, category);
  }

  /** Feed scoped to a single user's actions within their tenant. */
  async getUserFeed(
    userId: string,
    tenantId: string,
    limit = 20,
    offset = 0,
  ): Promise<ActivityFeedItem[]> {
    const resolved = tenantId || (await this.resolveTenantId(userId));
    return (
      await this.query({ tenant_id: resolved, user_id: userId }, limit, offset)
    ).data;
  }

  private async query(
    baseWhere: { tenant_id: string; user_id?: string },
    limit: number,
    offset: number,
    search?: string,
    category?: AuditActionCategory,
  ): Promise<ActivityFeedPage> {
    const take = Math.min(Math.max(1, limit), 100);
    const skip = Math.max(0, offset);
    const term = search?.trim();
    const resourceIdFilter =
      term &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        term,
      )
        ? [{ resource_id: { equals: term } }]
        : [];
    const where: Prisma.audit_logsWhereInput = {
      ...baseWhere,
      ...(term
        ? {
            OR: [
              { action: { contains: term, mode: 'insensitive' } },
              { resource_type: { contains: term, mode: 'insensitive' } },
              ...resourceIdFilter,
              {
                changes: {
                  path: ['description'],
                  string_contains: term,
                },
              },
            ],
          }
        : {}),
    };
    if (category) {
      const categoryFilter = actionPrefixesForCategory(category).map(
        (prefix) => ({
          action: { startsWith: prefix, mode: 'insensitive' as const },
        }),
      );
      if (where.OR) {
        const searchFilter = where.OR;
        delete where.OR;
        where.AND = [{ OR: searchFilter }, { OR: categoryFilter }];
      } else {
        where.OR = categoryFilter;
      }
    }
    const [foundRows, total] = await Promise.all([
      this.prisma.audit_logs.findMany({
        where,
        take,
        skip,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          tenant_id: true,
          user_id: true,
          action: true,
          resource_type: true,
          resource_id: true,
          changes: true,
          created_at: true,
        },
      }),
      this.prisma.audit_logs.count({ where }),
    ]);
    const rows = foundRows as AuditLogRow[];
    return {
      data: rows.map((row) => this.toFeedItem(row, baseWhere.tenant_id)),
      meta: {
        total,
        limit: take,
        offset: skip,
        hasMore: skip + rows.length < total,
        categories: AUDIT_ACTION_CATEGORY_OPTIONS,
      },
    };
  }

  private toFeedItem(row: AuditLogRow, tenantId: string): ActivityFeedItem {
    const details =
      row.changes && typeof row.changes === 'object'
        ? (row.changes as Record<string, unknown>)
        : undefined;
    return {
      id: row.id,
      tenant_id: tenantId,
      user_id: row.user_id,
      action: row.action,
      entity_type: row.resource_type,
      entity_id: row.resource_id ?? '',
      details,
      created_at: row.created_at.toISOString(),
    };
  }
}
