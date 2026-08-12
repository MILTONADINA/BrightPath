import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlatformAuditJobsService {
  private readonly logger = new Logger(PlatformAuditJobsService.name);

  constructor(private prisma: PrismaService) {}

  // ===== AUDIT LOGS =====

  async getAuditLogs(limit = 100) {
    // Cap the client-supplied limit (1..500) so a huge `take` can't be used to
    // pull the entire audit table at scale, matching the sibling methods.
    const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 500);
    return this.prisma.audit_log_entries.findMany({
      orderBy: { created_at: 'desc' },
      take: safeLimit,
    });
  }

  async getSecurityAuditLogs(page = 1, limit = 100) {
    const safePage = Math.min(Math.max(1, Number(page) || 1), 100000);
    const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100);
    const skip = (safePage - 1) * safeLimit;
    try {
      const [data, totals] = await Promise.all([
        this.prisma.$queryRaw<unknown[]>`
          SELECT * FROM audit_logs
          ORDER BY created_at DESC, id DESC
          LIMIT ${safeLimit} OFFSET ${skip}
        `,
        this.prisma.$queryRaw<Array<{ total: bigint }>>`
          SELECT COUNT(*) AS total FROM audit_logs
        `,
      ]);
      const total = Number(totals[0]?.total ?? 0);
      return {
        data,
        meta: {
          total,
          page: safePage,
          limit: safeLimit,
          hasMore: safePage * safeLimit < total,
        },
      };
    } catch (error) {
      this.logger.error(
        'getSecurityAuditLogs raw query failed, falling back to ORM',
        (error as Error)?.message || error,
      );
      const [data, total] = await Promise.all([
        this.prisma.audit_log_entries.findMany({
          skip,
          take: safeLimit,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
        this.prisma.audit_log_entries.count(),
      ]);
      return {
        data,
        meta: {
          total,
          page: safePage,
          limit: safeLimit,
          hasMore: safePage * safeLimit < total,
        },
      };
    }
  }

  // ===== SCHEDULED JOBS =====

  async getScheduledJobs() {
    try {
      return await this.prisma
        .$queryRaw`SELECT * FROM scheduled_jobs ORDER BY name`;
    } catch (error) {
      this.logger.error(
        'getScheduledJobs failed',
        (error as Error)?.message || error,
      );
      return [];
    }
  }

  async updateScheduledJob(id: string, data: Record<string, unknown>) {
    try {
      const isActive = data.is_active as boolean;
      const schedule = (data.schedule as string) || null;
      await this.prisma.$executeRaw`
        UPDATE scheduled_jobs SET
          is_active = COALESCE(${isActive}, is_active),
          schedule = COALESCE(${schedule}, schedule),
          updated_at = NOW()
        WHERE id = ${id}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error(
        'updateScheduledJob failed',
        (error as Error)?.message || error,
      );
      // envelope: intentional 200 — graceful degradation when the optional
      // scheduled_jobs table is absent in a deployment; the platform-admin
      // UI treats this as a soft-fail (SG-29/BDB-12 reviewed).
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
   */
  async getSystemHealth() {
    const lastChecked = new Date().toISOString();

    const database = await this.probeDatabase();
    const functions = await this.probeFunctions();
    const storage = this.probeStorage();

    return { database, storage, functions, lastChecked };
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
    const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 500);
    try {
      return await this.prisma
        .$queryRaw`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ${safeLimit}`;
    } catch (error) {
      this.logger.error(
        'getLiveActivityFeed failed',
        (error as Error)?.message || error,
      );
      return [];
    }
  }
}
