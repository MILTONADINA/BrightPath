import { randomUUID } from 'node:crypto';
import { ROLE_CAPABILITIES } from './first-school-role.catalogue';
import { writeControlAudit } from '../../cohort-profiles/control-plane-audit.helper';
import {
  isLiveOperatorProfile,
  liveOperatorGrantRead,
} from './role-grant.resolver';
import {
  lockPlatformGrants,
  type PlatformGrantRoot,
  type PlatformGrantTx,
} from './platform-grant-revoke.helper';
import { roleGrantDigest, sha256 } from './role-grant-rules.helper';
import { writeBootstrapReleaseOwner } from './release-owner-grant.helper';
import { ensurePlatformPrincipalMirror } from './platform-principal-mirror.helper';
import { lockPlatformProfile } from './platform-profile-lock.helper';
import type { Prisma } from '@prisma/client';

/**
 * First platform operator bootstrap (OWNER-GRANT-001: "the platform operator
 * role itself is never issued through the API ... it is a bootstrap fact").
 * Neither OWNER-GRANT-001 nor OWNER-IDENTITY-001 names the ceremony, so this is
 * the conservative interim (NEEDS OWNER): a local/ops CLI only, never an HTTP
 * route. It writes ONE PLATFORM operator grant, the first release-owner grant
 * (ADR-007 Amendment 4) and their control-plane audit facts in one
 * transaction under the platform-grant advisory lock. Any historical operator
 * grant or bootstrap audit permanently closes this ceremony, including after
 * revocation or profile disable (INV-AUTHZ-090). A second operator is granted
 * through the API by a live operator (issuePlatformGrant), never by bootstrap.
 *
 * `granted_by` is the reserved nil principal: no human grantor exists for the
 * first operator, and access_grants refuses principal_id = granted_by.
 */
export const BOOTSTRAP_GRANTOR = '00000000-0000-0000-0000-000000000000';

export type BootstrapTx = PlatformGrantTx &
  Pick<Prisma.TransactionClient, 'access_grants' | 'profiles'>;

export type BootstrapOutcome =
  | { ok: true; grantId: string; principalId: string }
  | {
      ok: false;
      reason:
        | 'LIVE_OPERATOR_EXISTS'
        | 'BOOTSTRAP_ALREADY_USED'
        | 'OPERATOR_READ_INCOMPLETE'
        | 'PRINCIPAL_NOT_FOUND'
        | 'PRINCIPAL_INACTIVE'
        | 'INVALID_PRINCIPAL';
    };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function bootstrapFirstPlatformOperator(
  prisma: PlatformGrantRoot,
  input: { principalId: string; reason: string; now?: Date; intentId?: string },
): Promise<BootstrapOutcome> {
  if (
    !UUID.test(input.principalId) ||
    input.principalId === BOOTSTRAP_GRANTOR
  ) {
    return { ok: false, reason: 'INVALID_PRINCIPAL' };
  }
  const intentId = input.intentId ?? randomUUID();
  return prisma.$transaction(async (raw) => {
    const tx: BootstrapTx = raw;
    await lockPlatformGrants(tx);
    // The clock is read only once the lock is held: a writer that waited on the
    // lock judges liveness at the moment it may act, not when it was called.
    const now = input.now ?? new Date();
    const operators = await liveOperatorGrantRead(tx, now);
    if (operators.rows.length > 0) {
      return { ok: false, reason: 'LIVE_OPERATOR_EXISTS' } as const;
    }
    // A read that hit its row cap (revocations and profile liveness are
    // filtered after the cap) cannot prove "no live operator exists": the
    // bootstrap stays closed.
    if (!operators.complete) {
      return { ok: false, reason: 'OPERATOR_READ_INCOMPLETE' } as const;
    }
    // INV-AUTHZ-090: an inactive/revoked operator or a prior hosted bootstrap
    // must not reopen the local ceremony. The immutable audit also survives a
    // missing grant row. This check shares the hosted CLI's advisory lock.
    const priorGrant = await tx.access_grants.findFirst({
      where: {
        tenant_id: null,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
      },
      select: { id: true },
    });
    const priorBootstrap = await tx.control_plane_audit_facts.findFirst({
      where: { action: 'access.platform_grant.bootstrapped' },
      select: { id: true },
    });
    if (priorGrant || priorBootstrap) {
      return { ok: false, reason: 'BOOTSTRAP_ALREADY_USED' } as const;
    }
    if (!(await lockPlatformProfile(raw, input.principalId)))
      return { ok: false, reason: 'PRINCIPAL_NOT_FOUND' } as const;
    const principal = await tx.profiles.findUnique({
      where: { id: input.principalId },
      select: { id: true, status: true, archived_at: true, tenant_id: true },
    });
    if (!principal)
      return { ok: false, reason: 'PRINCIPAL_NOT_FOUND' } as const;
    // A disabled, suspended, archived or inactive profile is never bootstrapped.
    if (!isLiveOperatorProfile(principal)) {
      return { ok: false, reason: 'PRINCIPAL_INACTIVE' } as const;
    }
    // INV-AUTHZ-174: the operator is tenant-less, as the hosted script requires.
    if (principal.tenant_id !== null)
      return { ok: false, reason: 'INVALID_PRINCIPAL' } as const;
    // INV-AUTHZ-172: the tenant-less users mirror every request snapshot reads,
    // before any grant row, so a refusal writes nothing.
    const mirror = await ensurePlatformPrincipalMirror(raw, input.principalId);
    if (mirror === 'MIRROR_INACTIVE')
      return { ok: false, reason: 'PRINCIPAL_INACTIVE' } as const;
    if (mirror !== null)
      return { ok: false, reason: 'INVALID_PRINCIPAL' } as const;
    const digest = roleGrantDigest('platform_grant.bootstrap', {
      principal_id: input.principalId,
      reason: input.reason,
    });
    const grant = await tx.access_grants.create({
      data: {
        tenant_id: null,
        scope_kind: 'PLATFORM',
        organization_id: null,
        principal_id: input.principalId,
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
        granted_by: BOOTSTRAP_GRANTOR,
        intent_id: intentId,
        request_digest: digest,
        grant_key: sha256(
          JSON.stringify(['platform', input.principalId, intentId]),
        ),
      },
      select: { id: true },
    });
    await writeControlAudit(tx, {
      action: 'access.platform_grant.bootstrapped',
      resource_type: 'access_grant',
      resource_id: grant.id,
      outcome_code: 'BOOTSTRAPPED',
      actor_id: null,
      details: { channel: 'local_cli', reason_digest: sha256(input.reason) },
    });
    // ADR-007 Amendment 4 OD-RUNTIME-2: the first operator is also the first
    // release owner, in this transaction and under this lock (INV-AUTHZ-090).
    await writeBootstrapReleaseOwner(tx, {
      principalId: input.principalId,
      grantedBy: BOOTSTRAP_GRANTOR,
      reason: input.reason,
      now,
    });
    return {
      ok: true,
      grantId: grant.id,
      principalId: input.principalId,
    } as const;
  });
}
