import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { writeControlAudit } from '../../cohort-profiles/control-plane-audit.helper';
import {
  ROLE_CAPABILITIES,
  ROLE_GRANTORS,
} from './first-school-role.catalogue';
import {
  isLiveOperatorProfile,
  livePlatformRoleGrantRead,
  livePlatformRoleGrants,
  type RoleGrantRow,
} from './role-grant.resolver';
import {
  lockPlatformGrants,
  type PlatformGrantRoot,
  type PlatformGrantTx,
} from './platform-grant-revoke.helper';
import {
  refuse,
  roleGrantDigest,
  sha256,
  toRoleGrantView,
} from './role-grant-rules.helper';
import { ensurePlatformPrincipalMirror } from './platform-principal-mirror.helper';
import { lockPlatformProfile } from './platform-profile-lock.helper';
import type {
  PlatformGrantIssueDto,
  RoleGrantViewDto,
} from './dto/role-grants.dto';

/**
 * Grant-rewire review F5 (CTO decision 2026-11-18, under owner delegation): a
 * LIVE platform operator may grant platform_operator to ANOTHER existing,
 * active profile, so a second (recovery) operator exists and a sole operator
 * can be revoked. Rules, all server-side and before any row:
 *  - never while impersonating, never to oneself;
 *  - only on an AAL2-proven session (MfaPolicyGuard via @RequireMfaProof, and
 *    re-checked here from the request snapshot);
 *  - the caller's own live operator grant, the target's liveness and the
 *    duplicate refusal are read under the one platform-grant advisory lock,
 *    with `now` taken after the lock is held;
 *  - the grant and its control-plane audit fact commit in one transaction;
 *  - the intent id makes a retry return the first outcome.
 */
export interface PlatformGrantActor {
  principalId: string;
  impersonated: boolean;
  /** The CURRENT session holds provider-owned second-factor elevation. */
  aal2: boolean;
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
  request_digest: true,
} as const;

async function replay(
  tx: PlatformGrantTx,
  intentId: string,
  digest: string,
): Promise<RoleGrantViewDto | null> {
  const prior = await tx.access_grants.findFirst({
    where: { tenant_id: null, scope_kind: 'PLATFORM', intent_id: intentId },
    select: GRANT_SELECT,
  });
  if (!prior) return null;
  if (prior.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to different request content.',
    });
  }
  const revoked = await tx.platform_grant_revocations.findFirst({
    where: { grant_id: prior.id },
    select: { revoked_at: true },
  });
  return toRoleGrantView(prior, revoked?.revoked_at ?? null, true);
}

export async function issuePlatformGrant(
  prisma: PlatformGrantRoot,
  actor: PlatformGrantActor,
  dto: PlatformGrantIssueDto,
  clock?: Date,
): Promise<RoleGrantViewDto> {
  if (actor.impersonated) {
    refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
  }
  if (!actor.aal2) {
    refuse(ErrorCode.AUTH_MFA_REQUIRED, 'A verified second factor is required');
  }
  if (dto.principal_id === actor.principalId) {
    refuse(
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
      'You cannot grant access to yourself',
    );
  }
  if (
    !(ROLE_GRANTORS.platform_operator as readonly string[]).includes(
      'platform_operator',
    )
  ) {
    refuse(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      'This role is not issued here',
    );
  }
  const digest = roleGrantDigest('platform_grant.issue', {
    principal_id: dto.principal_id,
    reason: dto.reason,
    granted_by: actor.principalId,
  });
  return prisma.$transaction(async (raw) => {
    const tx: PlatformGrantTx = raw;
    await lockPlatformGrants(tx);
    const now = clock ?? new Date();
    const own = await livePlatformRoleGrants(tx, {
      principalId: actor.principalId,
      now,
    });
    if (own.length === 0) {
      refuse(
        ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
        'Requested access exceeds your delegation authority',
      );
    }
    const prior = await replay(tx, dto.intent_id, digest);
    if (prior) return prior;
    if (!(await lockPlatformProfile(raw, dto.principal_id)))
      refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
    // INV-AUTHZ-174: a PLATFORM grant goes only to a tenant-less profile. The
    // read itself carries `tenant_id: null` (INV-TENANCY-001), so a
    // tenant-bound account (a school user) is never read and is refused like an
    // unknown one: a tenant session can never hold platform grantor authority.
    const target = await tx.profiles.findUnique({
      where: { id: dto.principal_id, tenant_id: null },
      select: { id: true, status: true, archived_at: true },
    });
    if (!target || !isLiveOperatorProfile(target)) {
      refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
    }
    const held = await livePlatformRoleGrantRead(tx, {
      principalId: dto.principal_id,
      now,
    });
    // "No identical grant exists" is a set decision: an incomplete read cannot
    // prove it, so it refuses (nothing written), like the school duty check.
    if (held.rows.length > 0 || !held.complete) {
      refuse(
        ErrorCode.ACCESS_GRANT_DUPLICATE,
        'An identical grant already exists',
      );
    }
    // INV-AUTHZ-172: a tenant-less grantee gets its live users mirror in this
    // transaction; a refusal names nothing about the target (as above).
    if ((await ensurePlatformPrincipalMirror(raw, dto.principal_id)) !== null)
      refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
    const grant = (await tx.access_grants.create({
      data: {
        tenant_id: null,
        scope_kind: 'PLATFORM',
        organization_id: null,
        principal_id: dto.principal_id,
        role: 'platform_operator',
        operations: [...ROLE_CAPABILITIES.platform_operator],
        purposes: [],
        forbidden_purposes: [],
        delegable: false,
        mfa_condition: 'REQUIRED',
        effective_from: now,
        effective_to: null,
        status: 'ACTIVE',
        version: 1,
        parent_grant_id: null,
        granted_by: actor.principalId,
        intent_id: dto.intent_id,
        request_digest: digest,
        grant_key: sha256(
          JSON.stringify(['platform', dto.principal_id, dto.intent_id]),
        ),
      },
      select: GRANT_SELECT,
    })) as RoleGrantRow;
    await writeControlAudit(tx, {
      action: 'access.platform_grant.issued',
      resource_type: 'access_grant',
      resource_id: grant.id,
      outcome_code: 'ISSUED',
      actor_id: actor.principalId,
      details: {
        principal_ref: sha256(dto.principal_id),
        reason_digest: dto.reason ? sha256(dto.reason) : null,
      },
    });
    return toRoleGrantView(grant, null, false);
  });
}
