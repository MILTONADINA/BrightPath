import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { writeControlAudit } from '../../cohort-profiles/control-plane-audit.helper';
import { RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS } from '../../release-authority/release-authority.types';
import {
  livePlatformRoleGrantRead,
  liveReleaseOwnerGrantRead,
} from './role-grant.resolver';
import {
  lockPlatformGrants,
  type PlatformGrantRoot,
  type PlatformGrantTx,
} from './platform-grant-revoke.helper';
import { roleGrantDigest, sha256 } from './role-grant-rules.helper';

/**
 * ADR-007 Amendment 4 OD-RUNTIME-2 (INV-AUTHZ-090, INV-AUTHZ-110): the
 * dedicated, non-delegable release-owner grant. Role platform_release_owner,
 * PLATFORM scope (tenant and organization NULL), delegable false, MFA
 * REQUIRED, no parent grant (database CHECK
 * access_grants_release_owner_not_delegable). Only two acts create it:
 *
 *  - the first-operator bootstrap, in its own transaction and lock
 *    (`releaseOwnerBootstrapData`, used by platform-operator-bootstrap.helper);
 *  - an existing live release owner, under a fresh PLATFORM_RELEASE_CONTROL
 *    step-up, for another principal that already holds a live
 *    platform-operator grant (`issueReleaseOwnerGrant`), audited.
 *
 * Self-issue is refused. No role label, ceiling, delegation or boot receipt
 * `owner_ref` creates or implies it. It carries ingress accountability only:
 * the owner signature still carries release authority (ADR-007 D-CP-2).
 */
export const RELEASE_OWNER_ROLE = 'platform_release_owner' as const;

/**
 * The five control-plane operations ADR-007 Amendment 4 OD-RUNTIME-4 serves
 * (D-CP-1). change-cohort and revoke-key have no route in this amendment, so
 * the grant does not name them.
 */
export const RELEASE_OWNER_OPERATIONS: readonly string[] = [
  'control-plane:release-authority.admit-artifact',
  'control-plane:release-authority.admit-profile',
  'control-plane:release-authority.transition',
  'control-plane:release-authority.recover',
  'control-plane:release-authority.lookup',
];
if (
  RELEASE_OWNER_OPERATIONS.some(
    (op) =>
      !(
        RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS as readonly string[]
      ).includes(op),
  )
)
  throw new Error('RELEASE_OWNER_OPERATIONS must be closed control-plane ids');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ReleaseOwnerTx = PlatformGrantTx &
  Pick<Prisma.TransactionClient, 'access_grants'>;

/** The one row shape of a release-owner grant; no input chooses scope or role. */
export function releaseOwnerGrantData(input: {
  principalId: string;
  grantedBy: string;
  intentId: string;
  digest: string;
  now: Date;
}): Prisma.access_grantsUncheckedCreateInput {
  return {
    tenant_id: null,
    scope_kind: 'PLATFORM',
    organization_id: null,
    principal_id: input.principalId,
    role: RELEASE_OWNER_ROLE,
    operations: [...RELEASE_OWNER_OPERATIONS],
    purposes: [],
    forbidden_purposes: [],
    delegable: false,
    mfa_condition: 'REQUIRED',
    effective_from: input.now,
    effective_to: null,
    status: 'ACTIVE',
    version: 1,
    parent_grant_id: null,
    granted_by: input.grantedBy,
    intent_id: input.intentId,
    request_digest: input.digest,
    grant_key: sha256(
      JSON.stringify([RELEASE_OWNER_ROLE, input.principalId, input.intentId]),
    ),
  };
}

/**
 * The bootstrap's release-owner row for the first operator: written by the
 * caller inside the bootstrap transaction, under the same advisory lock, with
 * its own audit fact. Never called outside the bootstrap ceremony.
 */
export async function writeBootstrapReleaseOwner(
  tx: ReleaseOwnerTx,
  input: { principalId: string; grantedBy: string; reason: string; now: Date },
): Promise<string> {
  const grant = await tx.access_grants.create({
    data: releaseOwnerGrantData({
      principalId: input.principalId,
      grantedBy: input.grantedBy,
      intentId: randomUUID(),
      digest: roleGrantDigest('release_owner_grant.bootstrap', {
        principal_id: input.principalId,
        reason: input.reason,
      }),
      now: input.now,
    }),
    select: { id: true },
  });
  await writeControlAudit(tx, {
    action: 'access.release_owner_grant.bootstrapped',
    resource_type: 'access_grant',
    resource_id: grant.id,
    outcome_code: 'BOOTSTRAPPED',
    actor_id: null,
    details: { reason_digest: sha256(input.reason) },
  });
  return grant.id;
}

