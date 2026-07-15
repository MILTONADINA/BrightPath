import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Shape the portal expects for each activity-feed item (see
 * apps/portal/src/lib/api/activities/houses.ts `ActivityFeedItem`).
 */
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
  private readonly logger = new Logger(ActivityFeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Resolve the caller's tenant from their profile. */
  async resolveTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id || '';
  }

  /** Tenant-wide feed (every audit entry for the tenant). */
  async getTenantFeed(
    userId: string,
    limit = 20,
    offset = 0,
  ): Promise<ActivityFeedItem[]> {
    const tenantId = await this.resolveTenantId(userId);
    if (!tenantId) return [];
    return this.query({ tenant_id: tenantId }, limit, offset);
  }

  /** Feed scoped to a single user's actions within their tenant. */
  async getUserFeed(
    userId: string,
    tenantId: string,
    limit = 20,
    offset = 0,
  ): Promise<ActivityFeedItem[]> {
    const resolved = tenantId || (await this.resolveTenantId(userId));
    if (!resolved) return [];
    return this.query({ tenant_id: resolved, user_id: userId }, limit, offset);
  }

  private async query(
    where: { tenant_id: string; user_id?: string },
    limit: number,
    offset: number,
  ): Promise<ActivityFeedItem[]> {
    const take = Math.min(Math.max(1, limit), 100);
    const skip = Math.max(0, offset);
    try {
      const rows = (await this.prisma.audit_logs.findMany({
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
      })) as AuditLogRow[];
      return rows.map((row) => this.toFeedItem(row));
    } catch (error) {
      this.logger.error(
        'activity-feed query failed',
        error instanceof Error ? error.message : error,
      );
      return [];
    }
  }

  private toFeedItem(row: AuditLogRow): ActivityFeedItem {
    const details =
      row.changes && typeof row.changes === 'object'
        ? (row.changes as Record<string, unknown>)
        : undefined;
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
