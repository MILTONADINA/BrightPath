import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { setTenantFeatureFlag } from '../organization/tenant-settings-merge.helper';
import {
  chunkIds,
  collectAllRows,
  PROFILE_CHUNK_SIZE,
} from './platform-bulk.util';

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
    // Enumerate the FULL admin roster across every selected tenant: cursor-page
    // the role set to exhaustion so no tenant's admins are silently dropped past
    // a single flat cap (each page is itself a bounded findMany — no unbounded
    // scan). The reported `recipients`/`queued` therefore reflect the WHOLE set.
    const roleRows = await collectAllRows<{
      id: string;
      tenant_id: string | null;
      user_id: string;
    }>((cursor, take) =>
      this.prisma.user_roles.findMany({
        // R76: KEYSET (id > cursor) — a hard-deleted boundary user_roles row
        // would make a Prisma `cursor` return [] and drop later tenants' admins
        // from the platform mass email.
        where: {
          tenant_id: { in: tenantIds },
          role: { in: ADMIN_ROLES },
          ...(cursor ? { id: { gt: cursor } } : {}),
        },
        select: { id: true, tenant_id: true, user_id: true },
        orderBy: { id: 'asc' },
        take,
      }),
    );
    const userIds = [...new Set(roleRows.map((r) => r.user_id))];
    // Chunk the profile lookup so a >cap admin audience still resolves fully
    // (each chunk's `in (...)` fetch is bounded by the chunk size).
    const profileById = new Map<
      string,
      { id: string; email: string | null; full_name: string | null }
    >();
    for (const chunk of chunkIds(userIds)) {
      const profiles = await this.prisma.profiles.findMany({
        where: { id: { in: chunk }, email: { not: null } },
        select: { id: true, email: true, full_name: true },
        take: PROFILE_CHUNK_SIZE,
      });
      for (const profile of profiles) profileById.set(profile.id, profile);
    }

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
   * Set a single feature flag on each selected tenant. Uses an atomic
   * `jsonb_set` (setTenantFeatureFlag) instead of a per-tenant read-modify-write
   * of the whole `features` blob, so a concurrent rollout of a DIFFERENT flag is
   * not clobbered. `affected` counts tenants that actually existed.
   */
  async rolloutFeature(
    tenantIds: string[],
    feature: string,
    enabled: boolean,
  ): Promise<{ affected: number }> {
    let affected = 0;
    for (const id of tenantIds) {
      affected += await setTenantFeatureFlag(this.prisma, id, feature, enabled);
    }
    return { affected };
  }
}
