import { Prisma, type transport_handover_authorities } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { type HandoverAuthority } from '../common/graph-transport-policy-helper';
import { Db, TRANSPORT_SCHEMA } from './transport-core.helper';

// OPEN (feature 38, owner/spec decision before D4): the specification lists no
// operation that CREATES or REVOKES a handover authority, yet boarding and
// release depend on one, so rows enter only through a reviewed school
// procedure today. Its endpoint, capability and the custody/consent model
// (LB-08) are not invented here.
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
  await lockAuthorityRows(tx, scope, studentId, recipientRef);
  // The instant is read only AFTER the lock is granted: a wait for a
  // revoker's lock can cross an authority's `valid_to`, and a timestamp taken
  // before the wait would still judge the expired authority current.
  const at = new Date();
  return {
    authorities: await loadAuthorities(tx, scope, studentId, recipientRef, at),
    at,
  };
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
