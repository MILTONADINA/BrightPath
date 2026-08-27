import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { mergeTenantSettings } from '../organization/tenant-settings-merge.helper';
import {
  isSupportedCurrencyCode,
  normalizeCurrencyCode,
} from '../common/iso-currency';
import { withFeeCatalogLock } from '../finance/fee-catalog-lock.helper';

/**
 * Write-side service for tenant-scoped system settings and the caller's own
 * tenant localization. tenant_id is always supplied by the controller from the
 * JWT — never from the request body.
 */
@Injectable()
export class SettingsSystemService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Read one system_settings row for the tenant.
   *
   * The write side existed alone, so the Backup card's frequency select was a
   * write-only sink: it always reopened on the hardcoded "weekly" whatever the
   * tenant had actually saved, and an admin who had chosen Daily was shown
   * Weekly on every visit.
   */
  async getSystemSetting(
    tenantId: string,
    key: string,
    category = 'general',
  ): Promise<{ value: unknown } | null> {
    if (!tenantId) return null;
    const row = await this.prisma.system_settings.findUnique({
      where: {
        tenant_id_category_key: { tenant_id: tenantId, category, key },
      },
      select: { value: true },
    });
    return row ? { value: row.value } : null;
  }

  /** Upsert a single system_settings row for the tenant. */
  upsertSystemSetting(
    tenantId: string,
    key: string,
    value: Record<string, unknown>,
    category = 'general',
    updatedBy?: string,
  ) {
    const json = value as Prisma.InputJsonValue;
    return this.prisma.system_settings.upsert({
      where: {
        tenant_id_category_key: { tenant_id: tenantId, category, key },
      },
      update: { value: json, updated_by: updatedBy, updated_at: new Date() },
      create: {
        tenant_id: tenantId,
        category,
        key,
        value: json,
        updated_by: updatedBy,
      },
    });
  }

  /**
   * Patch the caller's own tenant localization. `settings` is shallow-merged
   * into the existing JSON so partial updates don't clobber other keys.
   */
  async updateLocalization(
    tenantId: string,
    data: {
      timezone?: string;
      currency?: string;
      settings?: Record<string, unknown>;
    },
  ) {
    // Existence check only (select id) — NOT the settings blob, so there is no
    // read-modify-write to lose. The settings patch is then merged ATOMICALLY
    // (jsonb ||, right operand wins per top-level key), so a concurrent sub-key
    // save (taxConfig/calendar/...) is never clobbered. Scalars are direct.
    const requestedCurrency =
      data.currency === undefined
        ? undefined
        : normalizeCurrencyCode(data.currency);
    if (requestedCurrency && !isSupportedCurrencyCode(requestedCurrency)) {
      throw new BadRequestException(
        'currency must be a supported ISO 4217 code',
      );
    }
    return withFeeCatalogLock(this.prisma, tenantId, async (tx) => {
      const tenant = await tx.tenants.findUnique({
        where: { id: tenantId },
        select: { id: true, currency: true },
      });
      if (!tenant) throw new NotFoundException('Tenant not found');
      const currentCurrency = normalizeCurrencyCode(tenant.currency ?? '');
      if (requestedCurrency && requestedCurrency !== currentCurrency) {
        const templates = await tx.fee_structures.count({
          where: { tenant_id: tenantId, deleted_at: null },
        });
        if (templates > 0) {
          throw new BadRequestException(
            'Currency cannot change while fee templates exist; archive and re-enter every template under the new denomination',
          );
        }
      }
      if (data.settings !== undefined) {
        await mergeTenantSettings(tx, tenantId, data.settings);
      }
      const update: Prisma.tenantsUpdateInput = { updated_at: new Date() };
      if (data.timezone !== undefined) update.timezone = data.timezone;
      if (requestedCurrency !== undefined) update.currency = requestedCurrency;
      return tx.tenants.update({ where: { id: tenantId }, data: update });
    });
  }
}
