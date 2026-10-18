import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Audit-style activity-feed item, matching the portal's `ActivityFeedItem`
 * (apps/portal/src/lib/api/activities/houses.ts).
 */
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
 * Derives a teacher's personal activity feed from `audit_logs`, scoped to the
 * teacher's own user id within their tenant.
 */
@Injectable()
export class TeacherActivityService {
  private readonly logger = new Logger(TeacherActivityService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenantId(userId: string): Promise<string | null> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  async getFeed(
    userId: string,
    tenantId: string,
    limit = 20,
    offset = 0,
  ): Promise<ActivityFeedItem[]> {
    const resolved = tenantId || (await this.resolveTenantId(userId));
    if (!resolved || !userId) return [];
    const take = Math.min(Math.max(1, limit), 100);
    const skip = Math.max(0, offset);
    try {
      const rows = (await this.prisma.audit_logs.findMany({
        where: { tenant_id: resolved, user_id: userId },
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
      return rows.map((row) => this.toFeedItem(row, resolved));
    } catch (error) {
      this.logger.error(
        'teacher activity-feed query failed',
        error instanceof Error ? error.message : error,
      );
      // INV-TRUTH-001: a failed audit-log read is not an empty activity feed;
      // propagate the failure so callers can distinguish an outage from a
      // teacher who genuinely has no activity.
      throw error;
    }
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
