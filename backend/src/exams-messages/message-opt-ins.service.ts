import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type OptInChannel = 'sms' | 'whatsapp' | 'push';
const SUPPORTED_OPT_IN_CHANNELS: readonly OptInChannel[] = [
  'sms',
  'whatsapp',
  'push',
];

/**
 * Per-user messaging-channel consent (message_opt_ins). Tenant is resolved from
 * the caller's profile; the row is keyed by (tenant_id, user_id, channel).
 */
@Injectable()
export class MessageOptInsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  private present(row: {
    id: string;
    user_id: string;
    channel: string;
    is_opted_in: boolean | null;
    opted_in_at: Date | null;
    opted_out_at: Date | null;
  }) {
    return {
      id: row.id,
      user_id: row.user_id,
      channel_type: row.channel,
      // Delivery is opt-out: only an explicit false suppresses fan-out. Null is
      // therefore the same effective state as an absent row (enabled).
      opted_in: row.is_opted_in !== false,
      consented_at: row.opted_in_at?.toISOString() ?? null,
      revoked_at: row.opted_out_at?.toISOString() ?? null,
    };
  }

  async list(callerId: string, targetUserId: string) {
    const tenantId = await this.resolveTenant(callerId);
    const rows = await this.prisma.message_opt_ins.findMany({
      // INV-TRUTH-004: unsupported channel rows must not consume the cap before
      // the three switches are mapped; push the final channel set into SQL.
      where: {
        tenant_id: tenantId,
        user_id: targetUserId,
        channel: { in: [...SUPPORTED_OPT_IN_CHANNELS] },
      },
      orderBy: { created_at: 'asc' },
      // prisma-scan-allow-unbounded: @@unique(tenant_id,user_id,channel) plus
      // the fixed three-channel predicate bounds this complete read to 3 rows.
      take: SUPPORTED_OPT_IN_CHANNELS.length,
    });
    const persisted = new Map(rows.map((row) => [row.channel, row]));
    return SUPPORTED_OPT_IN_CHANNELS.map((channel) => {
      const row = persisted.get(channel);
      if (row) return this.present(row);
      return {
        id: `effective-default:${targetUserId}:${channel}`,
        user_id: targetUserId,
        channel_type: channel,
        opted_in: true,
        consented_at: null,
        revoked_at: null,
      };
    });
  }

  async upsert(
    callerId: string,
    targetUserId: string,
    channel: OptInChannel,
    optedIn: boolean,
  ) {
    const tenantId = await this.resolveTenant(callerId);
    const now = new Date();
    const row = await this.prisma.message_opt_ins.upsert({
      where: {
        tenant_id_user_id_channel: {
          tenant_id: tenantId,
          user_id: targetUserId,
          channel,
        },
      },
      create: {
        tenant_id: tenantId,
        user_id: targetUserId,
        channel,
        is_opted_in: optedIn,
        opted_in_at: optedIn ? now : null,
        opted_out_at: optedIn ? null : now,
      },
      update: {
        is_opted_in: optedIn,
        opted_in_at: optedIn ? now : undefined,
        opted_out_at: optedIn ? null : now,
        updated_at: now,
      },
    });
    return this.present(row);
  }
}
