import { PrismaService } from '../prisma/prisma.service';
import { PrefsRow } from './notification-prefs.util';
import type { Notification } from './notification-push.service';

export type ExplicitOptOuts = ReadonlySet<string>;
export const OPT_OUTS_UNSET = Symbol('opt-outs-unset');

export interface FanOutPolicy {
  prefsByUser: Map<string, PrefsRow>;
  optOutsByUser: Map<string, ExplicitOptOuts>;
}

/**
 * Load both preference stores once for a fan-out audience. Without the second
 * query, the self-service message_opt_ins switch was write-only: an opted-out
 * user still received the selected SMS/push channel.
 *
 * R75: one findMany for the whole fan-out audience (not a per-recipient
 * findUnique) → user_id → prefs-row map; missing entry = null (defaults).
 */
export async function loadFanOutPolicy(
  prisma: PrismaService,
  userIds: string[],
  tenantId?: string,
): Promise<FanOutPolicy> {
  if (!userIds.length) {
    return { prefsByUser: new Map(), optOutsByUser: new Map() };
  }
  const [prefs, optOuts] = await Promise.all([
    prisma.notification_preferences.findMany({
      // prisma-scan-allow-unbounded: bounded by the recipient userIds[] in-list.
      where: {
        user_id: { in: userIds },
        // Preference rows are legacy-unique by user_id, but tenant_id is still
        // the authoritative ownership proof for service_role reads.  Without
        // this predicate a stale row can steer another tenant's delivery.
        ...(tenantId ? { tenant_id: tenantId } : {}),
      },
    }),
    prisma.message_opt_ins.findMany({
      // At most one row per user/channel by @@unique in the Prisma schema.
      where: {
        user_id: { in: userIds },
        ...(tenantId ? { tenant_id: tenantId } : {}),
        channel: { in: ['sms', 'push'] },
        is_opted_in: false,
      },
      select: { user_id: true, channel: true },
      take: userIds.length * 2,
    }),
  ]);
  const optOutsByUser = new Map<string, Set<string>>();
  for (const row of optOuts) {
    const channels = optOutsByUser.get(row.user_id) ?? new Set<string>();
    channels.add(row.channel);
    optOutsByUser.set(row.user_id, channels);
  }
  return {
    prefsByUser: new Map(prefs.map((p) => [p.user_id, p as PrefsRow])),
    optOutsByUser,
  };
}

type DeliverableNotification = Omit<Notification, 'id' | 'createdAt' | 'read'>;

export async function applyExplicitChannelOptOuts(
  prisma: PrismaService,
  notification: DeliverableNotification,
  optOuts: ExplicitOptOuts | typeof OPT_OUTS_UNSET,
): Promise<boolean> {
  const explicit =
    optOuts === OPT_OUTS_UNSET
      ? await prisma.message_opt_ins.findMany({
          where: {
            tenant_id: notification.tenantId,
            user_id: notification.userId,
            channel: { in: notification.channels },
            is_opted_in: false,
          },
          select: { channel: true },
          take: notification.channels.length,
        })
      : [...optOuts].map((channel) => ({ channel }));
  notification.channels = notification.channels.filter(
    (channel) => !explicit.some((row) => row.channel === channel),
  );
  return notification.channels.length > 0;
}
