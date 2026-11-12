import type { PrismaService } from '../prisma/prisma.service';
import { operationDisabled } from './identity-requirement-gate';
import {
  refuseInvitation,
  type InvitationRefusalReason,
} from './identity-invitation-refusal.helper';
import {
  invitationTokenDigestCandidates,
  matchesInvitationContactDigest,
} from './identity-invitation-token.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import type { IdentityInvitationAcceptDto } from './dto/identity-invitation.dto';

/**
 * US-21.3 / FR-019 / FR-026: accept one still-current pending invitation once.
 *
 * The hash-bound secret is the only lookup key. Expiry, revocation, replay,
 * wrong subject, wrong tenant and a narrowed inviter all end in the one
 * generic refusal (reason class only in the internal audit label). The
 * consumption is a compare-and-set on (state = pending, version), so of a
 * concurrent acceptance and revocation exactly one wins. The grant is written
 * in the same transaction through the grant port; while OWNER-GRANT-001 is
 * undecided that port writes nothing and the whole acceptance rolls back.
 */
export interface InvitationAcceptSession {
  /** Verified provider subject from the session (never from the body). */
  subjectId: string;
  /** Tenant the session is bound to. */
  tenantId: string | null;
  /** Verified email of the session subject, if the provider supplied one. */
  verifiedEmail: string | null;
  now: Date;
}

export interface InvitationAcceptDeps {
  prisma: PrismaService;
  ports: InvitationPolicyPorts;
}

interface PendingRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  state: string;
  expires_at: Date;
  issued_by: string;
  intended_contact_digest: string;
  capability_ceiling_ref: string;
  consumed_by_subject: string | null;
  version: number;
}

/** Ordered checks; the first failing one names the internal reason class. */
export function acceptanceRefusalReason(
  row: PendingRow,
  session: InvitationAcceptSession,
): InvitationRefusalReason | null {
  if (row.state === 'consumed') {
    return row.consumed_by_subject === session.subjectId ? 'replayed' : 'consumed';
  }
  if (row.state !== 'pending') return 'revoked';
  if (row.expires_at.getTime() <= session.now.getTime()) return 'expired';
  if (session.tenantId !== null && session.tenantId !== row.tenant_id) {
    return 'wrong_tenant';
  }
  if (
    !session.verifiedEmail ||
    !matchesInvitationContactDigest(row.intended_contact_digest, session.verifiedEmail)
  ) {
    return 'wrong_subject';
  }
  return null;
}

export async function acceptIdentityInvitation(
  deps: InvitationAcceptDeps,
  session: InvitationAcceptSession,
  body: IdentityInvitationAcceptDto,
): Promise<{ invitation_id: string; grant_id: string }> {
  // FR-005 overlap: the purpose-key digest first; the legacy raw-root digest
  // is a candidate only while PURPOSE_KEY_LEGACY_DIGEST_UNTIL is open.
  const row = await findPendingByToken(deps, body.token);
  if (!row) {
    return refuseInvitation(deps.prisma, { tenantId: null, invitationId: null, reason: 'unknown_token' });
  }
  const refuse = (reason: InvitationRefusalReason) =>
    refuseInvitation(deps.prisma, { tenantId: row.tenant_id, invitationId: row.id, reason });
  const reason = acceptanceRefusalReason(row, session);
  if (reason) return refuse(reason);
  const inviterStillAuthorized = await deps.ports.withinInviterCeiling({
    tenantId: row.tenant_id,
    inviterId: row.issued_by,
    organizationId: row.organization_id,
    capabilityCeilingRef: row.capability_ceiling_ref,
  });
  if (!inviterStillAuthorized) return refuse('inviter_narrowed');

  const outcome = await deps.prisma.$transaction(async (tx) => {
    const consumed = await tx.identity_invitations.updateMany({
      where: { id: row.id, tenant_id: row.tenant_id, state: 'pending', version: row.version },
      data: {
        state: 'consumed',
        consumed_at: session.now,
        consumed_by_subject: session.subjectId,
        accept_intent_id: body.intent_id,
        version: row.version + 1,
        updated_at: session.now,
      },
    });
    if (consumed.count !== 1) return { lost: true as const };
    const grantId = await deps.ports.grantOnAcceptance(tx, {
      tenantId: row.tenant_id,
      organizationId: row.organization_id,
      subjectId: session.subjectId,
      capabilityCeilingRef: row.capability_ceiling_ref,
    });
    // No decided grant template: roll the consumption back, never a bare accept.
    if (!grantId) throw operationDisabled();
    await tx.audit_logs.create({
      data: {
        tenant_id: row.tenant_id,
        user_id: session.subjectId,
        action: 'identity.invitation.accepted',
        resource_type: 'identity_invitation',
        resource_id: row.id,
        school_id: row.organization_id,
        status: 'success',
        changes: { version: row.version + 1 },
      },
    });
    return { lost: false as const, grantId };
  });
  if (outcome.lost) return refuse('consumed');
  return { invitation_id: row.id, grant_id: outcome.grantId };
}

async function findPendingByToken(
  deps: InvitationAcceptDeps,
  token: string,
): Promise<PendingRow | null> {
  for (const tokenHash of invitationTokenDigestCandidates(token)) {
    const row = await findPendingByTokenHash(deps, tokenHash);
    if (row) return row;
  }
  return null;
}

async function findPendingByTokenHash(
  deps: InvitationAcceptDeps,
  tokenHash: string,
): Promise<PendingRow | null> {
  return (await deps.prisma.identity_invitations.findUnique({
    where: { token_hash: tokenHash },
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      state: true,
      expires_at: true,
      issued_by: true,
      intended_contact_digest: true,
      capability_ceiling_ref: true,
      consumed_by_subject: true,
      version: true,
    },
  })) as PendingRow | null;
}
