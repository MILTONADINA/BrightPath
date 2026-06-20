import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Roles whose holders receive a platform-admin mass email for a tenant. */
const ADMIN_ROLES = [
  'admin',
  'school_admin',
  'org_admin',
  'principal',
  'tvet_principal',
];

/**
 * Platform-admin bulk operations across multiple tenants: mass email (enqueued
 * to the durable email queue), subscription-tier change, and feature-flag
 * rollout. Every write is explicit (no client-trusted columns) and returns the
 * real affected counts — never a fabricated `selectedTenants.length`.
 */
@Injectable()
export class PlatformBulkService {
  private readonly logger = new Logger(PlatformBulkService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolve each tenant's admin recipients and enqueue one durable
   * `send-bulk-email` job per tenant (tenant-scoped broadcast_logs).
   */
  async sendBulkEmail(
    tenantIds: string[],
    subject: string,
    body: string,
    actorId: string | undefined,
  ): Promise<{ tenantsTargeted: number; recipients: number; queued: number }> {
    const html = body;
    const roleRows = await this.prisma.user_roles.findMany({
      where: { tenant_id: { in: tenantIds }, role: { in: ADMIN_ROLES } },
      select: { tenant_id: true, user_id: true },
      take: 5000,
    });
    const userIds = [...new Set(roleRows.map((r) => r.user_id))];
    const profiles = userIds.length
      ? await this.prisma.profiles.findMany({
          where: { id: { in: userIds }, email: { not: null } },
          select: { id: true, email: true, full_name: true },
          take: 5000,
        })
      : [];
    const profileById = new Map(profiles.map((p) => [p.id, p]));

    // Group recipients per tenant so each job carries a tenant-scoped audience.
    const byTenant = new Map<string, Array<{ email: string; name?: string }>>();
    for (const row of roleRows) {
      if (!row.tenant_id) continue;
      const profile = profileById.get(row.user_id);
      if (!profile?.email) continue;
      const list = byTenant.get(row.tenant_id) ?? [];
      if (!list.some((r) => r.email === profile.email)) {
        list.push({
          email: profile.email,
          name: profile.full_name ?? undefined,
        });
      }
      byTenant.set(row.tenant_id, list);
    }

    let recipients = 0;
    let queued = 0;
    for (const [tenantId, list] of byTenant) {
      if (!list.length) continue;
      await this.enqueueBulkEmail(tenantId, list, subject, html);
      recipients += list.length;
      queued += 1;
    }
    this.logger.log(
      `Bulk email by ${actorId ?? 'unknown'}: ${queued} job(s), ${recipients} recipient(s) across ${tenantIds.length} tenant(s)`,
    );
    return { tenantsTargeted: tenantIds.length, recipients, queued };
  }

  /** Enqueue a durable send-bulk-email job (mirrors PgQueueService.enqueue). */
  private async enqueueBulkEmail(
    tenantId: string,
    recipients: Array<{ email: string; name?: string }>,
    subject: string,
    html: string,
  ): Promise<void> {
    await this.prisma.job_queue.create({
      data: {
        queue: 'email',
        name: 'send-bulk-email',
        payload: { recipients, subject, html, tenantId },
        max_attempts: 2,
        tenant_id: tenantId,
      },
      select: { id: true },
    });
  }

  /** Set subscription_tier on each selected tenant. Returns the count updated. */
  async upgradePlan(
    tenantIds: string[],
    tier: string,
  ): Promise<{ upgraded: number }> {
    const result = await this.prisma.tenants.updateMany({
      where: { id: { in: tenantIds } },
      data: { subscription_tier: tier, updated_at: new Date() },
    });
    return { upgraded: result.count };
  }

  /**
   * Merge a single feature flag into each selected tenant's `features` JSON
   * (read-modify-write per tenant so other flags are preserved).
   */
  async rolloutFeature(
    tenantIds: string[],
    feature: string,
    enabled: boolean,
  ): Promise<{ affected: number }> {
    const rows = await this.prisma.tenants.findMany({
      where: { id: { in: tenantIds } },
      select: { id: true, features: true },
      take: 1000,
    });
    let affected = 0;
    for (const row of rows) {
      const current =
        row.features && typeof row.features === 'object'
          ? (row.features as Record<string, unknown>)
          : {};
      const next = { ...current, [feature]: enabled };
      await this.prisma.tenants.update({
        where: { id: row.id },
        data: {
          features: next as Prisma.InputJsonValue,
          updated_at: new Date(),
        },
      });
      affected += 1;
    }
    return { affected };
  }
}
