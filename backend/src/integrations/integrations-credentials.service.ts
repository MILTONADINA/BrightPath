import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  findOrMigrateMpesaGatewayRow,
  upsertCanonicalMpesaIntegration,
} from '../finance/mpesa-canonical-settings.helper';
import { decryptGatewaySettings } from '../finance/finance-gateway-settings.util';
import {
  decryptLegacyIntegrationCredential,
  normalizeIntegrationCredentials,
} from './integrations-legacy-credentials.helper';

/** A client-supplied credential field must be a real string, not a coerced object. */
function requiredString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

@Injectable()
export class IntegrationsCredentialsService {
  private readonly logger = new Logger(IntegrationsCredentialsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly encryption: EncryptionService,
  ) {}

  async saveCredentials(
    tenantId: string,
    type: string,
    provider: string,
    credentials: Record<string, unknown>,
  ) {
    if (type === 'mpesa' || provider === 'mpesa') {
      return upsertCanonicalMpesaIntegration(
        this.prisma,
        this.encryption,
        tenantId,
        {
          // A client-supplied JSON value may be an object/array; String() would
          // store "[object Object]" as a real consumer key and the integration
          // would fail later with no trace of why. Accept only a string.
          consumer_key: requiredString(
            credentials.consumer_key ?? credentials.consumerKey,
          ),
          consumer_secret: optionalString(
            credentials.consumer_secret ?? credentials.consumerSecret,
          ),
          passkey: optionalString(credentials.passkey),
          shortcode: optionalString(
            credentials.business_shortcode ?? credentials.shortcode,
          ),
          environment:
            optionalString(credentials.environment) ??
            (credentials.isSandbox === false ? 'production' : 'sandbox'),
          is_enabled: booleanValue(
            credentials.is_enabled ?? credentials.isEnabled,
            true,
          ),
        },
      );
    }

    const normalized = normalizeIntegrationCredentials(type, credentials);
    const encrypted = this.encryption.encrypt(JSON.stringify(normalized));
    // The natural key is (tenant_id, integration_type): a tenant has ONE email
    // integration, ONE SMS integration, and `provider` is a mutable ATTRIBUTE of
    // it, not part of its identity. Keying on provider as well meant switching a
    // tenant from one SMS provider to another created a SECOND row instead of
    // updating the first, and getCredentials then returned whichever it found.
    // 20260817025000_w008_single_integration_setting.sql is the authority: it
    // de-duplicates on (tenant_id, integration_type), DROPS
    // integration_settings_tenant_id_integration_type_provider_key and installs
    // integration_settings_tenant_id_integration_type_key.
    //
    // Deliberately find-then-write rather than upsert(): that migration is still
    // UNAPPLIED, and Prisma's upsert emits ON CONFLICT against a constraint this
    // database does not have yet (42P10), which would fail every save until the
    // owner applies it. This shape is correct both before and after. Email used
    // to be special-cased for exactly this reason; every type now takes the same
    // path, so there is no second implementation to drift.
    const existing = await this.prisma.integration_settings.findFirst({
      where: { tenant_id: tenantId, integration_type: type },
      select: { id: true },
    });
    return existing
      ? this.prisma.integration_settings.update({
          where: { id: existing.id },
          data: {
            provider,
            config_encrypted: encrypted,
            is_active: true,
            updated_at: new Date(),
          },
        })
      : this.prisma.integration_settings.create({
          data: {
            tenant_id: tenantId,
            integration_type: type,
            provider,
            config_encrypted: encrypted,
            is_active: true,
          },
        });
  }

  async getCredentials(tenantId: string, type: string, provider: string) {
    if (type === 'mpesa' || provider === 'mpesa') {
      const gateway = await findOrMigrateMpesaGatewayRow(
        this.prisma,
        this.encryption,
        tenantId,
      );
      return gateway
        ? decryptGatewaySettings(gateway.settings, (value) =>
            this.encryption.decrypt(value),
          )
        : null;
    }
    const row = await this.prisma.integration_settings.findUnique({
      where: {
        tenant_id_integration_type: {
          tenant_id: tenantId,
          integration_type: type,
        },
      },
    });
    if (!row?.config_encrypted) return null;
    try {
      let plaintext: string;
      let legacy = false;
      try {
        plaintext = this.encryption.decrypt(row.config_encrypted);
      } catch {
        const key = this.config.get<string>('ENCRYPTION_KEY');
        if (!key) throw new Error('ENCRYPTION_KEY is unavailable');
        plaintext = decryptLegacyIntegrationCredential(
          row.config_encrypted,
          key,
        );
        legacy = true;
      }
      const normalized = normalizeIntegrationCredentials(
        type,
        JSON.parse(plaintext) as Record<string, unknown>,
      );
      if (legacy) {
        await this.prisma.integration_settings.update({
          where: { id: row.id },
          data: {
            config_encrypted: this.encryption.encrypt(
              JSON.stringify(normalized),
            ),
            updated_at: new Date(),
          },
        });
      }
      return normalized;
    } catch (error) {
      this.logger.error('Decryption failed', error);
      return null;
    }
  }
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function booleanValue(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}
