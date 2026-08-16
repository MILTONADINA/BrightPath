import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  UpsertEmailSettingsDto,
  TestEmailConnectionDto,
} from './dto/email-settings.dto';
import { UpsertSsoSettingsDto } from './dto/sso-settings.dto';
import {
  buildRoleDescriptions,
  RoleDescription,
} from './settings-role-descriptions.helper';
import {
  decodeConfig,
  emailPatch,
  ssoPatch,
  validateSmtpConfig,
} from './settings-integrations-ext.helper';
import {
  findIntegrationSettings,
  IntegrationSettingsRow,
  saveIntegrationSettings,
} from './settings-integration-store.helper';

const EMAIL_TYPE = 'email';
const SSO_TYPE = 'sso';

/**
 * Extended settings: single country preset (public), role-description
 * reference, and the Email/SSO integrations. Email/SSO persist on the generic
 * `integration_settings` table (one row per tenant per type); config is an
 * encrypted JSON blob and the secrets (smtp_password / client_secret) are
 * write-only — never echoed on read, preserved when re-saved blank (R11-10).
 */
@Injectable()
export class SettingsIntegrationsExtService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  /** Detailed preset for a single country (public onboarding lookup). */
  async findCountryById(id: string) {
    const row = await this.prisma.country_presets.findUnique({ where: { id } });
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      currency: row.currency,
      grading_system: row.grading_system ?? {},
      academic_structure: {
        education_system: row.education_system ?? null,
        academic_year_start: row.academic_year_start ?? null,
        academic_year_end: row.academic_year_end ?? null,
        timezone: row.timezone,
      },
    };
  }

  roleDescriptions(): RoleDescription[] {
    return buildRoleDescriptions();
  }

  private config(row: IntegrationSettingsRow) {
    return decodeConfig(
      (ciphertext) => this.encryption.decrypt(ciphertext),
      row.config_encrypted,
    );
  }

  private emailResult(tenantId: string, row: IntegrationSettingsRow) {
    const { smtp_password, ...config } = this.config(row);
    return {
      id: row.id,
      tenant_id: tenantId,
      provider: row.provider,
      ...config,
      is_enabled: row.is_active ?? false,
      is_configured: !!smtp_password,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  async findEmailSettings(tenantId: string) {
    if (!tenantId) return null;
    const row = await findIntegrationSettings(
      this.prisma,
      tenantId,
      EMAIL_TYPE,
    );
    if (!row) return null;
    return this.emailResult(tenantId, row);
  }

  async upsertEmailSettings(tenantId: string, dto: UpsertEmailSettingsDto) {
    if (!tenantId) return null;
    const row = await saveIntegrationSettings(
      this.prisma,
      this.encryption,
      tenantId,
      EMAIL_TYPE,
      dto.provider,
      dto.is_enabled,
      emailPatch(dto),
    );
    return this.emailResult(tenantId, row);
  }

  testEmailConnection(dto: TestEmailConnectionDto) {
    return validateSmtpConfig(dto);
  }

  private ssoResult(tenantId: string, row: IntegrationSettingsRow) {
    const { client_secret, ...config } = this.config(row);
    return {
      id: row.id,
      tenant_id: tenantId,
      provider_type: row.provider,
      ...config,
      is_enabled: row.is_active ?? false,
      is_configured: !!client_secret,
      updated_at: row.updated_at,
    };
  }

  async findSsoSettings(tenantId: string) {
    if (!tenantId) return null;
    const row = await findIntegrationSettings(this.prisma, tenantId, SSO_TYPE);
    if (!row) return null;
    return this.ssoResult(tenantId, row);
  }

  async upsertSsoSettings(tenantId: string, dto: UpsertSsoSettingsDto) {
    if (!tenantId) return null;
    const row = await saveIntegrationSettings(
      this.prisma,
      this.encryption,
      tenantId,
      SSO_TYPE,
      dto.provider_type,
      dto.is_enabled,
      ssoPatch(dto),
    );
    return this.ssoResult(tenantId, row);
  }
}
