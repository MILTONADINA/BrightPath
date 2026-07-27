import { PrismaService } from '../../prisma/prisma.service';
import type { SmsRecipient } from './sms-recipients.service';

type LinkedSmsRecipient = SmsRecipient & { userId: string | null };

const stripUserId = (entry: LinkedSmsRecipient): SmsRecipient => ({
  phone: entry.phone,
  name: entry.name,
});

/**
 * R76 (server-side consent reconciliation): guardians.sms_opt_in is the
 * opt-IN flag, but the portal's explicit revocation lives in
 * data_processing_consents (keyed by user_id) — a DISJOINT store this path
 * never consulted, so a guardian who revoked 'sms' in the portal kept
 * receiving bulk broadcasts. Drop linked guardians with an explicit
 * revocation (revoked row, no re-grant); unlinked guardians (user_id NULL)
 * cannot have portal-revoked and pass through. Fails OPEN — a consent-infra
 * error must not silence an emergency broadcast. OTP/transactional sends do
 * NOT route through this resolver, so security messages are unaffected.
 *
 * Reconcile message_opt_ins too: that self-service SMS switch was written and
 * displayed but never consulted, so switching it off did not stop bulk SMS.
 */
export async function dropExplicitSmsOptOuts(
  prisma: PrismaService,
  tenantId: string,
  entries: LinkedSmsRecipient[],
): Promise<SmsRecipient[]> {
  const ids = [
    ...new Set(
      entries
        .map((entry) => entry.userId)
        .filter((userId): userId is string => Boolean(userId)),
    ),
  ];
  if (!ids.length) return entries.map(stripUserId);
  try {
    const [ledgerRows, channelRows] = await Promise.all([
      prisma.$queryRaw<Array<{ user_id: string; revoked_at: Date | null }>>`
        SELECT user_id, revoked_at FROM data_processing_consents
        WHERE tenant_id = ${tenantId}
          AND consent_type = 'sms'
          AND user_id = ANY(${ids})
      `,
      prisma.message_opt_ins.findMany({
        where: {
          tenant_id: tenantId,
          user_id: { in: ids },
          channel: 'sms',
          is_opted_in: false,
        },
        select: { user_id: true },
        take: ids.length,
      }),
    ]);
    const revoked = new Set<string>();
    const active = new Set<string>();
    for (const row of ledgerRows) {
      if (row.revoked_at === null) active.add(row.user_id);
      else revoked.add(row.user_id);
    }
    const optedOut = new Set([
      ...[...revoked].filter((userId) => !active.has(userId)),
      ...channelRows.map((row) => row.user_id),
    ]);
    return entries
      .filter((entry) => !entry.userId || !optedOut.has(entry.userId))
      .map(stripUserId);
  } catch {
    return entries.map(stripUserId);
  }
}
