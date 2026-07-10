import {
  Injectable,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
  startDate?: string;
  endDate?: string;
  impersonatorId?: string;
  impersonatedId?: string;
  /** 'true' | 'false' as supplied by the query DTO (IsBooleanString). */
  isActive?: string;
  limit?: number;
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
  ): Promise<ImpersonationLogRow[]> {
    const limit = Math.min(Math.max(filters?.limit ?? 100, 1), 500);
    const isActive =
      filters?.isActive === 'true'
        ? true
        : filters?.isActive === 'false'
          ? false
          : null;
    try {
      const rows = await this.prisma.$queryRaw<
        Array<{
          id: string;
          impersonator_id: string;
          impersonator_name: string | null;
          target_user_id: string;
          target_user_name: string | null;
          tenant_id: string;
          reason: string | null;
          started_at: Date | null;
          ended_at: Date | null;
          actions_performed: bigint | number;
        }>
      >`
        SELECT il.id,
               il.admin_id AS impersonator_id,
               ap.full_name AS impersonator_name,
               il.target_user_id,
               tp.full_name AS target_user_name,
               il.tenant_id,
               il.reason,
               il.started_at,
               il.ended_at,
               (SELECT COUNT(*) FROM audit_logs a
                  WHERE a.resource_type = 'impersonation'
                    AND a.resource_id = il.id) AS actions_performed
        FROM impersonation_logs il
        LEFT JOIN profiles ap ON ap.id = il.admin_id
        LEFT JOIN profiles tp ON tp.id = il.target_user_id
        WHERE il.tenant_id = ${tenantId}
          AND (${filters?.impersonatorId ?? null}::uuid IS NULL OR il.admin_id = ${filters?.impersonatorId ?? null}::uuid)
          AND (${filters?.impersonatedId ?? null}::uuid IS NULL OR il.target_user_id = ${filters?.impersonatedId ?? null}::uuid)
          AND (${filters?.startDate ?? null}::timestamptz IS NULL OR il.started_at >= ${filters?.startDate ?? null}::timestamptz)
          AND (${filters?.endDate ?? null}::timestamptz IS NULL OR il.started_at <= ${filters?.endDate ?? null}::timestamptz)
          AND (${isActive}::boolean IS NULL OR (il.ended_at IS NULL) = ${isActive}::boolean)
        ORDER BY il.started_at DESC
        LIMIT ${limit}
      `;
      return rows.map((r) => ({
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
    } catch (error) {
      this.logger.error('fetchLogs failed', (error as Error)?.message || error);
      throw new InternalServerErrorException(
        'Failed to load impersonation logs',
      );
    }
  }

  async fetchStats(
    tenantId: string,
    periodDays = 30,
  ): Promise<ImpersonationStatsResult> {
    const days = Math.min(Math.max(periodDays, 1), 365);
    try {
      const rows = await this.prisma.$queryRaw<
        Array<{
          total_sessions: bigint;
          active_sessions: bigint;
          unique_impersonators: bigint;
          unique_targets: bigint;
          avg_session_duration_minutes: number | null;
        }>
      >`
        SELECT COUNT(*) AS total_sessions,
               COUNT(*) FILTER (WHERE ended_at IS NULL) AS active_sessions,
               COUNT(DISTINCT admin_id) AS unique_impersonators,
               COUNT(DISTINCT target_user_id) AS unique_targets,
               AVG(EXTRACT(EPOCH FROM (ended_at - started_at)) / 60.0)
                 FILTER (WHERE ended_at IS NOT NULL) AS avg_session_duration_minutes
        FROM impersonation_logs
        WHERE tenant_id = ${tenantId}
          AND started_at >= NOW() - (${days} * INTERVAL '1 day')
      `;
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
