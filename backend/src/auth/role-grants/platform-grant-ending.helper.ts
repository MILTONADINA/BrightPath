/**
 * INV-AUTHZ-355: losing a tenant never creates platform authority. An operator
 * grant held by an account that belongs to a tenant (or that lost its
 * profile) is ended by an appended revocation, in the caller's transaction and
 * before the profile changes. A release-owner grant is anchored on it and dies
 * with it. An account that never had a tenant is left alone.
 */
import { Prisma } from '@prisma/client';
import { writeControlAudit } from '../../cohort-profiles/control-plane-audit.helper';

export type PlatformGrantEndingReason =
  'user_removal' | 'gdpr_erasure' | 'profile_recreated';

export async function endInertPlatformGrants(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    actorId: string;
    reason: PlatformGrantEndingReason;
  },
): Promise<void> {
  // The issue writer locks this row too, so none is issued in between.
  const profile = await tx.$queryRaw<{ tenant_id: string | null }[]>(
    Prisma.sql`SELECT tenant_id FROM public.profiles WHERE id = ${input.userId}::uuid FOR UPDATE`,
  );
  if (profile.length === 1 && profile[0].tenant_id === null) return;
  const ended = await tx.$queryRaw<{ grant_id: string }[]>(Prisma.sql`
    INSERT INTO public.platform_grant_revocations
      (grant_id, revoked_by, revoked_at, intent_id, request_digest, reason)
    SELECT g.id, ${input.actorId}::uuid, statement_timestamp(), gen_random_uuid(),
           encode(sha256(convert_to(${input.reason} || '|' || g.id::text, 'UTF8')), 'hex'),
           ${input.reason}
      FROM public.access_grants g
     WHERE g.principal_id = ${input.userId}::uuid AND g.scope_kind = 'PLATFORM'
       AND g.tenant_id IS NULL AND g.role = 'platform_operator'
    ON CONFLICT (grant_id) DO NOTHING
    RETURNING grant_id`);
  if (ended.length > 0) {
    await tx.session_elevations.updateMany({
      where: { tenant_id: null, user_id: input.userId, revoked_at: null },
      data: { revoked_at: new Date() },
    });
  }
  for (const { grant_id } of ended) {
    await writeControlAudit(tx, {
      action: 'access.platform_grant.revoked',
      resource_type: 'access_grant',
      resource_id: grant_id,
      outcome_code: 'REVOKED',
      actor_id: input.actorId,
      details: { ended_by: input.reason },
    });
  }
}

/**
 * True when an operator grant row of any state names this account. A profile
 * must not be made quietly for such an account outside the path that ends it.
 */
export async function namesOperatorGrant(
  db: Pick<Prisma.TransactionClient, 'access_grants'>,
  userId: string,
): Promise<boolean> {
  const row = await db.access_grants.findFirst({
    where: {
      principal_id: userId,
      // A PLATFORM row has no tenant by table constraint.
      tenant_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
    },
    select: { id: true },
  });
  return row !== null;
}
