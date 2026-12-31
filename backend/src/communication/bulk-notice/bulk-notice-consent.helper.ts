import { Prisma } from '@prisma/client';
import { findCurrentPreference } from '../comm-preference-rules.helper';
import { ACTIVE_STATES } from '../recipient-link-rules.helper';
import { findBlockedRecipientIds } from '../user-block-rules.helper';
import type { BulkNoticeLink } from './bulk-notice-audience.helper';

/** A bulk notice to a class's guardians; preferences are set per purpose. */
const PURPOSE = 'guardian_messaging';
const CHANNEL = 'sms';

/**
 * Accounts that withdrew SMS consent: the consent ledger (a revocation with no
 * standing grant) or the self-service channel switch. A failed read throws, so
 * the decision rolls back rather than send on unknown consent.
 */
async function withdrawnAccounts(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userIds: string[],
): Promise<Set<string>> {
  const ledger = await tx.$queryRaw<Array<{ user_id: string }>>(Prisma.sql`
    SELECT user_id FROM public.data_processing_consents
    WHERE tenant_id = ${tenantId}::uuid
      AND user_id = ANY(${userIds}::uuid[])
      AND consent_type = ${CHANNEL}
    GROUP BY user_id
    HAVING bool_or(revoked_at IS NOT NULL)
      AND NOT bool_or(granted AND revoked_at IS NULL)
  `);
  const switchedOff = await tx.message_opt_ins.findMany({
    where: {
      tenant_id: tenantId,
      user_id: { in: userIds },
      channel: CHANNEL,
      is_opted_in: false,
    },
    select: { user_id: true },
    take: userIds.length,
  });
  return new Set([...ledger, ...switchedOff].map((row) => row.user_id));
}

/** Guardian:learner pairs whose parent refused `communication` consent. */
async function refusedPairs(
  tx: Prisma.TransactionClient,
  tenantId: string,
  links: readonly BulkNoticeLink[],
): Promise<Set<string>> {
  const rows = await tx.parental_consents.findMany({
    where: {
      tenant_id: tenantId,
      parent_id: { in: links.map((l) => l.userId) },
      student_id: { in: links.map((l) => l.learnerId) },
      consent_type: 'communication',
      granted: false,
    },
    select: { parent_id: true, student_id: true },
    distinct: ['parent_id', 'student_id'],
    take: links.length * links.length,
  });
  return new Set(rows.map((r) => `${r.parent_id}:${r.student_id}`));
}

/** Guardian ids whose current preference for this purpose is opted out. */
async function optedOutByPreference(
  tx: Prisma.TransactionClient,
  tenantId: string,
  guardianIds: string[],
  at: Date,
): Promise<Set<string>> {
  // Only those who ever opted out need their current version read.
  const ever = await tx.comm_preferences.findMany({
    where: {
      tenant_id: tenantId,
      person_ref: { in: guardianIds },
      purpose: PURPOSE,
      channel: CHANNEL,
      state: 'opted_out',
    },
    select: { person_ref: true },
    distinct: ['person_ref'],
    take: guardianIds.length,
  });
  const out = new Set<string>();
  for (const { person_ref } of ever) {
    const current = await findCurrentPreference(
      tx,
      tenantId,
      person_ref,
      PURPOSE,
      CHANNEL,
      at,
    );
    if (current?.state === 'opted_out') out.add(person_ref);
  }
  return out;
}

/** Guardian:learner pairs whose stored relationships are all no longer current. */
async function lapsedPairs(
  tx: Prisma.TransactionClient,
  tenantId: string,
  links: readonly BulkNoticeLink[],
  at: Date,
): Promise<Set<string>> {
  const where = {
    tenant_id: tenantId,
    purpose: PURPOSE,
    person_ref: { in: links.map((l) => l.guardianId) },
    learner_ref: { in: links.map((l) => l.learnerId) },
  };
  const select = { person_ref: true, learner_ref: true } as const;
  const pairs = (rows: { person_ref: string; learner_ref: string }[]) =>
    new Set(rows.map((r) => `${r.person_ref}:${r.learner_ref}`));
  const current = pairs(
    await tx.comm_recipient_relationships.findMany({
      where: {
        ...where,
        state: { in: ACTIVE_STATES },
        effective_from: { lte: at },
        OR: [{ effective_to: null }, { effective_to: { gt: at } }],
      },
      select,
      distinct: ['person_ref', 'learner_ref'],
      take: links.length * links.length,
    }),
  );
  const stored = pairs(
    await tx.comm_recipient_relationships.findMany({
      where,
      select,
      distinct: ['person_ref', 'learner_ref'],
      take: links.length * links.length,
    }),
  );
  return new Set([...stored].filter((pair) => !current.has(pair)));
}

/** In precedence order: an account with several reasons counts once. */
export const LEFT_OUT_REASONS = [
  'consent_withdrawn',
  'blocked',
  'opted_out',
  'no_current_relationship',
] as const;
export type LeftOutReason = (typeof LEFT_OUT_REASONS)[number];

/**
 * features/feature-09 FR-030 + FR-012: the dispatch audience rules (SMS opt-in,
 * preference, block) with withdrawn or refused consent and lapsed recipient
 * relationships, read at the moment `at`. `leftOut` names each guardian account
 * none of whose links passes; it never leaves the server as it is.
 */
export async function dropWithheldGuardians(
  tx: Prisma.TransactionClient,
  tenantId: string,
  authorId: string,
  links: readonly BulkNoticeLink[],
  at: Date,
): Promise<{ recipients: string[]; leftOut: Map<string, LeftOutReason> }> {
  const leftOut = new Map<string, LeftOutReason>();
  if (links.length === 0) return { recipients: [], leftOut };
  const userIds = [...new Set(links.map((l) => l.userId))];
  const guardianIds = [...new Set(links.map((l) => l.guardianId))];
  const optedIn = await tx.guardians.findMany({
    where: { tenant_id: tenantId, id: { in: guardianIds }, sms_opt_in: true },
    select: { id: true },
    take: guardianIds.length,
  });
  const allowed = new Set(optedIn.map((g) => g.id));
  const blocked = await findBlockedRecipientIds(
    tx,
    tenantId,
    authorId,
    userIds,
  );
  const withdrawn = await withdrawnAccounts(tx, tenantId, userIds);
  const refused = await refusedPairs(tx, tenantId, links);
  const optedOut = await optedOutByPreference(tx, tenantId, guardianIds, at);
  const lapsed = await lapsedPairs(tx, tenantId, links, at);

  const reasonFor = (l: BulkNoticeLink): LeftOutReason | null => {
    if (withdrawn.has(l.userId) || refused.has(`${l.userId}:${l.learnerId}`))
      return 'consent_withdrawn';
    if (blocked.has(l.userId)) return 'blocked';
    if (!allowed.has(l.guardianId) || optedOut.has(l.guardianId))
      return 'opted_out';
    if (lapsed.has(`${l.guardianId}:${l.learnerId}`))
      return 'no_current_relationship';
    return null;
  };
  const recipients = new Set<string>();
  for (const link of links) {
    const reason = reasonFor(link);
    if (!reason) {
      recipients.add(link.userId);
      continue;
    }
    const known = leftOut.get(link.userId);
    const rank = (r: LeftOutReason) => LEFT_OUT_REASONS.indexOf(r);
    if (!known || rank(reason) < rank(known)) leftOut.set(link.userId, reason);
  }
  for (const userId of recipients) leftOut.delete(userId);
  return { recipients: [...recipients].sort(), leftOut };
}
