import { Prisma, type PrismaClient } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import type { InvitationIssueContext } from './identity-invitation-issue.helper';
import {
  UNCONFIGURED_INVITATION_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';
import type {
  IdentityInvitationIssuedDto,
  IdentityInvitationRevokeDto,
} from './dto/identity-invitation.dto';

const reused = () =>
  new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'This intent was already used for a different request',
  );

/** G4.3: `identity_invitations_revoke_intent_key` refused a second binding. */
function isRevokeIntentTaken(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

const changed = () =>
  new DomainException(
    ErrorCode.IDENTITY_INVITATION_CONFLICT,
    'The invitation changed since it was read. Reload and try again.',
  );

/**
 * BP-INVITATION-REVOKE-001: revoke one pending invitation (compare-and-set,
 * audited in the same transaction), ZERO_OR_ONE per revoke intent.
 *
 * G4.3 / INV-CONC-001 / INV-CONC-008: a transaction lock on (tenant, intent)
 * orders same-intent contenders: the waiter reads only after the winner
 * commits, so a concurrent retry replays the first outcome instead of losing
 * the CAS, and an intent already spent on ANOTHER invitation is refused as a
 * reused key instead of revoking a second invitation. The partial unique index
 * `identity_invitations_revoke_intent_key` (migration 20261128170000) makes the
 * database the arbiter for any writer that skips the lock: its violation is
 * the same reused-key refusal, and the transaction writes nothing.
 */
export function revokeIdentityInvitation(
  prisma: Pick<PrismaClient, '$transaction'>,
  ctx: InvitationIssueContext,
  invitationId: string,
  body: IdentityInvitationRevokeDto,
  ports: Pick<
    InvitationPolicyPorts,
    'withinInviterCeiling'
  > = UNCONFIGURED_INVITATION_PORTS,
): Promise<IdentityInvitationIssuedDto> {
  return withNaturalKeyLock(
    prisma,
    REVOKE_LOCK_NAMESPACE,
    [ctx.tenantId, body.intent_id],
    async (tx) =>
      (await revokeInvitationInTx(tx, ctx, invitationId, body, ports)).view,
  );
}

/** The natural-key lock namespace of one revoke intent (reissue shares it). */
export const REVOKE_LOCK_NAMESPACE = 'identity-invitation-revoke';

/** What the revoke decided, with the facts a reissue copies from the row. */
export interface RevokeOutcome {
  view: IdentityInvitationIssuedDto;
  /** True when this intent had already revoked the row (a replay). */
  replayed: boolean;
  row: {
    organization_id: string;
    capability_ceiling_ref: string;
    intended_contact_digest: string;
    purpose: string;
    relationship_id: string | null;
  };
}

/**
 * The revoke itself, inside the caller's transaction and under the caller's
 * natural-key lock on (tenant, intent). Shared by the revoke route and by
 * reissue, which revokes and issues in one transaction.
 */
export async function revokeInvitationInTx(
  tx: Prisma.TransactionClient,
  ctx: InvitationIssueContext,
  invitationId: string,
  body: IdentityInvitationRevokeDto,
  ports: Pick<InvitationPolicyPorts, 'withinInviterCeiling'>,
): Promise<RevokeOutcome> {
  const row = await tx.identity_invitations.findFirst({
    where: {
      id: invitationId,
      tenant_id: ctx.tenantId,
      ...requiredOrganizationRecordScopeWhere(ctx.scope),
    },
    select: {
      id: true,
      organization_id: true,
      capability_ceiling_ref: true,
      state: true,
      expires_at: true,
      version: true,
      revoke_intent_id: true,
      intended_contact_digest: true,
      purpose: true,
      relationship_id: true,
    },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Invitation not found.',
    );
  }
  // FR-011: the current actor must be able to issue this exact ceiling
  // at this school, including on replay. Scope alone is not delegation.
  if (
    !(await ports.withinInviterCeiling(
      {
        tenantId: ctx.tenantId,
        inviterId: ctx.actorUserId,
        organizationId: row.organization_id,
        capabilityCeilingRef: row.capability_ceiling_ref,
      },
      tx,
    ))
  ) {
    throw new ForbiddenException('This action is not permitted.');
  }
  // Resolve and authorize the target before exposing intent reuse.
  const spent = await tx.identity_invitations.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      revoke_intent_id: body.intent_id,
      NOT: { id: invitationId },
    },
    select: { id: true },
  });
  if (spent) throw reused();
  const view = (state: string, version: number) => ({
    id: row.id,
    state,
    expires_at: row.expires_at.toISOString(),
    version,
  });
  // ZERO_OR_ONE: the same revoke intent returns its first outcome.
  const copied = {
    organization_id: row.organization_id,
    capability_ceiling_ref: row.capability_ceiling_ref,
    intended_contact_digest: row.intended_contact_digest,
    purpose: row.purpose,
    relationship_id: row.relationship_id,
  };
  if (row.revoke_intent_id === body.intent_id)
    return {
      view: view(row.state, row.version),
      replayed: true,
      row: copied,
    };
  if (row.state !== 'pending' || row.version !== body.expected_version) {
    throw changed();
  }
  const next = row.version + 1;
  const updated = await tx.identity_invitations
    .updateMany({
      where: {
        id: row.id,
        tenant_id: ctx.tenantId,
        state: 'pending',
        version: row.version,
      },
      data: {
        state: 'revoked',
        revoked_at: ctx.now,
        revoked_by: ctx.actorUserId,
        revoke_intent_id: body.intent_id,
        version: next,
        updated_at: ctx.now,
      },
    })
    .catch((error: unknown) => {
      throw isRevokeIntentTaken(error) ? reused() : error;
    });
  if (updated.count !== 1) throw changed();
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: ctx.tenantId,
      user_id: ctx.actorUserId,
      action: 'identity.invitation.revoked',
      resource_type: 'identity_invitation',
      resource_id: row.id,
      school_id: row.organization_id,
      status: 'success',
      changes: { version: next },
    },
  });
  return { view: view('revoked', next), replayed: false, row: copied };
}
