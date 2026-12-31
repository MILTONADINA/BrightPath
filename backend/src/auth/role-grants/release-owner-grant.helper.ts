import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { writeControlAudit } from '../../cohort-profiles/control-plane-audit.helper';
import { RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS } from '../../release-authority/release-authority.types';
import {
  platformOperatorAuthorityRead,
  liveReleaseOwnerGrantRead,
} from './role-grant.resolver';
import {
  lockPlatformGrants,
  type PlatformGrantRoot,
  type PlatformGrantTx,
} from './platform-grant-revoke.helper';
import { roleGrantDigest, sha256 } from './role-grant-rules.helper';
import { lockPlatformProfile } from './platform-profile-lock.helper';
import type { ReleaseControlBinding } from '../web-credentials/session-elevation.policy';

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
 * Ruling R2 (CTO-RELEASE-CONTROL-RUNTIME-002): a different live release
 * owner may revoke it (`revokeReleaseOwnerGrant`) under the same kind of
 * step-up, audited; the revocation is a permanent, append-only fact on that
 * grant row, self-revocation and revoking the last live release owner are
 * refused, and the platform-grant lock (plus the database guard) serializes
 * concurrent revocations. Recovery when no live release owner remains is NOT
 * provided here: it needs a separate owner-signed ceremony.
 *
 * Ruling R1: each act spends a PLATFORM_RELEASE_CONTROL step-up bound to
 * exactly that act (`releaseOwnerActBinding`), inside the act's transaction.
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
 * Ruling R1: what a release-owner act's PLATFORM_RELEASE_CONTROL step-up must
 * be bound to. The operator computes the same two values before stepping up.
 */
export function releaseOwnerActBinding(
  act: 'issue' | 'revoke',
  input: { actorId: string; subject: string; reason: string; intentId: string },
): ReleaseControlBinding {
  const operation = `control-plane:release-owner-grant.${act}`;
  return {
    idempotencyKey: `sha256:${sha256(
      JSON.stringify([operation, input.actorId, input.intentId]),
    )}`,
    evidenceDigest: `sha256:${roleGrantDigest(operation, {
      actor_id: input.actorId,
      subject: input.subject,
      reason: input.reason,
    })}`,
  };
}

/**
 * Spends the actor's PLATFORM_RELEASE_CONTROL step-up bound to `binding`
 * inside the act's transaction (ruling R1); true only when exactly one
 * unspent, unexpired elevation of the actor's current web session matched.
 */
export type ReleaseControlStepUpSpend = (
  tx: Prisma.TransactionClient,
  binding: ReleaseControlBinding,
) => Promise<boolean>;

/**
 * An existing live release owner issues the grant to another live platform
 * operator. `spendStepUp` must consume the issuer's PLATFORM_RELEASE_CONTROL
 * elevation bound to exactly this issuance (ruling R1) in the same
 * transaction, before any grant read. Idempotent by `intentId`: a replay with
 * the same content returns the same grant, different content conflicts.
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
  spendStepUp: ReleaseControlStepUpSpend,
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
  const digest = roleGrantDigest('release_owner_grant.issue', {
    principal_id: input.principalId,
    reason: input.reason,
  });
  const binding = releaseOwnerActBinding('issue', {
    actorId: input.issuerId,
    subject: input.principalId,
    reason: input.reason,
    intentId: input.intentId,
  });
  return prisma.$transaction(async (raw) => {
    const tx: ReleaseOwnerTx = raw;
    await lockPlatformGrants(tx);
    if (!(await spendStepUp(raw, binding)))
      return { ok: false, reason: 'STEP_UP_REQUIRED' } as const;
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
    const issuerOperator = await platformOperatorAuthorityRead(tx, {
      principalId: input.issuerId,
      now,
    });
    if (!issuerOwner.complete || !issuerOperator.complete)
      return { ok: false, reason: 'GRANT_READ_INCOMPLETE' } as const;
    if (issuerOwner.rows.length === 0 || issuerOperator.rows.length === 0)
      return { ok: false, reason: 'ISSUER_NOT_RELEASE_OWNER' } as const;
    if (!(await lockPlatformProfile(raw, input.principalId)))
      return { ok: false, reason: 'PRINCIPAL_NOT_OPERATOR' } as const;
    const target = await tx.profiles.findUnique({
      where: { id: input.principalId, tenant_id: null },
      select: { id: true },
    });
    if (!target)
      return { ok: false, reason: 'PRINCIPAL_NOT_OPERATOR' } as const;
    const operator = await platformOperatorAuthorityRead(tx, {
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

export type ReleaseOwnerRevokeOutcome =
  | { ok: true; revocationId: string; replayed: boolean }
  | {
      ok: false;
      reason:
        | 'INVALID_INPUT'
        | 'SELF_REVOCATION_REFUSED'
        | 'STEP_UP_REQUIRED'
        | 'REVOKER_NOT_RELEASE_OWNER'
        | 'GRANT_NOT_FOUND'
        | 'ALREADY_REVOKED'
        | 'INTENT_CONFLICT'
        | 'GRANT_READ_INCOMPLETE';
    };

/**
 * Ruling R2: a DIFFERENT live release owner revokes one release-owner grant.
 * Under the one platform-grant advisory lock, in one transaction: spend the
 * revoker's step-up bound to exactly this revocation (ruling R1), re-read the
 * revoker's live ownership, refuse self-revocation and the revocation of the
 * last live release owner, then append the permanent revocation fact
 * (platform_grant_revocations; the grant row is never rewritten), end the
 * target's platform elevations and write the control-plane audit fact. The
 * database guard repeats the self, revoker and last-owner checks under the
 * same lock (20261209110300_30_release_owner_grant_revocation.sql).
 */
