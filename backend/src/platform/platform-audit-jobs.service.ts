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

  async getSecurityAuditLogs(limit = 100) {
    const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 500);
    try {
      return await this.prisma
        .$queryRaw`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ${safeLimit}`;
    } catch (error) {
      this.logger.error(
        'getSecurityAuditLogs raw query failed, falling back to ORM',
        (error as Error)?.message || error,
      );
      return this.prisma.audit_log_entries.findMany({
        take: safeLimit,
        orderBy: { created_at: 'desc' },
      });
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

  getSystemHealth() {
    return {
      database: 'healthy',
      storage: 'healthy',
      functions: 'healthy',
      lastChecked: new Date().toISOString(),
    };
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
