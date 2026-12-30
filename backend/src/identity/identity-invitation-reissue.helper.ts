import { Prisma } from '@prisma/client';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  invitationExpiresAt,
  requireIdentityCeremonyConfig,
} from './identity-ceremony.config';
import {
  writePendingInvitation,
  type InvitationIssueContext,
} from './identity-invitation-issue.helper';
import {
  assertInvitationQuota,
  invitationNotIssued,
} from './identity-invitation-issue-policy.helper';
import { requireGuardianInvitationBinding } from './identity-invitation-guardian-binding.helper';
import {
  REVOKE_LOCK_NAMESPACE,
  revokeInvitationInTx,
} from './identity-invitation-revoke.helper';
import { issueInvitationToken } from './identity-invitation-token.helper';
import { relationshipRequestDigest } from './learner-relationship-write.helper';
import { invitationSetupUrl } from './invitation-setup-link-delivery.adapter';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import type {
  IdentityInvitationIssuedWithLinkDto,
  IdentityInvitationReissueDto,
} from './dto/identity-invitation.dto';

export interface InvitationReissueDeps {
  prisma: Pick<PrismaService, '$transaction'>;
  ports: InvitationPolicyPorts;
  /** Validated https portal origin; without it nothing is revoked (INV-SEC-221). */
  linkOrigin: string | null;
  /** Re-runs the guardian release purpose and capability for a guardian row. */
  authorizeGuardian: () => void;
}

const reusedIntent = () =>
  new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'This intent was already used for a different request',
  );

const view = (row: {
  id: string;
  state: string;
  expires_at: Date;
  version: number;
}) => ({
  id: row.id,
  state: row.state,
  expires_at: row.expires_at.toISOString(),
  version: row.version,
});

/**
 * INV-SEC-221 (owner ruling O10, email off): a lost 201 response leaves a
 * pending invitation whose link nobody holds. Reissue revokes that row and
 * issues its replacement in ONE transaction under the revoke intent's natural
 * key lock: compare-and-set on the version, the issuer's ceiling and separation
 * of duty, the guardian gates for a guardian row, and the hourly quota are all
 * re-run before anything is written, and the replacement copies the contact
 * digest, ceiling, purpose, relationship and school of the revoked row (no
 * plaintext address exists). The link is returned once; a replay of the intent
 * answers the replacement without it.
 */
export async function reissueIdentityInvitation(
  deps: InvitationReissueDeps,
  ctx: InvitationIssueContext,
  invitationId: string,
  body: IdentityInvitationReissueDto,
): Promise<IdentityInvitationIssuedWithLinkDto> {
  const config = requireIdentityCeremonyConfig();
  // No origin, no link: refuse before the revoke so no row is lost unseen.
  if (!deps.linkOrigin) throw invitationNotIssued();
  const origin = deps.linkOrigin;
  return withNaturalKeyLock(
    deps.prisma,
    REVOKE_LOCK_NAMESPACE,
    [ctx.tenantId, body.intent_id],
    async (tx) => {
      const revoked = await revokeInvitationInTx(
        tx,
        ctx,
        invitationId,
        body,
        deps.ports,
      );
      if (revoked.replayed) return replacementOf(tx, ctx, body.intent_id);
      const { row } = revoked;
      if (row.purpose === 'guardian') {
        deps.authorizeGuardian();
        const binding = await requireGuardianInvitationBinding(tx, {
          tenantId: ctx.tenantId,
          organizationId: row.organization_id,
          relationshipId: row.relationship_id,
          now: ctx.now,
        });
        if (binding.relationshipId !== row.relationship_id) {
          throw invitationNotIssued();
        }
      }
      const policy = {
        tenantId: ctx.tenantId,
        inviterId: ctx.actorUserId,
        organizationId: row.organization_id,
        capabilityCeilingRef: row.capability_ceiling_ref,
      };
      if (!(await deps.ports.separationOfDutyClear(policy))) {
        throw invitationNotIssued();
      }
      await assertInvitationQuota(tx, {
        tenantId: ctx.tenantId,
        inviterId: ctx.actorUserId,
        organizationId: row.organization_id,
        now: ctx.now,
      });
      const spent = await tx.identity_invitations.findFirst({
        where: {
          tenant_id: ctx.tenantId,
          issued_by: ctx.actorUserId,
          issue_intent_id: body.intent_id,
        },
        select: { id: true },
      });
      if (spent) throw reusedIntent();
      const token = issueInvitationToken();
      const created = await createReplacement(tx, ctx, {
        invitationId,
        row,
        intentId: body.intent_id,
        token,
        expiresAt: invitationExpiresAt(ctx.now, config),
      });
      return {
        ...view(created),
        setup_link: invitationSetupUrl(origin, token),
        link_shown: true,
      };
    },
  );
}

