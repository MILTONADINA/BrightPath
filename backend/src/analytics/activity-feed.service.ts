import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import {
  keysetPage,
  keysetWindow,
  type KeysetPage,
} from './dto/analytics-page-query.dto';
import {
  actionPrefixesForCategory,
  AUDIT_ACTION_CATEGORY_OPTIONS,
  AuditActionCategory,
} from './audit-action-taxonomy';

export interface ActivityFeedItem {
  id: string;
  tenant_id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details?: Record<string, unknown>;
  created_at: string;
}

export type ActivityFeedPage = KeysetPage<ActivityFeedItem> & {
  meta: { categories: Array<{ value: string; label: string }> };
};

export interface ActivityFeedWindow {
  limit?: number;
  after?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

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
    return profile?.tenant_id || '';
  }

  /** Tenant-wide feed (every audit entry for the authenticated tenant). */
  async getTenantFeed(
    tenantId: string,
    window: ActivityFeedWindow = {},
    search?: string,
    category?: AuditActionCategory,
  ): Promise<ActivityFeedPage> {
    if (!tenantId)
      return this.withCategories(keysetPage([], keysetWindow(window).limit));
    return this.query({ tenant_id: tenantId }, window, search, category);
  }

  /** Feed scoped to a single user's actions within their tenant. */
  async getUserFeed(
    userId: string,
    tenantId: string,
    limit = 20,
  ): Promise<ActivityFeedItem[]> {
    const resolved = tenantId || (await this.resolveTenantId(userId));
    if (!resolved) return [];
    return (
      await this.query({ tenant_id: resolved, user_id: userId }, { limit })
    ).data;
  }

  private withCategories(page: KeysetPage<ActivityFeedItem>): ActivityFeedPage {
    return {
      data: page.data,
      meta: { ...page.meta, categories: AUDIT_ACTION_CATEGORY_OPTIONS },
    };
  }

  private async query(
    baseWhere: { tenant_id: string; user_id?: string },
    window: ActivityFeedWindow,
    search?: string,
    category?: AuditActionCategory,
  ): Promise<ActivityFeedPage> {
    const { limit, cursor, args } = keysetWindow(window);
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
    // The anchor must be a row of this tenant (and user, for the own-actions
    // feed): a cursor naming another tenant's audit row fails like a bad one.
    await assertScopedUuidPaginationAnchor(cursor, (id) =>
      this.prisma.audit_logs.findFirst({
        where: { ...baseWhere, id },
        select: { id: true },
      }),
    );
    const found = await this.prisma.audit_logs.findMany({
      where,
      ...args,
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
    });
    const rows: AuditLogRow[] = found;
    return this.withCategories(
      keysetPage(
        rows.slice(0, limit).map((row) => this.toFeedItem(row)),
        limit,
        rows[limit],
      ),
    );
  }

  private toFeedItem(row: AuditLogRow): ActivityFeedItem {
    const details = isRecord(row.changes) ? row.changes : undefined;
    return {
      id: row.id,
      tenant_id: row.tenant_id ?? '',
      user_id: row.user_id ?? '',
      action: row.action,
      entity_type: row.resource_type,
      entity_id: row.resource_id ?? '',
      details,
      created_at: row.created_at.toISOString(),
    };
  }
}
