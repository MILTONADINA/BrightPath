import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { findIntegrationSetting } from './integration-settings-key.helper';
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
import { ProviderDecisionsService } from './provider-decisions.service';
import {
  custodyOnSave,
  decisionProviderFor,
} from './integrations-provider-gate.helper';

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
    @Optional() private readonly decisions?: ProviderDecisionsService,
  ) {}

  /** F73 FR-018/020/021: invalidate + re-evaluate first (integrations-provider-gate.helper). */
  async saveCredentials(
    tenantId: string,
    type: string,
    provider: string,
    credentials: Record<string, unknown>,
  ) {
    const custody = decisionProviderFor(type, provider)
      ? await custodyOnSave(
          { prisma: this.prisma, decisions: this.decisions },
          tenantId,
          type,
          provider,
          await this.getCredentials(tenantId, type, provider),
          credentials,
        )
      : null;
    const saved = await this.persist(
      tenantId,
      type,
      provider,
      credentials,
      custody ? custody.enable_admitted : true,
    );
    return custody ? { ...saved, provider_custody: custody.report } : saved;
  }

  private async persist(
    tenantId: string,
    type: string,
    provider: string,
    credentials: Record<string, unknown>,
    enableAdmitted: boolean,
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
          currency: optionalString(credentials.currency),
          environment:
            optionalString(credentials.environment) ??
            (credentials.isSandbox === false ? 'production' : 'sandbox'),
          is_enabled:
            enableAdmitted &&
            booleanValue(credentials.is_enabled ?? credentials.isEnabled, true),
        },
      );
    }

    const normalized = normalizeIntegrationCredentials(type, credentials);
    const encrypted = this.encryption.encrypt(JSON.stringify(normalized));
    // Natural key + why find-then-write (not upsert): see
    // integration-settings-key.helper.ts (ONE integration per type; the live
    // unique index is still three columns, so the lookup satisfies both).
    const existing = await findIntegrationSetting<{ id: string }>(
      this.prisma,
      tenantId,
      type,
      provider,
      true,
    );
    return existing
      ? this.prisma.integration_settings.update({
          where: { id: existing.id, tenant_id: tenantId },
          data: {
            provider,
            config_encrypted: encrypted,
            is_active: enableAdmitted,
            updated_at: new Date(),
          },
        })
      : this.prisma.integration_settings.create({
          data: {
            tenant_id: tenantId,
            integration_type: type,
            provider,
            config_encrypted: encrypted,
            is_active: enableAdmitted,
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
    // Same two-key resolution as the write path above.
    const row = await findIntegrationSetting<{
      id: string;
      config_encrypted: string | null;
    }>(this.prisma, tenantId, type, provider);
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
          where: { id: row.id, tenant_id: tenantId },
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