export type ReleaseOwnerIssueOutcome =
  | { ok: true; grantId: string; replayed: boolean }
  | {
      ok: false;
      reason:
        | 'INVALID_INPUT'
        | 'SELF_ISSUE_REFUSED'
        | 'STEP_UP_REQUIRED'
        | 'ISSUER_NOT_RELEASE_OWNER'
        | 'PRINCIPAL_NOT_OPERATOR'
        | 'ALREADY_RELEASE_OWNER'
        | 'INTENT_CONFLICT'
        | 'GRANT_READ_INCOMPLETE';
    };

/**
 * An existing live release owner issues the grant to another live platform
 * operator. `freshReleaseControlStepUp` must answer the issuer's CURRENT
 * PLATFORM_RELEASE_CONTROL elevation on this request (the 5-minute window);
 * it is consulted before any store read. Idempotent by `intentId`: a replay
 * with the same content returns the same grant, different content conflicts.
 */
export async function issueReleaseOwnerGrant(
  prisma: PlatformGrantRoot,
  input: {
    issuerId: string;
    principalId: string;
    reason: string;
    intentId: string;
    now?: Date;
  },
  freshReleaseControlStepUp: () => Promise<boolean>,
): Promise<ReleaseOwnerIssueOutcome> {
  if (
    !UUID.test(input.issuerId) ||
    !UUID.test(input.principalId) ||
    !UUID.test(input.intentId) ||
    typeof input.reason !== 'string' ||
    input.reason.trim().length === 0
  )
    return { ok: false, reason: 'INVALID_INPUT' };
  if (input.issuerId === input.principalId)
    return { ok: false, reason: 'SELF_ISSUE_REFUSED' };
  let stepped = false;
  try {
    stepped = (await freshReleaseControlStepUp()) === true;
  } catch {
    stepped = false;
  }
  if (!stepped) return { ok: false, reason: 'STEP_UP_REQUIRED' };
  const digest = roleGrantDigest('release_owner_grant.issue', {
    principal_id: input.principalId,
    reason: input.reason,
  });
  return prisma.$transaction(async (raw) => {
    const tx = raw as unknown as ReleaseOwnerTx;
    await lockPlatformGrants(tx);
    const now = input.now ?? new Date();
    const prior = await tx.access_grants.findFirst({
      where: { tenant_id: null, intent_id: input.intentId },
      select: { id: true, role: true, request_digest: true, granted_by: true },
    });
    if (prior) {
      return prior.role === RELEASE_OWNER_ROLE &&
        prior.request_digest === digest &&
        prior.granted_by === input.issuerId
        ? ({ ok: true, grantId: prior.id, replayed: true } as const)
        : ({ ok: false, reason: 'INTENT_CONFLICT' } as const);
    }
    const issuerOwner = await liveReleaseOwnerGrantRead(tx, {
      principalId: input.issuerId,
      now,
    });
    const issuerOperator = await livePlatformRoleGrantRead(tx, {
      principalId: input.issuerId,
      now,
    });
    if (!issuerOwner.complete || !issuerOperator.complete)
      return { ok: false, reason: 'GRANT_READ_INCOMPLETE' } as const;
    if (issuerOwner.rows.length === 0 || issuerOperator.rows.length === 0)
      return { ok: false, reason: 'ISSUER_NOT_RELEASE_OWNER' } as const;
    const operator = await livePlatformRoleGrantRead(tx, {
      principalId: input.principalId,
      now,
    });
    if (!operator.complete)
      return { ok: false, reason: 'GRANT_READ_INCOMPLETE' } as const;
    // The live read already drops a grant whose principal profile is not live
    // (withLiveOperatorProfiles), so an inactive recipient reads as no grant.
    if (operator.rows.length === 0)
      return { ok: false, reason: 'PRINCIPAL_NOT_OPERATOR' } as const;
    const existing = await liveReleaseOwnerGrantRead(tx, {
      principalId: input.principalId,
      now,
    });
    if (!existing.complete)
      return { ok: false, reason: 'GRANT_READ_INCOMPLETE' } as const;
    if (existing.rows.length > 0)
      return { ok: false, reason: 'ALREADY_RELEASE_OWNER' } as const;
    const grant = await tx.access_grants.create({
      data: releaseOwnerGrantData({
        principalId: input.principalId,
        grantedBy: input.issuerId,
        intentId: input.intentId,
        digest,
        now,
      }),
      select: { id: true },
    });
    await writeControlAudit(tx, {
      action: 'access.release_owner_grant.issued',
      resource_type: 'access_grant',
      resource_id: grant.id,
      outcome_code: 'ISSUED',
      actor_id: input.issuerId,
      details: { reason_digest: sha256(input.reason) },
    });
    return { ok: true, grantId: grant.id, replayed: false } as const;
  });
}
