import { Prisma } from '@prisma/client';

/**
 * Feature 21 P3-34: what a send step asks right before it sends. A recipient
 * fixed earlier, or typed free on the learner, is judged by the case now.
 */
export const GUARDIAN_PAUSED_REASON = 'GUARDIAN_ACCESS_PAUSED';

type Reader = Pick<Prisma.TransactionClient, '$queryRaw'>;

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
