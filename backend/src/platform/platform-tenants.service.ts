import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { INACTIVE_TENANT_STATUSES } from '../auth/tenant-active.guard';
import { decommissionTenant } from './platform-tenant-decommission.helper';
import { claimTenantSlug } from './platform-tenant-slug.helper';
import { issueDomainClaim } from './platform-tenant-domain-claim.helper';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { listPlatformTenantsPage } from './platform-tenants-pagination.helper';
import {
  buildTenantSubscriptionWrites,
  resolveSubscriptionActivation,
  type SubscriptionActivationInput,
} from './platform-subscription-activation.helper';

interface CreateTenantInput {
  name: string;
  type?: string;
  institution_level?: string;
  slug?: string;
  country_code: string;
  currency?: string;
  tier?: string;
  subdomain?: string;
  custom_domain?: string;
  active?: boolean;
}

@Injectable()
export class PlatformTenantsService {
  constructor(
    private prisma: PrismaService,
    private readonly subscriptionCache: SubscriptionCacheService,
  ) {}

  async createTenant(input: CreateTenantInput) {
    // feature-36 FR-024: the slug is bound by the unique constraint on
    // tenants.slug, never by a find-then-suffix pre-check that two requests race.
    // The reserved set is the PLATFORM_CATALOGUE table (O-36-3), read per claim.
    const reserved = await this.reservedSlugs();
    return claimTenantSlug(
      { slug: input.slug, name: input.name },
      reserved,
      // One transaction per attempt: a P2002 rolls the attempt back, so the
      // pending domain claim commits with its tenant or not at all.
      (slug) =>
        this.prisma.$transaction(async (tx) => {
          const tenant = await tx.tenants.create({
            data: {
              name: input.name,
              type: input.type || input.institution_level || 'k12',
              slug,
              country_code: input.country_code.toUpperCase(),
              currency: input.currency || 'KES',
              subscription_tier: input.tier || 'trial',
              status: 'active',
              is_active: input.active ?? true,
            },
          });
          // FR-021: tenants.domain is never set at creation. A custom domain
          // is a pending claim that binds only on the exact DNS challenge.
          if (input.custom_domain) {
            await issueDomainClaim(tx, {
              tenantId: tenant.id,
              domain: input.custom_domain,
              intentId: tenant.id,
              actorId: null,
              now: new Date(),
            });
          }
          return tenant;
        }),
    );
  }

  private async reservedSlugs(): Promise<ReadonlySet<string>> {
    const rows = await this.prisma.platform_reserved_slugs.findMany({
      select: { slug: true },
    });
    return new Set(rows.map((row) => row.slug));
  }

  /** See platform-tenant-decommission.helper.ts for why this is not a delete. */
  async deleteTenant(id: string) {
    return decommissionTenant(this.prisma, id);
  }

  async getTenants(limit = 100, search?: string, after?: string) {
    return listPlatformTenantsPage(this.prisma, limit, search, after);
  }

  async getTenantById(id: string) {
    return this.prisma.tenants.findUnique({
      where: { id },
    });
  }

  async updateTenant(
    id: string,
    data: {
      name?: string;
      status?: string;
      subscription_tier?: string;
      country_code?: string;
    },
    _actorId?: string,
  ) {
    // Explicit allowlist — only real tenants columns reach Prisma. No spread,
    // so a phantom DTO field (e.g. the old `country`) can never 500.
    // tenants.domain is NOT writable here (FR-021): it binds only through the
    // exact DNS challenge in platform-tenant-domain.service.ts.
    const update: Record<string, unknown> = {};
    if (data.name !== undefined) update.name = data.name;
    if (data.status !== undefined) {
      update.status = data.status;
      // is_active must track status, or the decommission is a one-way door.
      // assertTenantActive refuses on EITHER signal, the decommission write
      // sets both, and PATCH was the only reversal route — but it wrote status
      // alone and UpdateTenantDto has no is_active field, so nothing could
      // ever clear the flag again. Reactivating a school left every one of its
      // users at 401 permanently, recoverable only by direct SQL.
      update.is_active = !INACTIVE_TENANT_STATUSES.includes(
        String(data.status).toLowerCase(),
      );
    }
    if (data.subscription_tier !== undefined)
      update.subscription_tier = data.subscription_tier;
    if (data.country_code !== undefined)
      update.country_code = data.country_code;
    return this.prisma.tenants.update({
      where: { id },
      data: update,
    });
  }

  async getTenantAnalytics(tenantId: string) {
    const [studentCount, staffCount, classCount] = await Promise.all([
      this.prisma.students.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
      this.prisma.class_sections.count({ where: { tenant_id: tenantId } }),
    ]);
    return { studentCount, staffCount, classCount };
  }

  async getTenantSubscription(tenantId: string) {
    return this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      include: {
        plan_catalog: {
          select: {
            id: true,
            name: true,
            display_name: true,
            monthly_price_cents: true,
            features: true,
            is_active: true,
          },
        },
      },
    });
  }

  async upsertTenantSubscription(
    tenantId: string,
    data: SubscriptionActivationInput,
  ) {
    const now = new Date();
    // FR-006/FR-011/FR-012: activation is refused before any write unless it
    // references approved terms (see platform-subscription-activation.helper.ts).
    const activation = await resolveSubscriptionActivation(
      this.prisma,
      tenantId,
      data,
      now,
    );
    const existing = await this.getTenantSubscription(tenantId);
    // Activation and its terms row commit together or not at all.
    const writes = buildTenantSubscriptionWrites(
      this.prisma,
      tenantId,
      data,
      existing,
      activation,
      now,
    );
    const [result] = await this.prisma.$transaction(writes);
    // Guard caches status for 60s — clear it so the admin change takes effect now.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    return result;
  }
}
