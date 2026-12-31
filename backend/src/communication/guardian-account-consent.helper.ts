import type { Prisma } from '@prisma/client';

/** More guardian records than this for one read is withheld, never cut short. */
export const ACCOUNT_RECORD_MAX = 2000;

export interface GuardianRecord {
  id: string;
  user_id: string | null;
  sms_opt_in: boolean;
}

/**
 * features/feature-09 FR-030: every guardian record of these accounts in the
 * tenant. SMS opt-in and purpose preference are stored per record but the
 * recipient is the account, so one opted-out record withholds it. Null when the
 * records cannot all be read: the caller then sends to none of them.
 */
export async function guardianRecordsOfAccounts(
  tx: Pick<Prisma.TransactionClient, 'guardians'>,
  tenantId: string,
  userIds: string[],
): Promise<GuardianRecord[] | null> {
  const rows = await tx.guardians.findMany({
    where: { tenant_id: tenantId, user_id: { in: userIds } },
    select: { id: true, user_id: true, sms_opt_in: true },
    take: ACCOUNT_RECORD_MAX + 1,
  });
  return rows.length > ACCOUNT_RECORD_MAX ? null : rows;
}

export interface ParentChildPair {
  userId: string;
  learnerId: string;
}

/**
 * features/feature-09 FR-030: the `account:learner` pairs with a standing
 * granted parental `communication` consent. Never answered is not consented,
 * and a refusal wins over a grant stored beside it.
 */
export async function consentedPairs(
  tx: Pick<Prisma.TransactionClient, 'parental_consents'>,
  tenantId: string,
  pairs: readonly ParentChildPair[],
): Promise<Set<string>> {
  if (pairs.length === 0) return new Set();
  const rows = await tx.parental_consents.findMany({
    where: {
      tenant_id: tenantId,
      parent_id: { in: pairs.map((p) => p.userId) },
      student_id: { in: pairs.map((p) => p.learnerId) },
      consent_type: 'communication',
    },
    select: { parent_id: true, student_id: true, granted: true },
    distinct: ['parent_id', 'student_id', 'granted'],
    take: 2 * pairs.length * pairs.length,
  });
  const keys = (granted: boolean) =>
    rows
      .filter((r) => r.granted === granted)
      .map((r) => `${r.parent_id}:${r.student_id}`);
  const refused = new Set(keys(false));
  return new Set(keys(true).filter((key) => !refused.has(key)));
}
