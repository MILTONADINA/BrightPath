import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { writeControlAudit } from '../../cohort-profiles/control-plane-audit.helper';
import {
  livePlatformRoleGrants,
  liveOperatorGrants,
  type RoleGrantClient,
  type RoleGrantRow,
} from './role-grant.resolver';
import {
  isUniqueViolation,
  refuse,
  roleGrantDigest,
  type RoleGrantActor,
  toRoleGrantView,
} from './role-grant-rules.helper';
import type {
  RoleGrantRevokeDto,
  RoleGrantViewDto,
} from './dto/role-grants.dto';

/**
 * BP-GRANT-REVOKE-001 for the closed PLATFORM class (OWNER-GRANT-001,
 * BP-GRANT-PLATFORM-REVOKE-*): revoke one platform-operator grant by appending
 * a platform_grant_revocations fact; the grant row is never rewritten. Only a
 * principal holding a CURRENT platform-operator grant may revoke. The last
 * live platform operator is never revoked (a self-revoke is refused unless
 * another live operator exists). The fact and its control-plane audit fact
 * commit in one transaction under the one platform-grant advisory lock; the
 * resolver stops honouring the grant at the next protected boundary.
 */
export type PlatformGrantTx = RoleGrantClient &
  Pick<Prisma.TransactionClient, 'control_plane_audit_facts' | '$executeRaw'> &
  Partial<Pick<Prisma.TransactionClient, 'session_elevations'>>;
export type PlatformGrantRoot = PlatformGrantTx & {
  $transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T>;
};

/** The single advisory lock serialising every PLATFORM grant write. */
export const PLATFORM_GRANT_LOCK = 'access-role-grants:platform';

export async function lockPlatformGrants(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${PLATFORM_GRANT_LOCK}, 0))`,
  );
}

const GRANT_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  principal_id: true,
  role: true,
  granted_by: true,
  effective_from: true,
  effective_to: true,
} as const;

async function replay(
  client: RoleGrantClient,
  grant: RoleGrantRow,
  intentId: string,
  digest: string,
): Promise<RoleGrantViewDto | null> {
  const prior = await client.platform_grant_revocations.findFirst({
    where: { intent_id: intentId },
    select: { grant_id: true, request_digest: true, revoked_at: true },
  });
  if (!prior) return null;
  if (prior.grant_id !== grant.id || prior.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to different request content.',
    });
  }
  return toRoleGrantView(grant, prior.revoked_at, true);
}

export async function revokePlatformGrant(
  prisma: PlatformGrantRoot,
  actor: Pick<RoleGrantActor, 'principalId' | 'impersonated'>,
  grantId: string,
  dto: RoleGrantRevokeDto,
  clock?: Date,
): Promise<RoleGrantViewDto> {
  if (actor.impersonated) {
    refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
  }
  // Early refusal only (reveals nothing to a non-operator); the authority that
  // decides is re-read under the lock below.
  const early = await livePlatformRoleGrants(prisma, {
    principalId: actor.principalId,
    now: clock ?? new Date(),
  });
  if (early.length === 0) refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
  const grant: RoleGrantRow | null = await prisma.access_grants.findFirst({
    where: {
      id: grantId,
      tenant_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
    },
    select: GRANT_SELECT,
  });
  if (!grant) return refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
  const digest = roleGrantDigest('platform_grant.revoke', {
    grant_id: grant.id,
    reason: dto.reason,
    revoked_by: actor.principalId,
  });
  const run = () =>
    prisma.$transaction(async (raw) => {
      const tx = raw as unknown as PlatformGrantTx;
      await lockPlatformGrants(tx);
      // Grant-rewire review F3: `now` and the revoker's own authority are taken
      // only once the lock is held. A revoker whose grant was revoked (or whose
      // profile was disabled) while it waited on the lock is refused, so two
      // operators revoking each other concurrently cannot both succeed.
      // A replay returns only this actor's own recorded outcome (the digest
      // binds revoked_by), so answering it before the re-check grants nothing.
      const prior = await replay(tx, grant, dto.intent_id, digest);
      if (prior) return prior;
      const now = clock ?? new Date();
      const operator = await livePlatformRoleGrants(tx, {
        principalId: actor.principalId,
        now,
      });
      if (operator.length === 0)
        refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
      const already = await tx.platform_grant_revocations.findFirst({
        where: { grant_id: grant.id },
        select: { id: true },
      });
      if (already) {
        refuse(
          ErrorCode.ACCESS_GRANT_VERSION_CONFLICT,
          'This grant is already revoked',
        );
      }
      const live = await liveOperatorGrants(tx, now);
      if (!live.some((g) => g.id !== grant.id)) {
        refuse(
          ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR,
          'BrightPath must keep at least one live platform operator',
        );
      }
      await tx.platform_grant_revocations.create({
        data: {
          grant_id: grant.id,
          revoked_by: actor.principalId,
          revoked_at: now,
          intent_id: dto.intent_id,
          request_digest: digest,
          reason: dto.reason ?? null,
        },
      });
      // INV-AUTHZ-044: the revoked operator's platform elevations end in the same transaction.
      await tx.session_elevations?.updateMany({
        where: {
          tenant_id: null,
          user_id: grant.principal_id,
          revoked_at: null,
        },
        data: { revoked_at: now },
      });
      await writeControlAudit(tx, {
        action: 'access.platform_grant.revoked',
        resource_type: 'access_grant',
        resource_id: grant.id,
        outcome_code: 'REVOKED',
        actor_id: actor.principalId,
        details: { self_revoke: grant.principal_id === actor.principalId },
      });
      return toRoleGrantView(grant, now, false);
    });
  try {
    return await run();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await replay(prisma, grant, dto.intent_id, digest);
    if (winner) return winner;
    return refuse(
      ErrorCode.ACCESS_GRANT_VERSION_CONFLICT,
      'This grant is already revoked',
    );
  }
}
