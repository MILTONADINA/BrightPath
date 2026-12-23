import {
  Injectable,
  Logger,
  InternalServerErrorException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  queryImpersonationLogPage,
  queryImpersonationStats,
} from './impersonation-audit-query.helper';

export interface ImpersonationLogRow {
  id: string;
  impersonator_id: string;
  impersonator_name?: string;
  target_user_id: string;
  target_user_name?: string;
  tenant_id: string;
  reason?: string;
  started_at: string | null;
  ended_at?: string;
  actions_performed: number;
}

export interface ImpersonationStatsResult {
  total_sessions: number;
  active_sessions: number;
  unique_impersonators: number;
  unique_targets: number;
  avg_session_duration_minutes: number;
}

export interface ImpersonationLogFilters {
  cursor?: string;
  startDate?: string;
  endDate?: string;
  impersonatorId?: string;
  impersonatedId?: string;
  /** 'true' | 'false' as supplied by the query DTO (IsBooleanString). */
  isActive?: string;
  limit?: number;
}

export interface ImpersonationLogPage {
  items: ImpersonationLogRow[];
  total: number;
  pageInfo: { hasMore: boolean; nextCursor: string | null };
}

/**
 * Read-side queries for the impersonation audit dashboard. Kept separate from
 * the write/lifecycle ImpersonationService to respect the 200-line service
 * limit. Every query is tenant-scoped (tenantId is derived from the caller's
 * JWT in the controller — never trusted from the client).
 */
@Injectable()
export class ImpersonationAuditService {
  private readonly logger = new Logger(ImpersonationAuditService.name);
  constructor(private readonly prisma: PrismaService) {}

  async fetchLogs(
    tenantId: string,
    filters?: ImpersonationLogFilters,
    scope?: ActorOrganizationScope,
  ): Promise<ImpersonationLogPage> {
    const limit = Math.min(Math.max(filters?.limit ?? 50, 1), 100);
    try {
      const page = await queryImpersonationLogPage(
        this.prisma,
        tenantId,
        filters,
        scope,
        limit,
      );
      const items = page.rows.map((r) => ({
        id: r.id,
        impersonator_id: r.impersonator_id,
        impersonator_name: r.impersonator_name ?? undefined,
        target_user_id: r.target_user_id,
        target_user_name: r.target_user_name ?? undefined,
        tenant_id: r.tenant_id,
        reason: r.reason ?? undefined,
        started_at: r.started_at?.toISOString() ?? null,
        ended_at: r.ended_at?.toISOString() ?? undefined,
        actions_performed: Number(r.actions_performed) || 0,
      }));
      return {
        items,
        total: page.total,
        pageInfo: { hasMore: page.hasMore, nextCursor: page.nextCursor },
      };
    } catch (error) {
      // A refused page cursor is the caller's 400, not a failed load.
      if (error instanceof BadRequestException) throw error;
      this.logger.error('fetchLogs failed', (error as Error)?.message || error);
      throw new InternalServerErrorException(
        'Failed to load impersonation logs',
      );
    }
  }

  async fetchStats(
    tenantId: string,
    periodDays = 30,
    scope?: ActorOrganizationScope,
  ): Promise<ImpersonationStatsResult> {
    const days = Math.min(Math.max(periodDays, 1), 365);
    try {
      const rows = await queryImpersonationStats(
        this.prisma,
        tenantId,
        days,
        scope,
      );
      const row = rows?.[0];
      return {
        total_sessions: Number(row?.total_sessions ?? 0),
        active_sessions: Number(row?.active_sessions ?? 0),
        unique_impersonators: Number(row?.unique_impersonators ?? 0),
        unique_targets: Number(row?.unique_targets ?? 0),
        avg_session_duration_minutes:
          Math.round((Number(row?.avg_session_duration_minutes) || 0) * 10) /
          10,
      };
    } catch (error) {
      this.logger.error(
        'fetchStats failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException(
        'Failed to load impersonation stats',
      );
    }
  }
}
