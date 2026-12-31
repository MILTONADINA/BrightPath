import { Prisma } from '@prisma/client';

/**
 * Feature 21 P3-34: what a send step asks right before it sends. A recipient
 * fixed earlier, or typed free on the learner, is judged by the case now.
 */
export const GUARDIAN_PAUSED_REASON = 'GUARDIAN_ACCESS_PAUSED';

type Reader = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** Cases in force, with every account of the held person. */
const HELD = (tenant: string) => Prisma.sql`
  SELECT c.learner_id, c.party_type, c.party_id, a.account
  FROM public.guardian_link_cases c
  LEFT JOIN public.guardians g ON c.party_type='guardian' AND g.tenant_id=c.tenant_id AND g.id=c.party_id
  CROSS JOIN LATERAL (VALUES (c.user_id), (g.user_id),
    (CASE WHEN c.party_type='principal' THEN c.party_id END)) a(account)
  WHERE c.tenant_id=${tenant}::uuid AND c.state IN ('held','ended')`;

export async function heldForLearner(
  db: Reader,
  tenant: string,
  learner: string,
  person: { guardianId: string; userId: string | null },
): Promise<boolean> {
  const rows = await db.$queryRaw<{ guardian_hold?: boolean }[]>(Prisma.sql`
    SELECT true AS guardian_hold FROM (${HELD(tenant)}) h
    WHERE h.learner_id=${learner}::uuid AND (h.party_id=${person.guardianId}::uuid
      OR h.account=${person.userId}::uuid) LIMIT 1`);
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
    SELECT v.email AS held_email, v.phone AS held_phone
    FROM (${HELD(tenant)}) h
    CROSS JOIN LATERAL (
      SELECT g.email, g.phone_primary AS phone FROM public.guardians g
        WHERE g.tenant_id=${tenant}::uuid AND (g.id=h.party_id OR g.user_id=h.account)
      UNION SELECT u.email, u.phone FROM public.users u WHERE u.id=h.account
      UNION SELECT p.email, p.phone FROM public.profiles p WHERE p.id=h.account
    ) v
    WHERE h.learner_id=${learner}::uuid`);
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

/**
 * A message naming no learner still stops for a person held for one, unless
 * another learner is linked to them.
 */
export async function pausedEverywhere(
  db: Reader,
  tenant: string,
  account: string,
): Promise<boolean> {
  const rows = await db.$queryRaw<{ guardian_hold?: boolean }[]>(Prisma.sql`
    SELECT true AS guardian_hold FROM (${HELD(tenant)}) h
    WHERE h.account=${account}::uuid
      AND NOT EXISTS (SELECT 1 FROM public.student_guardians s
        JOIN public.guardians g ON g.tenant_id=s.tenant_id AND g.id=s.guardian_id
        WHERE s.tenant_id=${tenant}::uuid AND g.user_id=${account}::uuid)
      AND NOT EXISTS (SELECT 1 FROM public.parent_student_links l
        WHERE l.tenant_id=${tenant}::uuid AND l.parent_id=${account}::uuid)
    LIMIT 1`);
  return rows.some((row) => row.guardian_hold === true);
}
