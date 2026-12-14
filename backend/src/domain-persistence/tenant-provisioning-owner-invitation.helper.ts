import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  invitationExpiresAt,
  type IdentityCeremonyConfig,
} from '../identity/identity-ceremony.config';
import { assertInvitationQuota } from '../identity/identity-invitation-issue-policy.helper';
import {
  invitationIssueDigest,
  withdrawUndelivered,
  writePendingInvitation,
} from '../identity/identity-invitation-issue.helper';
import {
  digestInvitationContact,
  issueInvitationToken,
} from '../identity/identity-invitation-token.helper';
import type { InvitationPolicyPorts } from '../identity/identity-invitation.ports';
import { PLATFORM_INVITED_CEILING_REF } from '../identity/platform-administrator-invitation.helper';
import type { IdentityInvitationIssueDto } from '../identity/dto/identity-invitation.dto';

/**
 * BP-TENANT-PROVISION-001 under OWNER-INVITE-001 (CTO decision 2026-11-28,
 * option 2): provisioning issues ONE pending bootstrap-owner invitation
 * through the existing invitation mechanism (hashed single-use token, expiry
 * from the validated ceremony configuration, O-21-1 budgets, the same row and
 * audit write). The owner's provider subject is bound only when that
 * invitation is accepted (acceptIdentityInvitation); until then the tenant has
 * no principal and no grant. The bootstrap owner is the first school
 * administrator of the leaf, the only role the platform operator may grant
 * (OWNER-GRANT-001 ROLE_GRANTORS).
 */
export const BOOTSTRAP_OWNER_CEILING_REF = PLATFORM_INVITED_CEILING_REF;

/**
 * What the intent binds instead of a provider subject: a keyed digest of the
 * invited owner contact. Stored in provider_subject_hash (historical column
 * name), so a second live intent for the same owner contact is still refused
 * by the subject index and a swapped contact under one intent is a conflict.
 */
export function bootstrapOwnerHash(contactEmail: string): string {
  return createHash('sha256')
    .update(
      `bootstrap-owner-contact:v1:${digestInvitationContact(contactEmail)}`,
    )
    .digest('hex');
}

export interface OwnerInvitationInput {
  tenantId: string;
  organizationId: string;
  operatorId: string;
  intentId: string;
  contactEmail: string;
  now: Date;
  config: IdentityCeremonyConfig;
}

export interface WrittenOwnerInvitation {
  invitationId: string;
  token: string;
  expiresAt: Date;
}

function ownerInvitationBody(
  input: OwnerInvitationInput,
): IdentityInvitationIssueDto {
  return {
    intent_id: input.intentId,
    organization_id: input.organizationId,
    contact_email: input.contactEmail,
    capability_ceiling_ref: BOOTSTRAP_OWNER_CEILING_REF,
  };
}

/**
 * Inside the provisioning transaction, after the leaf exists: the operator
 * must still be a grantor of the ceiling (live PLATFORM grant), the budgets
 * must allow it, then the pending row and its audit fact are written.
 */
export async function writeOwnerInvitation(
  tx: Prisma.TransactionClient,
  ports: InvitationPolicyPorts,
  input: OwnerInvitationInput,
): Promise<WrittenOwnerInvitation> {
  const policy = {
    tenantId: input.tenantId,
    inviterId: input.operatorId,
    organizationId: input.organizationId,
    capabilityCeilingRef: BOOTSTRAP_OWNER_CEILING_REF,
  };
  if (!(await ports.withinInviterCeiling(policy, tx))) {
    throw new DomainException(
      ErrorCode.ACCESS_AUTHORITY_DENIED,
      'Not permitted',
    );
  }
  await assertInvitationQuota(tx, {
    tenantId: input.tenantId,
    inviterId: input.operatorId,
    organizationId: input.organizationId,
    now: input.now,
  });
  const body = ownerInvitationBody(input);
  const token = issueInvitationToken();
  const expiresAt = invitationExpiresAt(input.now, input.config);
  const row = await writePendingInvitation(
    tx,
    { tenantId: input.tenantId, actorUserId: input.operatorId },
    body,
    {
      token,
      expiresAt,
      digest: invitationIssueDigest(input.operatorId, body),
      relationshipId: null,
    },
  );
  return { invitationId: row.id, token, expiresAt };
}

/**
 * After commit: the one notification, through the bound delivery port. A
 * failed delivery withdraws the pending invitation (FR-020) so it never
 * lingers; the operator recovers by revoke and re-issue (OWNER-INVITE-001).
 */
export async function deliverOwnerInvitation(
  prisma: Pick<PrismaService, '$transaction'>,
  ports: InvitationPolicyPorts,
  input: Pick<
    OwnerInvitationInput,
    'tenantId' | 'organizationId' | 'operatorId' | 'contactEmail'
  >,
  written: WrittenOwnerInvitation,
): Promise<'sent' | 'failed'> {
  // INV-SEC-219: the provisioning response carries no link, so an in-app port
  // (no effect, 'sent' only means a link can be shown) would report a delivery
  // that never happened. Withdraw instead; the operator issues the first
  // administrator invitation through the platform route, whose response carries
  // the one-time link (INV-SEC-218).
  const delivered = ports.inApp
    ? 'failed'
    : await ports.deliver({
        tenantId: input.tenantId,
        organizationId: input.organizationId,
        invitationId: written.invitationId,
        contactEmail: input.contactEmail,
        token: written.token,
        expiresAt: written.expiresAt,
      });
  if (delivered !== 'sent') {
    await withdrawUndelivered(
      prisma,
      { tenantId: input.tenantId, actorUserId: input.operatorId },
      written.invitationId,
    );
  }
  return delivered;
}

/** Owner state the operator's provisioning views show; never a secret. */
export type BootstrapOwnerState =
  'INVITED_NOT_ACCEPTED' | 'ACCEPTED' | 'INVITATION_UNUSABLE';

export interface BootstrapOwnerView {
  owner_state: BootstrapOwnerState | null;
  owner_invitation_expires_at: string | null;
}

/**
 * The bootstrap-owner invitation of a committed intent, looked up by its
 * server-held keys: the intent's own tenant, the provisioning intent id as the
 * invitation's issue intent, and the bootstrap-owner ceiling.
 */
export async function bootstrapOwnerView(
  db: Pick<PrismaService, 'identity_invitations'>,
  intent: { tenant_id: string | null },
  intentId: string,
  now: Date,
): Promise<BootstrapOwnerView> {
  if (!intent.tenant_id) {
    return { owner_state: null, owner_invitation_expires_at: null };
  }
  const row = await db.identity_invitations.findFirst({
    where: {
      tenant_id: intent.tenant_id,
      issue_intent_id: intentId,
      capability_ceiling_ref: BOOTSTRAP_OWNER_CEILING_REF,
    },
    select: { state: true, expires_at: true },
  });
  if (!row) return { owner_state: null, owner_invitation_expires_at: null };
  return {
    owner_state: ownerState(row, now),
    owner_invitation_expires_at: row.expires_at.toISOString(),
  };
}

function ownerState(
  row: { state: string; expires_at: Date },
  now: Date,
): BootstrapOwnerState {
  if (row.state === 'consumed') return 'ACCEPTED';
  const live =
    row.state === 'pending' && row.expires_at.getTime() > now.getTime();
  return live ? 'INVITED_NOT_ACCEPTED' : 'INVITATION_UNUSABLE';
}
