import { PrismaService } from '../../prisma/prisma.service';
import {
  assertSmsIntentCarriesNoEmergencyAuthority,
  type SmsBroadcastIntent,
} from './sms-broadcast-intent';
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
 * cannot have portal-revoked and pass through. Consent-infra errors fail
 * CLOSED. An 'emergency' intent no longer relaxes consent: it is refused
 * outright (features/feature-09 FR-003; emergency authority exists only in the
 * separately activated emergency workflow). OTP/transactional sends do NOT route through this resolver, so
 * security messages are unaffected.
 *
 * Reconcile message_opt_ins too: that self-service SMS switch was written and
 * displayed but never consulted, so switching it off did not stop bulk SMS.
 */
export async function dropExplicitSmsOptOuts(
  prisma: Pick<PrismaService, '$queryRaw' | 'message_opt_ins'>,
  tenantId: string,
  entries: LinkedSmsRecipient[],
  intent: SmsBroadcastIntent = 'routine',
): Promise<SmsRecipient[]> {
  assertSmsIntentCarriesNoEmergencyAuthority(intent);
  const ids = [
    ...new Set(
      entries
        .map((entry) => entry.userId)
        .filter((userId): userId is string => Boolean(userId)),
    ),
  ];
  if (!ids.length) return entries.map(stripUserId);
  const [ledgerResult, channelResult] = await Promise.allSettled([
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

  const ledgerRows =
    ledgerResult.status === 'fulfilled' ? ledgerResult.value : [];
  const channelRows =
    channelResult.status === 'fulfilled' ? channelResult.value : [];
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
  const lookupFailed =
    ledgerResult.status === 'rejected' || channelResult.status === 'rejected';

  return entries
    .filter((entry) => {
      if (!entry.userId) return true;
      // A surviving store's known opt-out remains authoritative even when the
      // other store is unavailable; Promise.all used to discard that evidence.
      if (optedOut.has(entry.userId)) return false;
      // Unknown linked consent is withheld. No intent relaxes this.
      return !lookupFailed;
    })
    .map(stripUserId);
}