async function createReplacement(
  tx: Prisma.TransactionClient,
  ctx: InvitationIssueContext,
  input: {
    invitationId: string;
    row: {
      organization_id: string;
      capability_ceiling_ref: string;
      intended_contact_digest: string;
      purpose: string;
      relationship_id: string | null;
    };
    intentId: string;
    token: string;
    expiresAt: Date;
  },
) {
  const { row } = input;
  try {
    // Re-read AFTER revoke's successful CAS acquired the predecessor row lock.
    // A setup claim reserved between the earlier read and that CAS must not
    // be lost from the replacement lineage; a later reservation sees revoked.
    const claim = await tx.identity_invitations.findFirst({
      where: {
        id: input.invitationId,
        tenant_id: ctx.tenantId,
        organization_id: row.organization_id,
      },
      select: { setup_claim_subject_id: true, setup_claimed_at: true },
    });
    if (!claim) throw invitationNotIssued();
    const created = await writePendingInvitation(
      tx,
      ctx,
      {
        intent_id: input.intentId,
        organization_id: row.organization_id,
        capability_ceiling_ref: row.capability_ceiling_ref,
        purpose: row.purpose === 'guardian' ? 'guardian' : 'staff',
        relationship_id: row.relationship_id ?? undefined,
      },
      {
        token: input.token,
        expiresAt: input.expiresAt,
        digest: relationshipRequestDigest(
          'invitation.reissue',
          ctx.actorUserId,
          {
            replaces: input.invitationId,
            organization_id: row.organization_id,
            capability_ceiling_ref: row.capability_ceiling_ref,
            purpose: row.purpose,
            relationship_id: row.relationship_id,
          },
        ),
        relationshipId: row.relationship_id,
        contactDigest: row.intended_contact_digest,
        setupClaim: {
          subjectId: claim.setup_claim_subject_id ?? null,
          claimedAt: claim.setup_claimed_at ?? null,
          predecessorId: input.invitationId,
        },
      },
    );
    await tx.audit_logs.create({
      data: {
        tenant_id: ctx.tenantId,
        user_id: ctx.actorUserId,
        action: 'identity.invitation.reissued',
        resource_type: 'identity_invitation',
        resource_id: created.id,
        school_id: row.organization_id,
        status: 'success',
        changes: { replaced_invitation_id: input.invitationId },
      },
    });
    return created;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw invitationNotIssued();
    }
    throw error;
  }
}

/** A replay of the intent: the replacement it created, never its link. */
async function replacementOf(
  tx: Prisma.TransactionClient,
  ctx: InvitationIssueContext,
  intentId: string,
): Promise<IdentityInvitationIssuedWithLinkDto> {
  const next = await tx.identity_invitations.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      issued_by: ctx.actorUserId,
      issue_intent_id: intentId,
    },
    select: { id: true, state: true, expires_at: true, version: true },
  });
  if (!next) {
    throw new DomainException(
      ErrorCode.IDENTITY_INVITATION_CONFLICT,
      'The invitation changed since it was read. Reload and try again.',
    );
  }
  return { ...view(next), link_shown: false };
}
