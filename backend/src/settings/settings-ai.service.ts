import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SettingsAiService {
  constructor(private readonly prisma: PrismaService) {}

  async findAISettings(tenantId: string, featureKey?: string) {
    const where: { tenant_id: string; feature_key?: string } = {
      tenant_id: tenantId,
    };
    if (featureKey) where.feature_key = featureKey;
    return this.prisma.ai_settings.findMany({ where, take: 100 });
  }

  async upsertAISettings(
    tenantId: string,
    featureKey: string,
    data: {
      is_enabled?: boolean;
      provider?: string;
      model?: string;
      settings?: object;
      usage_limits?: object;
    },
  ) {
    return this.prisma.ai_settings.upsert({
      where: {
        tenant_id_feature_key: { tenant_id: tenantId, feature_key: featureKey },
      },
      create: {
        tenant_id: tenantId,
        feature_key: featureKey,
        is_enabled: data.is_enabled ?? false,
        provider: data.provider,
        model: data.model,
        settings: data.settings ?? {},
        usage_limits: data.usage_limits ?? {},
      },
      update: {
        is_enabled: data.is_enabled,
        provider: data.provider,
        model: data.model,
        settings: data.settings,
        usage_limits: data.usage_limits,
        updated_at: new Date(),
      },
    });
  }

  /**
   * Detailed per-tenant AI feature flags live in a single ai_settings row keyed
   * by feature_key='detailed'; the flat flags/languages are stored in the JSON
   * `settings` column. We flatten them back onto the row for the portal.
   */
  private static readonly DETAILED_KEY = 'detailed';

  async findAISettingsDetailed(tenantId: string) {
    const row = await this.prisma.ai_settings.findUnique({
      where: {
        tenant_id_feature_key: {
          tenant_id: tenantId,
          feature_key: SettingsAiService.DETAILED_KEY,
        },
      },
    });
    if (!row) return null;
    const settings = (row.settings as Record<string, unknown>) ?? {};
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      ...settings,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  async updateAISettingsDetailed(
    tenantId: string,
    updates: Record<string, unknown>,
  ) {
    const existing = await this.prisma.ai_settings.findUnique({
      where: {
        tenant_id_feature_key: {
          tenant_id: tenantId,
          feature_key: SettingsAiService.DETAILED_KEY,
        },
      },
    });
    const prev = (existing?.settings as Record<string, unknown>) ?? {};
    const merged = { ...prev, ...updates } as Prisma.InputJsonValue;
    const row = await this.prisma.ai_settings.upsert({
      where: {
        tenant_id_feature_key: {
          tenant_id: tenantId,
          feature_key: SettingsAiService.DETAILED_KEY,
        },
      },
      create: {
        tenant_id: tenantId,
        feature_key: SettingsAiService.DETAILED_KEY,
        is_enabled: true,
        settings: merged,
      },
      update: { settings: merged, updated_at: new Date() },
    });
    const settings = (row.settings as Record<string, unknown>) ?? {};
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      ...settings,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  async findAdmissionNumberSettings(tenantId: string) {
    return this.prisma.admission_number_settings.findUnique({
      where: { tenant_id: tenantId },
    });
  }

  async upsertAdmissionNumberSettings(
    tenantId: string,
    data: {
      prefix?: string;
      suffix?: string;
      start_number?: number;
      current_number?: number;
      padding?: number;
      format?: string;
    },
  ) {
    return this.prisma.admission_number_settings.upsert({
      where: { tenant_id: tenantId },
      create: {
        tenant_id: tenantId,
        prefix: data.prefix ?? '',
        suffix: data.suffix ?? '',
        start_number: data.start_number ?? 1,
        current_number: data.current_number ?? 1,
        padding: data.padding ?? 4,
        format: data.format ?? 'PREFIX-NUMBER',
      },
      update: { ...data, updated_at: new Date() },
    });
  }

  async getNextAdmissionNumber(tenantId: string): Promise<string> {
    const settings = await this.findAdmissionNumberSettings(tenantId);
    if (!settings) return '0001';
    // Atomic claim: increment + RETURNING the pre-increment value in ONE
    // statement so two concurrent admissions can't get the same number.
    const rows = await this.prisma.$queryRaw<Array<{ current_number: number }>>(
      Prisma.sql`
        UPDATE public.admission_number_settings
        SET current_number = COALESCE(current_number, 1) + 1, updated_at = now()
        WHERE tenant_id = ${tenantId}::uuid
        RETURNING current_number - 1 AS current_number`,
    );
    const number = Number(
      rows[0]?.current_number ?? settings.current_number ?? 1,
    );
    const paddedNumber = String(number).padStart(settings.padding ?? 4, '0');
    return `${settings.prefix ?? ''}${paddedNumber}${settings.suffix ?? ''}`;
  }

  async findAcademicYears(tenantId: string) {
    return this.prisma.academic_years.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'desc' },
      take: 100,
    });
  }

  async findSecurityAuditLogs(tenantId: string, limit = 100) {
    return this.prisma.security_audit_log.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: Math.min(100, Math.max(1, Math.trunc(limit) || 100)),
    });
  }

  async findAuditLogs(tenantId: string, limit = 100) {
    return this.prisma.audit_logs.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: Math.min(100, Math.max(1, Math.trunc(limit) || 100)),
    });
  }

  async findAllTenants() {
    return this.prisma.tenants.findMany({
      select: { id: true, name: true, slug: true, type: true, status: true },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }
}
