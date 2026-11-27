import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { isUndefinedTableError } from '../common/pg-error.util';
import { findScheduledJobTenantId } from './platform-audit-tenant.helper';
import { listSecurityAuditPage } from './platform-security-audit-pagination.helper';
import { authoritativeAuditLogSql } from '../audit/audit-read-scope.helper';
import { PlatformReleaseReadinessReader } from './platform-release-readiness.helper';

@Injectable()
export class PlatformAuditJobsService {
  private readonly logger = new Logger(PlatformAuditJobsService.name);

  private readonly releaseReader: PlatformReleaseReadinessReader;

  constructor(
    private prisma: PrismaService,
    @Optional() releaseReader?: PlatformReleaseReadinessReader,
  ) {
    this.releaseReader = releaseReader ?? new PlatformReleaseReadinessReader();
  }

  // ===== AUDIT LOGS =====

  async getAuditLogs(limit = 100) {
    // FR-012 (feature 78): interactive audit reads page at 100 or fewer.
    const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100);
    return this.prisma.audit_log_entries.findMany({
      orderBy: { created_at: 'desc' },
      take: safeLimit,
    });
  }

  async getSecurityAuditLogs(limit = 100, after?: string) {
    return listSecurityAuditPage(this.prisma, this.logger, limit, after);
  }

  // ===== SCHEDULED JOBS =====

  async getScheduledJobs() {
    try {
      // scheduled_jobs has no is_active column — the state lives in `status`
      // TEXT DEFAULT 'active' (baseline migration.sql:5364-5378). Project the
      // boolean the UpdateScheduledJobDto/platform-admin UI speak in so the
      // read and the write agree on one contract.
      return await this.prisma
        .$queryRaw`SELECT *, (status = 'active') AS is_active FROM scheduled_jobs ORDER BY name`;
    } catch (error) {
      this.logger.error(
        'getScheduledJobs failed',
        (error as Error)?.message || error,
      );
      // INV-TRUTH-001: a failed database read is not an empty job schedule;
      // rethrow so the operator receives a real error instead of HTTP 200 `[]`.
      throw error;
    }
  }

  getScheduledJobTenantId(id: string) {
    return findScheduledJobTenantId(this.prisma, id);
  }

  async updateScheduledJob(id: string, data: Record<string, unknown>) {
    try {
      // R113-05: this wrote `is_active`, a column scheduled_jobs does not have
      // (no ADD COLUMN for it exists in the baseline, applied-ddl.sql or
      // supabase/migrations). Every enable/disable AND every schedule edit in
      // the same statement therefore raised 42703 and was discarded, while the
      // catch below returned a 200 envelope and platform.service.ts wrote an
      // audit row asserting the change had landed. Map the DTO's boolean onto
      // the real `status` column instead; undefined leaves status untouched.
      const isActive = data.is_active as boolean | undefined;
      const status =
        typeof isActive === 'boolean' ? (isActive ? 'active' : 'paused') : null;
      const schedule = (data.schedule as string) || null;
      await this.prisma.$executeRaw`
        UPDATE scheduled_jobs SET
          status = COALESCE(${status}, status),
          schedule = COALESCE(${schedule}, schedule),
          updated_at = NOW()
        WHERE id = ${id}::uuid
      `;
      return { success: true };
    } catch (error) {
      this.logger.error(
        'updateScheduledJob failed',
        (error as Error)?.message || error,
      );
      // envelope: intentional 200 ONLY for a genuinely absent relation —
      // graceful degradation when the optional scheduled_jobs table is not
      // provisioned in a deployment (SG-29/BDB-12 reviewed). The catch used to
      // be unconditional, which is exactly how a phantom column masqueraded as
      // "table not available" for the life of this endpoint; any other fault
      // now surfaces as a 500 rather than a silent soft-fail.
      if (!isUndefinedTableError(error)) throw error;
      return { success: false, message: 'Scheduled jobs table not available' };
    }
  }

  // ===== SYSTEM HEALTH =====

  /**
   * R6-21: Real subsystem probe for the platform-admin system-health view.
   *
   * Previously this returned a hardcoded all-"healthy" constant, which meant the
   * one in-app place an operator checks during an outage would actively lie
   * (fail-open observability). We now actively probe each subsystem and report
   * its real status:
   *   - database:  `SELECT 1` round-trip — "healthy" | "down"
   *   - functions: confirms a core RPC exists in pg_proc — "healthy" | "down"
   *   - storage:   Supabase Storage env presence — "healthy" | "unconfigured"
   * A probe failure is surfaced, never swallowed into a green status.
   * Feature 35 US-35.5: `release` adds artifact identity (git tree hash),
   * catalogue digest and release authority state ("down" while ADR-007 is
   * unaccepted) from the verified manifest file; never a secret.
   */
  async getSystemHealth() {
    const lastChecked = new Date().toISOString();

    const database = await this.probeDatabase();
    const functions = await this.probeFunctions();
    const storage = this.probeStorage();
    const release = await this.releaseReader.healthIdentity();

    return { database, storage, functions, release, lastChecked };
  }

  /** DB connectivity probe — "healthy" when a trivial round-trip succeeds. */
  private async probeDatabase(): Promise<'healthy' | 'down'> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return 'healthy';
    } catch (error) {
      this.logger.error(
        'system-health database probe failed',
        (error as Error)?.message || error,
      );
      return 'down';
    }
  }

  /**
   * Edge/RPC probe — confirms a core platform RPC is present. We check
   * existence in pg_proc rather than invoking it (no side effects); a missing
   * function or a failed probe both report "down".
   */
  private async probeFunctions(): Promise<'healthy' | 'down'> {
    try {
      const rows = await this.prisma.$queryRaw<Array<{ exists: boolean }>>`
        SELECT EXISTS (
          SELECT 1 FROM pg_proc WHERE proname = 'get_tenant_entitlements'
        ) as exists
      `;
      return rows?.[0]?.exists ? 'healthy' : 'down';
    } catch (error) {
      this.logger.error(
        'system-health functions probe failed',
        (error as Error)?.message || error,
      );
      return 'down';
    }
  }

  /**
   * Storage probe — Supabase Storage is reached via the project URL + a key.
   * Without a network call we can at least report whether storage is even
   * configured for this deployment; "unconfigured" is an honest signal (vs the
   * old constant "healthy" that hid a missing config entirely).
   */
  private probeStorage(): 'healthy' | 'unconfigured' {
    const url = process.env.SUPABASE_URL;
    const key =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    return url && key ? 'healthy' : 'unconfigured';
  }

  async getLiveActivityFeed(limit = 50) {
    // FR-012/FR-013 (feature 78): authoritative facts only, at most 100 rows.
    const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 100);
    try {
      return await this.prisma
        .$queryRaw`SELECT * FROM audit_logs WHERE ${authoritativeAuditLogSql()} ORDER BY created_at DESC LIMIT ${safeLimit}`;
    } catch (error) {
      this.logger.error(
        'getLiveActivityFeed failed',
        (error as Error)?.message || error,
      );
      // INV-TRUTH-001: a failed audit-log read is not an empty live feed;
      // rethrow so an outage cannot be rendered as a genuine absence of events.
      throw error;
    }
  }
}
