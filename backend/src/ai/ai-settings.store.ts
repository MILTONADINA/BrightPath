import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface AISettings {
  id: string;
  tenant_id: string;
  templates_enabled: boolean;
  message_suggestions_enabled: boolean;
  homework_generation_enabled: boolean;
  translation_enabled: boolean;
  daily_limit: number;
  created_at: Date | null;
  updated_at: Date | null;
}

/**
 * Persistence for per-tenant AI feature settings (stored under the
 * `ai_settings` category of `tenant_settings`). Extracted verbatim from
 * AiService to honour the god-files limit; behaviour and error codes
 * (404 on update of missing settings) are unchanged.
 */
export class AiSettingsStore {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(tenantId: string): Promise<AISettings | null> {
    const record = await this.prisma.tenant_settings.findFirst({
      where: { tenant_id: tenantId, setting_category: 'ai_settings' },
    });

    if (!record) return null;

    const data = record.settings as Record<string, unknown>;
    return {
      id: record.id,
      tenant_id: tenantId,
      templates_enabled: Boolean(data?.templates_enabled ?? true),
      message_suggestions_enabled: Boolean(
        data?.message_suggestions_enabled ?? true,
      ),
      homework_generation_enabled: Boolean(
        data?.homework_generation_enabled ?? true,
      ),
      translation_enabled: Boolean(data?.translation_enabled ?? true),
      daily_limit: Number(data?.daily_limit ?? 100),
      created_at: record.created_at,
      updated_at: record.updated_at,
    };
  }

  async ensureSettings(tenantId: string): Promise<AISettings> {
    const existing = await this.getSettings(tenantId);
    if (existing) return existing;

    const defaultSettings = {
      templates_enabled: true,
      message_suggestions_enabled: true,
      homework_generation_enabled: true,
      translation_enabled: true,
      daily_limit: 100,
    };

    const created = await this.prisma.tenant_settings.create({
      data: {
        tenant_id: tenantId,
        setting_category: 'ai_settings',
        settings: defaultSettings,
      },
    });

    return {
      id: created.id,
      tenant_id: tenantId,
      ...defaultSettings,
      created_at: created.created_at,
      updated_at: created.updated_at,
    };
  }

  async updateSettings(
    tenantId: string,
    updates: Partial<AISettings>,
  ): Promise<void> {
    const existing = await this.prisma.tenant_settings.findFirst({
      where: { tenant_id: tenantId, setting_category: 'ai_settings' },
    });

    if (!existing) {
      throw new NotFoundException('AI settings not found');
    }

    const currentValue = existing.settings as Record<string, unknown>;

    await this.prisma.tenant_settings.update({
      where: { id: existing.id },
      data: {
        settings: { ...currentValue, ...updates },
        updated_at: new Date(),
      },
    });
  }
}
