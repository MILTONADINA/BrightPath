import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  // ========== AI SETTINGS ==========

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

  // ========== ADMISSION NUMBER SETTINGS ==========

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
      update: {
        ...data,
        updated_at: new Date(),
      },
    });
  }

  async getNextAdmissionNumber(tenantId: string): Promise<string> {
    const settings = await this.findAdmissionNumberSettings(tenantId);

    if (!settings) {
      return '0001';
    }

    const number = settings.current_number ?? 1;
    const padLength = settings.padding ?? 4;
    const paddedNumber = String(number).padStart(padLength, '0');

    await this.prisma.admission_number_settings.update({
      where: { tenant_id: tenantId },
      data: { current_number: number + 1 },
    });

    const prefix = settings.prefix ?? '';
    const suffix = settings.suffix ?? '';

    return `${prefix}${paddedNumber}${suffix}`;
  }

  // ========== TENANTS ==========

  async findAllTenants() {
    return this.prisma.tenants.findMany({
      select: { id: true, name: true, slug: true, type: true, status: true },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  // ========== SECURITY EVENTS & AUDIT LOGS ==========

  async findSecurityAuditLogs(tenantId: string, limit = 100) {
    return this.prisma.security_audit_log.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  async findAuditLogs(tenantId: string, limit = 100) {
    return this.prisma.audit_logs.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  // ========== ACADEMIC YEARS ==========

  async findAcademicYears(tenantId: string) {
    return this.prisma.academic_years.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'desc' },
      take: 100,
    });
  }

  // ========== SMS SETTINGS ==========

  async findSmsSettings(tenantId: string) {
    return this.prisma.sms_settings.findFirst({
      where: { tenant_id: tenantId },
    });
  }

  async upsertSmsSettings(
    tenantId: string,
    data: {
      provider: string;
      api_key?: string;
      sender_id?: string;
      is_active?: boolean;
      daily_limit?: number;
    },
  ) {
    const existing = await this.findSmsSettings(tenantId);

    if (existing) {
      return this.prisma.sms_settings.update({
        where: { id: existing.id },
        data: {
          provider: data.provider,
          ...(data.api_key && { api_key_encrypted: data.api_key }),
          ...(data.sender_id !== undefined && { sender_id: data.sender_id }),
          ...(data.is_active !== undefined && { is_active: data.is_active }),
          ...(data.daily_limit !== undefined && {
            daily_limit: data.daily_limit,
          }),
          updated_at: new Date(),
        },
      });
    }

    return this.prisma.sms_settings.create({
      data: {
        tenant_id: tenantId,
        provider: data.provider,
        api_key_encrypted: data.api_key || null,
        sender_id: data.sender_id || null,
        is_active: data.is_active ?? false,
        daily_limit: data.daily_limit || 1000,
      },
    });
  }

  // ========== MPESA SETTINGS ==========

  async findMpesaSettings(tenantId: string) {
    return this.prisma.mpesa_settings.findFirst({
      where: { tenant_id: tenantId },
    });
  }

  async upsertMpesaSettings(
    tenantId: string,
    data: {
      consumer_key: string;
      consumer_secret: string;
      passkey?: string;
      environment?: string;
      shortcode?: string;
    },
  ) {
    const existing = await this.findMpesaSettings(tenantId);

    if (existing) {
      return this.prisma.mpesa_settings.update({
        where: { id: existing.id },
        data: {
          consumer_key: data.consumer_key,
          consumer_secret: data.consumer_secret,
          ...(data.passkey !== undefined && { passkey: data.passkey }),
          ...(data.environment !== undefined && {
            environment: data.environment,
          }),
          ...(data.shortcode !== undefined && { shortcode: data.shortcode }),
          updated_at: new Date(),
        },
      });
    }

    return this.prisma.mpesa_settings.create({
      data: {
        tenant_id: tenantId,
        consumer_key: data.consumer_key,
        consumer_secret: data.consumer_secret,
        passkey: data.passkey || null,
        environment: data.environment || 'sandbox',
        shortcode: data.shortcode || null,
      },
    });
  }

  // ========== WHATSAPP SETTINGS ==========

  async findWhatsappSettings(tenantId: string) {
    return this.prisma.whatsapp_settings.findFirst({
      where: { tenant_id: tenantId },
    });
  }

  async upsertWhatsappSettings(
    tenantId: string,
    data: {
      provider?: string;
      api_key?: string;
      phone_number_id?: string;
      business_account_id?: string;
      is_active?: boolean;
    },
  ) {
    const existing = await this.findWhatsappSettings(tenantId);

    if (existing) {
      return this.prisma.whatsapp_settings.update({
        where: { id: existing.id },
        data: {
          ...(data.provider !== undefined && { provider: data.provider }),
          ...(data.api_key && { api_key_encrypted: data.api_key }),
          ...(data.phone_number_id !== undefined && {
            phone_number_id: data.phone_number_id,
          }),
          ...(data.business_account_id !== undefined && {
            business_account_id: data.business_account_id,
          }),
          ...(data.is_active !== undefined && { is_active: data.is_active }),
          updated_at: new Date(),
        },
      });
    }

    return this.prisma.whatsapp_settings.create({
      data: {
        tenant_id: tenantId,
        provider: data.provider || 'meta',
        api_key_encrypted: data.api_key || null,
        phone_number_id: data.phone_number_id || null,
        business_account_id: data.business_account_id || null,
        is_active: data.is_active ?? false,
      },
    });
  }

  // ========== COUNTRY PRESETS ==========

  async findAllCountries() {
    return this.prisma.country_presets.findMany({
      orderBy: { name: 'asc' },
      take: 100,
    });
  }
}