export async function revokeReleaseOwnerGrant(
  prisma: PlatformGrantRoot,
  input: {
    revokerId: string;
    grantId: string;
    reason: string;
    intentId: string;
    now?: Date;
  },
  spendStepUp: ReleaseControlStepUpSpend,
): Promise<ReleaseOwnerRevokeOutcome> {
  if (
    !UUID.test(input.revokerId) ||
    !UUID.test(input.grantId) ||
    !UUID.test(input.intentId) ||
    typeof input.reason !== 'string' ||
    input.reason.trim().length === 0 ||
    input.reason.length > 500
  )
    return { ok: false, reason: 'INVALID_INPUT' };
  const digest = roleGrantDigest('release_owner_grant.revoke', {
    grant_id: input.grantId,
    reason: input.reason,
    revoked_by: input.revokerId,
  });
  const binding = releaseOwnerActBinding('revoke', {
    actorId: input.revokerId,
    subject: input.grantId,
    reason: input.reason,
    intentId: input.intentId,
  });
  return prisma.$transaction(async (raw) => {
    const tx: ReleaseOwnerTx = raw;
    await lockPlatformGrants(tx);
    const prior = await tx.platform_grant_revocations.findFirst({
      where: { intent_id: input.intentId },
      select: { id: true, grant_id: true, request_digest: true },
    });
    if (prior)
      return prior.grant_id === input.grantId && prior.request_digest === digest
        ? ({ ok: true, revocationId: prior.id, replayed: true } as const)
        : ({ ok: false, reason: 'INTENT_CONFLICT' } as const);
    const grant = await tx.access_grants.findFirst({
      where: {
        id: input.grantId,
        tenant_id: null,
        organization_id: null,
        scope_kind: 'PLATFORM',
        role: RELEASE_OWNER_ROLE,
      },
      select: { id: true, principal_id: true },
    });
    if (!grant) return { ok: false, reason: 'GRANT_NOT_FOUND' } as const;
    if (grant.principal_id === input.revokerId)
      return { ok: false, reason: 'SELF_REVOCATION_REFUSED' } as const;
    if (!(await spendStepUp(raw, binding)))
      return { ok: false, reason: 'STEP_UP_REQUIRED' } as const;
    const now = input.now ?? new Date();
    const revoker = await liveReleaseOwnerGrantRead(tx, {
      principalId: input.revokerId,
      now,
    });
    const revokerOperator = await platformOperatorAuthorityRead(tx, {
      principalId: input.revokerId,
      now,
    });
    if (!revoker.complete || !revokerOperator.complete)
      return { ok: false, reason: 'GRANT_READ_INCOMPLETE' } as const;
    if (revoker.rows.length === 0 || revokerOperator.rows.length === 0)
      return { ok: false, reason: 'REVOKER_NOT_RELEASE_OWNER' } as const;
    const already = await tx.platform_grant_revocations.findFirst({
      where: { grant_id: grant.id },
      select: { id: true },
    });
    if (already) return { ok: false, reason: 'ALREADY_REVOKED' } as const;
    // The last live release owner is never revoked: the revoker must be a
    // live release owner other than the target, so one always remains. Under
    // the lock, two owners revoking each other cannot both pass this check.
    const fact = await tx.platform_grant_revocations.create({
      data: {
        grant_id: grant.id,
        revoked_by: input.revokerId,
        revoked_at: now,
        intent_id: input.intentId,
        request_digest: digest,
        reason: input.reason,
      },
      select: { id: true },
    });
    // The revoked owner's release-control step-ups end in the same transaction.
    await tx.session_elevations?.updateMany({
      where: {
        tenant_id: null,
        user_id: grant.principal_id,
        purpose: 'PLATFORM_RELEASE_CONTROL',
        revoked_at: null,
      },
      data: { revoked_at: now },
    });
    await writeControlAudit(tx, {
      action: 'access.release_owner_grant.revoked',
      resource_type: 'access_grant',
      resource_id: grant.id,
      outcome_code: 'REVOKED',
      actor_id: input.revokerId,
      details: { reason_digest: sha256(input.reason) },
    });
    return { ok: true, revocationId: fact.id, replayed: false } as const;
  });
}
