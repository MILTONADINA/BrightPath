import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { INACTIVE_TENANT_STATUSES } from '../auth/tenant-active.guard';
import { decommissionTenant } from './platform-tenant-decommission.helper';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { listPlatformTenantsPage } from './platform-tenants-pagination.helper';
import { buildReactivationUpdateData } from './subscription-period.util';
import {
  buildSubscriptionTermsUpsert,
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

  private slugify(value: string): string {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  async createTenant(input: CreateTenantInput) {
    const baseSlug = this.slugify(input.slug || input.name) || 'tenant';
    // Guarantee slug uniqueness (model has @unique on slug) without racing.
    let slug = baseSlug;
    let suffix = 1;
    while (await this.prisma.tenants.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${suffix++}`;
      if (suffix > 50) {
        throw new ConflictException('Unable to derive a unique tenant slug');
      }
    }

    return this.prisma.tenants.create({
      data: {
        name: input.name,
        type: input.type || input.institution_level || 'k12',
        slug,
        country_code: input.country_code.toUpperCase(),
        currency: input.currency || 'KES',
        subscription_tier: input.tier || 'trial',
        domain: input.custom_domain || null,
        status: 'active',
        is_active: input.active ?? true,
      },
    });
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
      domain?: string;
      status?: string;
      subscription_tier?: string;
      country_code?: string;
    },
    _actorId?: string,
  ) {
    // Explicit allowlist — only real tenants columns reach Prisma. No spread,
    // so a phantom DTO field (e.g. the old `country`) can never 500.
    const update: Record<string, unknown> = {};
    if (data.name !== undefined) update.name = data.name;
    if (data.domain !== undefined) update.domain = data.domain;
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
    const status = data.status || 'active';
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const subscriptionWrite = activation
      ? this.prisma.tenant_subscription.upsert({
          where: { tenant_id: tenantId },
          create: {
            tenant_id: tenantId,
            plan_id: activation.planId,
            status,
            current_period_start: now,
            current_period_end: activation.periodEnd,
            trial_ends_at: null,
          },
          update: {
            plan_id: activation.planId,
            status,
            trial_ends_at: null,
            current_period_start: now,
            current_period_end: activation.periodEnd,
            updated_at: now,
          },
        })
      : existing
        ? this.prisma.tenant_subscription.update({
            where: { tenant_id: tenantId },
            data: buildReactivationUpdateData(
              data.plan_id,
              status,
              null,
              now,
              periodEnd,
              existing.current_period_end,
            ),
          })
        : this.prisma.tenant_subscription.create({
            data: {
              tenant_id: tenantId,
              plan_id: data.plan_id,
              status,
              current_period_start: now,
              current_period_end: periodEnd,
              trial_ends_at: null,
            },
          });
    // Activation and its terms row commit together or not at all.
    const writes = activation
      ? [
          subscriptionWrite,
          buildSubscriptionTermsUpsert(this.prisma, tenantId, activation, now),
        ]
      : [subscriptionWrite];
    const [result] = await this.prisma.$transaction(writes);
    // Guard caches status for 60s — clear it so the admin change takes effect now.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    return result;
  }
}
