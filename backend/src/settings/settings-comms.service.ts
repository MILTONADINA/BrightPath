import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SettingsCommsService {
  constructor(private readonly prisma: PrismaService) {}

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

  async findAllCountries() {
    return this.prisma.country_presets.findMany({
      orderBy: { name: 'asc' },
      take: 100,
    });
  }
}
