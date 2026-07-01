import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  OrganizationMetricsService,
  SchoolBasic,
} from './organization-metrics.service';

const ALLOWED_COLUMNS = [
  'name',
  'type',
  'code',
  'address',
  'city',
  'postal_code',
  'phone',
  'email',
  'website',
  'principal_name',
  'established_year',
  'is_active',
] as const;

/**
 * Writes for a single "school" (an `organizations` row). Split out of
 * OrganizationMetricsService to keep that file under the 200-line god-file
 * limit. Tenant scope is always enforced before the write — a school owned by
 * another tenant is treated as not found (null). Branding (logo_url, motto)
 * lives in the org `settings` JSON, not as columns.
 */
@Injectable()
export class OrganizationSchoolWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: OrganizationMetricsService,
  ) {}

  async updateSchoolBasic(
    tenantId: string,
    schoolId: string,
    patch: Record<string, unknown>,
  ): Promise<SchoolBasic | null> {
    const org = await this.prisma.organizations.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { id: true, settings: true },
    });
    if (!org) {
      return null;
    }

    const { logo_url, motto, preferences, ...columns } = patch;
    const data: Record<string, unknown> = {};
    for (const key of ALLOWED_COLUMNS) {
      if (columns[key] !== undefined) data[key] = columns[key];
    }

    if (
      logo_url !== undefined ||
      motto !== undefined ||
      preferences !== undefined
    ) {
      const settings = (org.settings as Record<string, unknown> | null) ?? {};
      if (logo_url !== undefined) settings.logo_url = logo_url;
      if (motto !== undefined) settings.motto = motto;
      if (preferences !== undefined) {
        // Merge so a partial preferences patch never wipes untouched keys.
        const existing =
          (settings.preferences as Record<string, unknown> | null) ?? {};
        settings.preferences = {
          ...existing,
          ...(preferences as Record<string, unknown>),
        };
      }
      data.settings = settings;
    }

    if (Object.keys(data).length > 0) {
      data.updated_at = new Date();
      await this.prisma.organizations.update({
        where: { id: schoolId },
        data,
      });
    }

    return this.metrics.getSchoolBasic(tenantId, schoolId);
  }

  /**
   * Suspend or reactivate a school in the caller's tenant. `active` maps to the
   * `is_active` column; suspension audit metadata is merged into `settings`.
   * A school owned by another tenant is treated as not found (null).
   */
  async setSchoolActive(
    tenantId: string,
    schoolId: string,
    active: boolean | undefined,
    metadata: Record<string, unknown> | undefined,
  ): Promise<SchoolBasic | null> {
    const org = await this.prisma.organizations.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { id: true, settings: true },
    });
    if (!org) {
      return null;
    }

    const data: Record<string, unknown> = { updated_at: new Date() };
    if (active !== undefined) data.is_active = active;
    if (metadata !== undefined) {
      const settings = (org.settings as Record<string, unknown> | null) ?? {};
      data.settings = { ...settings, suspension: metadata };
    }

    await this.prisma.organizations.update({
      where: { id: schoolId },
      data,
    });

    return this.metrics.getSchoolBasic(tenantId, schoolId);
  }
}
