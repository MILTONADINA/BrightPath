import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertNoRetiredTenantFields,
  LEGACY_REPLACEMENTS,
  legacyOperationRetired,
  type PlatformTenantUpdateInput,
} from './platform-legacy-bypass.helper';
import { listPlatformTenantsPage } from './platform-tenants-pagination.helper';
import { SlugClaimService } from './tenant-lifecycle/slug-claim.service';
import { slugConflict } from './tenant-lifecycle/slug-claim.helper';
import { TENANT_SLUG_PATTERN } from './tenant-lifecycle/dto/slug-claim.dto';
import { isReservedSlug } from './tenant-lifecycle/slug-reserved-words.catalogue';
import { isUniqueViolation } from '../tenancy-lifecycle/tenancy-lifecycle-intent.helper';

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
    private readonly slugClaims: SlugClaimService,
  ) {}

  private slugify(value: string): string {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  /**
   * BP-TENANT-SLUG-CLAIM-001 (FR-024): the slug is reserved and confirmed in
   * the claim namespace inside the same transaction as the tenant insert, so
   * the database (tenants.slug unique + live-claim partial index) arbitrates
   * concurrent creates. A taken slug is a uniform 409; there is no
   * find-then-suffix loop and no silently different slug. A custom domain is
   * never written here (FR-021): it binds only through a verified domain claim.
   * The tier column keeps its schema default; no client tier is accepted.
   */
  async createTenant(
    input: CreateTenantInput,
    actorUserId: string,
    now = new Date(),
  ) {
    if (input.custom_domain) {
      throw legacyOperationRetired('custom_domain at tenant create', [
        LEGACY_REPLACEMENTS.domain,
      ]);
    }
    // FR-022: an inactive tenant is a catalogued restriction, not a create flag.
    if (input.active === false) {
      throw legacyOperationRetired('inactive tenant at create', [
        LEGACY_REPLACEMENTS.restrict,
      ]);
    }
    // FR-006/FR-012: a client-chosen tier is plan text; it grants nothing.
    if (input.tier) {
      throw legacyOperationRetired('tier at tenant create', [
        LEGACY_REPLACEMENTS.subscription,
        LEGACY_REPLACEMENTS.trial,
      ]);
    }
    const slug = this.slugify(input.slug || input.name);
    if (!TENANT_SLUG_PATTERN.test(slug)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Slug must be a 3-63 character DNS label (a-z, 0-9, inner hyphens)',
        { field: 'slug' },
      );
    }
    // Reserved words answer exactly like a held slug, before any write.
    if (isReservedSlug(slug)) throw slugConflict();
    try {
      return await this.prisma.$transaction(async (tx) => {
        const tenant = await tx.tenants.create({
          data: {
            name: input.name,
            type: input.type || input.institution_level || 'k12',
            slug,
            country_code: input.country_code.toUpperCase(),
            currency: input.currency || 'KES',
            domain: null,
            status: 'active',
            is_active: true,
          },
        });
        const claim = await this.slugClaims.reserveInTx(
          tx,
          tenant.id,
          actorUserId,
          { slug, intent_id: `tenant-create:${randomUUID()}` },
          now,
        );
        await this.slugClaims.transitionInTx(
          tx,
          'confirm',
          tenant.id,
          claim.id,
          actorUserId,
          { intent_id: `tenant-create-confirm:${randomUUID()}` },
          now,
        );
        return tenant;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw slugConflict();
      throw error;
    }
  }

  async getTenants(limit = 100, search?: string, after?: string) {
    return listPlatformTenantsPage(this.prisma, limit, search, after);
  }

  async getTenantById(id: string) {
    return this.prisma.tenants.findUnique({
      where: { id },
    });
  }

  /**
   * Name, tier and country only. `domain` (FR-021) and `status` (FR-022) are
   * no longer accepted: the DTO omits them (forbidNonWhitelisted answers 400)
   * and this guard refuses any caller that bypasses the DTO, so domain binding
   * happens only through a verified domain claim and status changes only
   * through the catalogued restrict/lift transitions.
   */
  async updateTenant(
    id: string,
    data: PlatformTenantUpdateInput,
    _actorId?: string,
  ) {
    assertNoRetiredTenantFields(data as Record<string, unknown>);
    // Explicit allowlist — only real tenants columns reach Prisma. No spread.
    const update: Record<string, unknown> = {};
    if (data.name !== undefined) update.name = data.name;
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
}
