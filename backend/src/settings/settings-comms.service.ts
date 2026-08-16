import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  SMS_SETTINGS_SELECT,
  WHATSAPP_SETTINGS_SELECT,
  safeApiKeyView,
} from './settings-comms-secrets.util';
import {
  readCanonicalMpesaIntegration,
  upsertCanonicalMpesaIntegration,
} from '../finance/mpesa-canonical-settings.helper';

/**
 * SMS / M-Pesa / WhatsApp integration settings.
 *
 * SECRETS ARE WRITE-ONLY (R11-10): provider credentials (M-Pesa consumer_secret
 * + passkey, SMS/WhatsApp api_key) are encrypted at rest via EncryptionService
 * (AES-256-GCM, ENCRYPTION_KEY) on write and are NEVER returned to the client on
 * read. The find* methods return a SAFE view (non-secret identifiers + an
 * is_configured flag), so GET /settings/integrations/* never echoes secrets.
 */
@Injectable()
export class SettingsCommsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  async findSmsSettings(tenantId: string) {
    return safeApiKeyView(
      await this.prisma.sms_settings.findFirst({
        where: { tenant_id: tenantId },
        select: SMS_SETTINGS_SELECT,
      }),
    );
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
    const existing = await this.prisma.sms_settings.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
    });
    // Encrypt before persist; omit when blank so an existing secret is preserved.
    const apiKey = this.encryption.encryptIfPresent(data.api_key);

    if (existing) {
      await this.prisma.sms_settings.update({
        where: { id: existing.id },
        data: {
          provider: data.provider,
          ...(apiKey && { api_key_encrypted: apiKey }),
          ...(data.sender_id !== undefined && { sender_id: data.sender_id }),
          ...(data.is_active !== undefined && { is_active: data.is_active }),
          ...(data.daily_limit !== undefined && {
            daily_limit: data.daily_limit,
          }),
          updated_at: new Date(),
        },
      });
    } else {
      await this.prisma.sms_settings.create({
        data: {
          tenant_id: tenantId,
          provider: data.provider,
          api_key_encrypted: apiKey,
          sender_id: data.sender_id || null,
          is_active: data.is_active ?? false,
          daily_limit: data.daily_limit || 1000,
        },
      });
    }
    return this.findSmsSettings(tenantId);
  }

  async findMpesaSettings(tenantId: string) {
    return readCanonicalMpesaIntegration(
      this.prisma,
      this.encryption,
      tenantId,
    );
  }

  async upsertMpesaSettings(
    tenantId: string,
    data: {
      consumer_key: string;
      consumer_secret?: string;
      passkey?: string;
      environment?: string;
      shortcode?: string;
      is_enabled?: boolean;
    },
  ) {
    return upsertCanonicalMpesaIntegration(
      this.prisma,
      this.encryption,
      tenantId,
      data,
    );
  }

  async findWhatsappSettings(tenantId: string) {
    return safeApiKeyView(
      await this.prisma.whatsapp_settings.findFirst({
        where: { tenant_id: tenantId },
        select: WHATSAPP_SETTINGS_SELECT,
      }),
    );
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
    const existing = await this.prisma.whatsapp_settings.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
    });
    const apiKey = this.encryption.encryptIfPresent(data.api_key);

    if (existing) {
      await this.prisma.whatsapp_settings.update({
        where: { id: existing.id },
        data: {
          ...(data.provider !== undefined && { provider: data.provider }),
          ...(apiKey && { api_key_encrypted: apiKey }),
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
    } else {
      await this.prisma.whatsapp_settings.create({
        data: {
          tenant_id: tenantId,
          provider: data.provider || 'meta',
          api_key_encrypted: apiKey,
          phone_number_id: data.phone_number_id || null,
          business_account_id: data.business_account_id || null,
          is_active: data.is_active ?? false,
        },
      });
    }
    return this.findWhatsappSettings(tenantId);
  }

  async findAllCountries() {
    return this.prisma.country_presets.findMany({
      orderBy: { name: 'asc' },
      take: 100,
    });
  }
}
