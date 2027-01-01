import { Prisma, type transport_handover_authorities } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { type HandoverAuthority } from '../common/graph-transport-policy-helper';
import { Db, TRANSPORT_SCHEMA } from './transport-core.helper';

// Rows are issued and revoked through TransportHandoverAuthoritiesService
// (feature 38 FR-015, PROVISIONAL); the guardian custody and consent model
// (open question 1, LB-08) is still open.
/**
 * The authorities that decide one question, read exactly instead of as an
 * arbitrary prefix: the CURRENT row (revocation and window in the predicate),
 * else - when a recipient is named - that recipient's latest row, so the pure
 * verdict can tell a stale authority (a row exists, none is current) from an
 * unverified recipient (no row at all). The pure `isAuthorityCurrent` remains
 * the single judge of every row returned.
 */
export function loadAuthorities(
  db: Db,
  scope: { tenant_id: string; organization_id: string },
  studentId: string,
  recipientRef: string | null,
  now: Date,
): Promise<HandoverAuthority[]> {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const where = {
      ...scope,
      student_id: studentId,
      ...(recipientRef !== null && { recipient_ref: recipientRef }),
    };
    const live = await db.transport_handover_authorities.findMany({
      where: {
        ...where,
        revoked_at: null,
        valid_from: { lte: now },
        OR: [{ valid_to: null }, { valid_to: { gt: now } }],
      },
      take: 1,
    });
    if (live.length > 0 || recipientRef === null) return toAuthorities(live);
    return toAuthorities(
      await db.transport_handover_authorities.findMany({
        where,
        orderBy: [{ valid_from: 'desc' }, { id: 'desc' }],
        take: 1,
      }),
    );
  });
}

/**
 * The same read as `loadAuthorities`, taken INSIDE the custody write
 * transaction after the matching rows are locked FOR SHARE. A revoker's
 * UPDATE of `revoked_at` needs the row exclusively, so it either committed
 * before this lock was granted (the re-read below then sees the revocation)
 * or waits until this transaction commits (the release is then ordered
 * before the revocation). Tenant and school predicates are explicit because
 * the backend role bypasses RLS.
 */
export async function loadAuthoritiesLocked(
  tx: Db,
  scope: { tenant_id: string; organization_id: string },
  studentId: string,
  recipientRef: string | null,
): Promise<{ authorities: HandoverAuthority[]; at: Date }> {
  const [student] = await tx.$queryRaw<
    { id: string }[]
  >(Prisma.sql`SELECT id FROM public.students
    WHERE tenant_id=${scope.tenant_id}::uuid AND organization_id=${scope.organization_id}::uuid
      AND id=${studentId}::uuid FOR UPDATE`);
  if (!student) return { authorities: [], at: new Date() };
  await lockAuthorityRows(tx, scope, studentId, recipientRef);
  // The instant is read only AFTER the lock is granted: a wait for a
  // revoker's lock can cross an authority's `valid_to`, and a timestamp taken
  // before the wait would still judge the expired authority current.
  const at = new Date();
  const authorities = await loadAuthorities(
    tx,
    scope,
    studentId,
    recipientRef,
    at,
  );
  const reference = recipientRef ?? authorities[0]?.recipientRef ?? null;
  const [bound] = await tx.$queryRaw<{ ok: boolean }[]>(Prisma.sql`
    SELECT true AS ok FROM public.student_guardians l
    JOIN public.students s ON s.id=l.student_id AND s.tenant_id=l.tenant_id
    JOIN public.guardians g ON g.id=l.guardian_id AND g.tenant_id=l.tenant_id
    WHERE l.tenant_id=${scope.tenant_id}::uuid AND s.organization_id=${scope.organization_id}::uuid
      AND l.student_id=${studentId}::uuid AND lower(${reference}::text) IN (g.id::text,g.user_id::text)
      AND NOT public.bp_guardian_barred(l.tenant_id,l.student_id,g.id,g.user_id)
    UNION ALL
    SELECT true AS ok FROM public.users u
    JOIN public.students s ON s.tenant_id=u.tenant_id AND s.id=${studentId}::uuid
    WHERE u.tenant_id=${scope.tenant_id}::uuid AND s.organization_id=${scope.organization_id}::uuid
      AND u.id::text=lower(${reference}::text)
      AND (u.email_verified_at IS NOT NULL OR u.phone_verified_at IS NOT NULL)
      AND NOT public.bp_guardian_barred(u.tenant_id,s.id,NULL,u.id)
    UNION ALL
    -- PROVISIONAL FR-015: an anonymous reference needs the school's issue
    -- evidence for this exact authority. Never substitute it for an unknown UUID.
    SELECT true AS ok FROM public.transport_handover_authorities a
    JOIN public.audit_logs proof ON proof.tenant_id=a.tenant_id AND proof.resource_id=a.id
      AND proof.user_id=a.created_by AND proof.resource_type='transport_handover_authority'
      AND proof.action='transport.handover_authority.issue' AND proof.status='success'
    WHERE a.tenant_id=${scope.tenant_id}::uuid AND a.organization_id=${scope.organization_id}::uuid
      AND a.student_id=${studentId}::uuid AND a.recipient_ref=${reference} AND a.intent_id IS NOT NULL
      AND a.recipient_ref !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND btrim(proof.changes->>'verification_ref')<>'' AND a.revoked_at IS NULL
      AND a.valid_from<=${at} AND a.valid_to>${at}
      AND NOT EXISTS (SELECT 1 FROM public.guardian_link_cases c
        WHERE c.tenant_id=a.tenant_id AND c.learner_id=a.student_id AND c.state IN ('held','ended'))
    LIMIT 1`);
  return { authorities: bound?.ok ? authorities : [], at };
}

/**
 * The exact lock statement. Exported so the unit spec pins its text and values
 * and the real-PostgreSQL proof (supabase/migrations/tests/
 * bpa_transport.postgres.test.mjs) runs the same statement from
 * supabase/migrations/tests/fixtures/bpa_transport_authority_lock.sql.
 */
export function lockAuthorityRows(
  tx: Db,
  scope: { tenant_id: string; organization_id: string },
  studentId: string,
  recipientRef: string | null,
) {
  const recipient =
    recipientRef === null
      ? Prisma.empty
      : Prisma.sql`AND recipient_ref = ${recipientRef}`;
  // The statement lives inside the applied-schema guard: a deployment without
  // the transport migration answers 503 instead of an opaque 500.
  return requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    tx.$queryRaw(
      Prisma.sql`SELECT id FROM public.transport_handover_authorities WHERE tenant_id = ${scope.tenant_id}::uuid AND organization_id = ${scope.organization_id}::uuid AND student_id = ${studentId}::uuid ${recipient} FOR SHARE`,
    ),
  );
}

export const toAuthorities = (
  rows: Pick<
    transport_handover_authorities,
    'recipient_ref' | 'valid_from' | 'valid_to' | 'revoked_at'
  >[],
): HandoverAuthority[] =>
  rows.map((row) => ({
    recipientRef: row.recipient_ref,
    validFrom: row.valid_from,
    validTo: row.valid_to,
    revokedAt: row.revoked_at,
  }));
