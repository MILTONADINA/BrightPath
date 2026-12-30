import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { mergeJsonbColumn } from '../common/jsonb-merge.util';
import { UpdateCommunicationSettingsDto } from './dto/comm-settings.dto';

const GLOBAL = '__global__';
const SETTINGS_CHANNELS = ['sms', 'email', 'whatsapp', 'push', GLOBAL];
type Row = Prisma.communication_settingsGetPayload<Record<string, never>>;

// Communications-policy toggles persisted in the global meta row. Each
// defaults to `true` (matching the permissive baseline shown in the UI) when
// the tenant has never saved a value.
const POLICY_KEYS = [
  'parents_can_message_teachers',
  'parents_can_message_principal',
  'teachers_can_message_parents',
  'require_mass_message_approval',
  'allow_cross_department',
  'principal_can_broadcast',
  'hod_can_broadcast_department',
] as const;
type PolicyKey = (typeof POLICY_KEYS)[number];

/**
 * Communication settings stored as one row per channel (is_enabled) plus a
 * reserved `__global__` row whose `settings` jsonb holds tenant-wide flags
 * (require_approval, default_channel). The service aggregates these rows into
 * the single object both portal clients consume and maps either input
 * vocabulary (enable_sms / sms_enabled) onto the right channel row. Tenant is
 * always the caller's, never the body.
 */
@Injectable()
export class CommunicationSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The tenant's institution level (pre_primary/primary/secondary/tertiary/k12),
   * used by the communication UI to scope templates/options. Derived from the
   * tenant's primary school's `level`, falling back to its `type`, then 'k12'.
   */
  async getInstitutionLevel(tenantId: string): Promise<{
    institution_level: string;
  }> {
    const school = await this.prisma.schools.findFirst({
      where: { tenant_id: tenantId },
      select: { level: true, type: true },
      orderBy: { created_at: 'asc' },
    });
    return {
      institution_level: school?.level ?? school?.type ?? 'k12',
    };
  }

  async getSettings(tenantId: string) {
    const rows = await this.prisma.communication_settings.findMany({
      // INV-TRUTH-004: aggregate only the five channels this response exposes,
      // but read every matching row; a tenant-wide cap let unrelated provider
      // rows hide __global__ and made saved policy flags look like defaults.
      where: { tenant_id: tenantId, channel: { in: SETTINGS_CHANNELS } },
      // prisma-scan-allow-unbounded: fixed five-channel response vocabulary;
      // completeness is required because the schema has no channel uniqueness.
    });
    return CommunicationSettingsService.aggregate(tenantId, rows);
  }

  async saveSettings(tenantId: string, dto: UpdateCommunicationSettingsDto) {
    const channels: Array<[string, boolean | undefined]> = [
      ['sms', dto.enable_sms ?? dto.sms_enabled],
      ['email', dto.enable_email ?? dto.email_enabled],
      ['whatsapp', dto.enable_whatsapp ?? dto.whatsapp_enabled],
      ['push', dto.push_enabled],
    ];
    for (const [channel, enabled] of channels) {
      if (enabled !== undefined)
        await this.upsertChannel(tenantId, channel, enabled);
    }
    const globalPatch: Record<string, unknown> = {
      ...(dto.require_approval !== undefined
        ? { require_approval: dto.require_approval }
        : {}),
      ...(dto.default_channel !== undefined
        ? { default_channel: dto.default_channel }
        : {}),
    };
    for (const key of POLICY_KEYS) {
      const value = dto[key];
      if (value !== undefined) globalPatch[key] = value;
    }
    if (Object.keys(globalPatch).length > 0) {
      await this.upsertGlobal(tenantId, globalPatch);
    }
    return this.getSettings(tenantId);
  }

  private async upsertChannel(
    tenantId: string,
    channel: string,
    isEnabled: boolean,
  ) {
    const existing = await this.prisma.communication_settings.findFirst({
      where: { tenant_id: tenantId, channel },
      select: { id: true },
    });
    if (existing) {
      await this.prisma.communication_settings.update({
        where: { id: existing.id, tenant_id: tenantId },
        data: { is_enabled: isEnabled, updated_at: new Date() },
      });
    } else {
      await this.prisma.communication_settings.create({
        data: { tenant_id: tenantId, channel, is_enabled: isEnabled },
      });
    }
  }

  private async upsertGlobal(tenantId: string, patch: Record<string, unknown>) {
    const existing = await this.prisma.communication_settings.findFirst({
      where: { tenant_id: tenantId, channel: GLOBAL },
      select: { id: true },
    });
    if (existing) {
      // Merge ONLY the changed policy keys atomically so a concurrent save of a
      // different flag (e.g. require_approval vs default_channel) is preserved.
      await mergeJsonbColumn(this.prisma, {
        table: 'communication_settings',
        column: 'settings',
        id: existing.id,
        tenantId,
        patch,
      });
    } else {
      await this.prisma.communication_settings.create({
        data: {
          tenant_id: tenantId,
          channel: GLOBAL,
          settings: patch as Prisma.InputJsonValue,
        },
      });
    }
  }

  private static aggregate(tenantId: string, rows: Row[]) {
    const byChannel = new Map(rows.map((r) => [r.channel, r]));
    const on = (c: string) => byChannel.get(c)?.is_enabled ?? false;
    const global =
      (byChannel.get(GLOBAL)?.settings as Record<string, unknown>) ?? {};
    const stamp = rows.find((r) => r.channel !== GLOBAL) ?? rows[0];
    const policy = (key: PolicyKey) =>
      typeof global[key] === 'boolean' ? global[key] : true;
    return {
      id: stamp?.id ?? null,
      tenant_id: tenantId,
      enable_sms: on('sms'),
      sms_enabled: on('sms'),
      enable_email: on('email'),
      email_enabled: on('email'),
      enable_whatsapp: on('whatsapp'),
      whatsapp_enabled: on('whatsapp'),
      push_enabled: on('push'),
      require_approval: Boolean(global.require_approval ?? false),
      default_channel: (global.default_channel as string) ?? 'email',
      parents_can_message_teachers: policy('parents_can_message_teachers'),
      parents_can_message_principal: policy('parents_can_message_principal'),
      teachers_can_message_parents: policy('teachers_can_message_parents'),
      require_mass_message_approval: policy('require_mass_message_approval'),
      allow_cross_department: policy('allow_cross_department'),
      principal_can_broadcast: policy('principal_can_broadcast'),
      hod_can_broadcast_department: policy('hod_can_broadcast_department'),
      created_at: stamp?.created_at?.toISOString() ?? null,
      updated_at: stamp?.updated_at?.toISOString() ?? null,
    };
  }
}
