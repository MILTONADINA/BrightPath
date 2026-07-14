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
  Config,
  decodeConfig,
  mergeDefined,
  emailPatch,
  ssoPatch,
  validateSmtpConfig,
} from './settings-integrations-ext.helper';

const EMAIL_TYPE = 'email';
const SSO_TYPE = 'sso';

type Row = {
  id: string;
  provider: string;
  is_active: boolean | null;
  config_encrypted: string | null;
  created_at: Date | null;
  updated_at: Date | null;
};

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

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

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

  private row(tenantId: string, type: string): Promise<Row | null> {
    return this.prisma.integration_settings.findFirst({
      where: { tenant_id: tenantId, integration_type: type },
      select: {
        id: true,
        provider: true,
        is_active: true,
        config_encrypted: true,
        created_at: true,
        updated_at: true,
      },
    });
  }

  private cfg(row: Row | null): Config {
    return row
      ? decodeConfig((s) => this.encryption.decrypt(s), row.config_encrypted)
      : {};
  }

  private async persist(
    tenantId: string,
    type: string,
    provider: string,
    isEnabled: boolean | undefined,
    existing: Row | null,
    config: Config,
  ): Promise<void> {
    const config_encrypted = this.encryption.encrypt(JSON.stringify(config));
    if (existing) {
      await this.prisma.integration_settings.update({
        where: { id: existing.id },
        data: {
          provider,
          is_active: isEnabled ?? existing.is_active,
          config_encrypted,
          updated_at: new Date(),
        },
      });
    } else {
      await this.prisma.integration_settings.create({
        data: {
          tenant_id: tenantId,
          integration_type: type,
          provider,
          is_active: isEnabled ?? false,
          config_encrypted,
        },
      });
    }
  }

  async findEmailSettings(userId: string) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const row = await this.row(tenantId, EMAIL_TYPE);
    if (!row) return null;
    const { smtp_password, ...config } = this.cfg(row);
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

  async upsertEmailSettings(userId: string, dto: UpsertEmailSettingsDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const existing = await this.row(tenantId, EMAIL_TYPE);
    const config = mergeDefined(this.cfg(existing), emailPatch(dto));
    await this.persist(
      tenantId,
      EMAIL_TYPE,
      dto.provider,
      dto.is_enabled,
      existing,
      config,
    );
    return this.findEmailSettings(userId);
  }

  testEmailConnection(dto: TestEmailConnectionDto) {
    return validateSmtpConfig(dto);
  }

  async findSsoSettings(userId: string) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const row = await this.row(tenantId, SSO_TYPE);
    if (!row) return null;
    const { client_secret, ...config } = this.cfg(row);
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

  async upsertSsoSettings(userId: string, dto: UpsertSsoSettingsDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const existing = await this.row(tenantId, SSO_TYPE);
    const config = mergeDefined(this.cfg(existing), ssoPatch(dto));
    await this.persist(
      tenantId,
      SSO_TYPE,
      dto.provider_type,
      dto.is_enabled,
      existing,
      config,
    );
    return this.findSsoSettings(userId);
  }
}
