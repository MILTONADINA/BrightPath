import { Prisma } from '@prisma/client';

/**
 * Feature 21 P3-34: what a send step asks right before it sends. A recipient
 * fixed earlier, or typed free on the learner, is judged by the case now.
 */
export const GUARDIAN_PAUSED_REASON = 'GUARDIAN_ACCESS_PAUSED';

type Reader = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** Address-only jobs cannot lock one learner. Order their short claim transaction
 * with hold writers in the same tenant, never with the provider network call. */
export async function lockGuardianDispatch(
  tx: Prisma.TransactionClient,
  tenant: string,
  mode: 'hold' | 'dispatch',
) {
  const key = Prisma.sql`hashtextextended('guardian.dispatch:' || ${tenant}::uuid::text, 0)`;
  await tx.$executeRaw(
    mode === 'hold'
      ? Prisma.sql`SELECT pg_advisory_xact_lock(${key})`
      : Prisma.sql`SELECT pg_advisory_xact_lock_shared(${key})`,
  );
}

export async function heldForLearner(
  db: Reader,
  tenant: string,
  learner: string,
  person: { guardianId: string; userId: string | null },
): Promise<boolean> {
  return guardianBarred(db, tenant, learner, person.guardianId, person.userId);
}

export async function guardianBarred(
  db: Reader,
  tenant: string,
  learner: string | null,
  guardian: string | null,
  account: string | null,
  addresses: string[] = [],
): Promise<boolean> {
  const rows = await db.$queryRaw<{ guardian_hold: boolean }[]>(Prisma.sql`
    SELECT public.bp_guardian_barred(${tenant}::uuid,${learner}::uuid,${guardian}::uuid,
      ${account}::uuid,${addresses}::text[]) AS guardian_hold`);
  return rows.some((row) => row.guardian_hold === true);
}

const digits = (phone: string) => phone.replace(/\D/g, '').slice(-9);

/** One snapshot for the exact provider envelope. Never log contact values. */
export async function withholdDelivery(
  db: Pick<Prisma.TransactionClient, '$queryRaw' | 'audit_logs'>,
  tenant: string,
  learner: string | null,
  addresses: string[],
  effectId: string,
) {
  if (!(await guardianBarred(db, tenant, learner, null, null, addresses)))
    return false;
  await db.audit_logs.create({
    data: {
      tenant_id: tenant,
      action: learner
        ? 'finance.reminder_contact_withheld'
        : 'notification.withheld',
      resource_type: learner ? 'student' : 'api_replay_external_effect',
      resource_id: learner ?? effectId,
      status: 'success',
      changes: { reason: GUARDIAN_PAUSED_REASON, count: addresses.length },
    },
  });
  return true;
}

/** The held people's own addresses, to strike out of free-text contacts. */
export async function heldContacts(
  db: Reader,
  tenant: string,
  learner: string,
) {
  const rows = await db.$queryRaw<
    { held_email?: string | null; held_phone?: string | null }[]
  >(Prisma.sql`
    SELECT CASE WHEN a LIKE 'mail:%' THEN substr(a,6) END AS held_email,
           CASE WHEN a LIKE 'tel:%' THEN substr(a,5) END AS held_phone
    FROM public.guardian_link_cases c
    CROSS JOIN LATERAL unnest(c.person_aliases || public.bp_guardian_aliases(c.tenant_id,c.party_id,c.user_id)) a
    WHERE c.tenant_id=${tenant}::uuid AND c.learner_id=${learner}::uuid AND c.state IN ('held','ended')`);
  const emails = new Set(
    rows.flatMap((r) => (r.held_email ? [r.held_email.toLowerCase()] : [])),
  );
  const phones = new Set(
    rows.flatMap((r) => (r.held_phone ? [digits(r.held_phone)] : [])),
  );
  return {
    email: (value: string) => emails.has(value.trim().toLowerCase()),
    phone: (value: string) => phones.has(digits(value)),
  };
}

/** Ambiguous school traffic cannot be cleared by a second learner. */
export function pausedEverywhere(db: Reader, tenant: string, account: string) {
  return guardianBarred(db, tenant, null, null, account);
}
