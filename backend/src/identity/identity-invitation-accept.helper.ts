import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { invitationAlreadyAcceptedByCaller } from './identity-invitation-replay.helper';
import { declareProfileTenantBinding } from '../common/profile-tenant-binding.helper';
import { readConfirmedProviderEmail } from '../auth/confirmed-provider-email.helper';
import { operationDisabled } from './identity-requirement-gate';
import {
  refuseInvitation,
  type InvitationRefusalReason,
} from './identity-invitation-refusal.helper';
import {
  digestInvitationContact,
  hashInvitationToken,
} from './identity-invitation-token.helper';
import { tenantAcceptsInvitations } from './identity-invitation-tenant-open.helper';
import { lockAndAssertNotPlatformAccount } from '../auth/role-grants/platform-account-refusal.helper';
import { ensureAcceptedInviteeMirror } from './identity-invitation-accept-user-mirror.helper';
import { bindGuardianInvitationParty } from './identity-invitation-guardian-binding.helper';
import { recordBootstrapOwner } from './identity-invitation-owner-record.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import type { IdentityInvitationAcceptDto } from './dto/identity-invitation.dto';

/**
 * US-21.3 / FR-019 / FR-026: accept one still-current pending invitation once.
 *
 * Only the consuming school-grant holder learns ALREADY_ACCEPTED on replay.
 * Other refusals stay generic; a consumption/revocation CAS has one winner.
 * The grant is written atomically through the grant port (OWNER-GRANT-001 role-grant
 * template); a ceiling naming no first-school role, or a refused grant rule,
 * writes nothing and the whole acceptance rolls back.
 *
 * P3 matrix G-10: a guardian invitation grants no role. It binds the accepting
 * subject to the relationship's unbound guardian party in the same
 * transaction (PRINCIPAL-BIND-001) and writes nothing else; a relationship
 * that is no longer live, or a party already bound, refuses and rolls back.
 */
export interface InvitationAcceptSession {
  /** Verified provider subject from the session (never from the body). */
  subjectId: string;
  /** Tenant the session is bound to. */
  tenantId: string | null;
  /**
   * The token's email claim: a hint only (AUTH-004). Acceptance re-reads the
   * provider-confirmed address for the subject inside its transaction.
   */
  verifiedEmail: string | null;
  now: Date;
}

export interface InvitationAcceptDeps {
  prisma: PrismaService;
  ports: InvitationPolicyPorts;
  /**
   * P3 G-10: true only while the guardian purpose row is admitted. A guardian
   * invitation whose purpose is no longer admitted refuses like any other
   * unusable invitation; it is evaluated for every resolved row so the lookup
   * work does not depend on the purpose.
   */
  guardianPurposeAdmitted?: () => boolean;
  /**
   * FR-026: minimum elapsed time of every refusal, measured from before the
   * token-hash lookup. Defaults to INVITATION_REFUSAL_FLOOR_MS; tests inject a
   * smaller value. Never read from the environment or the request.
   */
  refusalFloorMs?: number;
  /** Monotonic clock in milliseconds; injectable for tests. */
  monotonicNow?: () => number;
}

/**
 * FR-026 response-time floor for refusals. The unknown-token path writes no
 * tenant-scoped fact (audit_logs.tenant_id is NOT NULL) and the lost
 * compare-and-set path runs one transaction, so the work is equal by
 * construction everywhere else and padded up to this floor for those two.
 * Engineering value chosen above the expected lookup + ceiling read + audit
 * write latency; LB-33 staging measurements recalibrate it.
 */
export const INVITATION_REFUSAL_FLOOR_MS = 250;

function defaultMonotonicNow(): number {
  return globalThis.performance.now();
}

async function padToFloor(
  startedAt: number,
  floorMs: number,
  now: () => number,
): Promise<void> {
  // A timer may fire up to ~1 ms early against the monotonic clock (libuv
  // rounds and caches loop time), which would let a refusal finish below the
  // floor (FR-026). Re-check and wait out the remainder; bounded so a clock
  // that does not advance can never spin.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const remaining = floorMs - (now() - startedAt);
    if (remaining <= 0) return;
    await new Promise<void>((resolve) =>
      setTimeout(resolve, Math.ceil(remaining)),
    );
  }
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
  purpose: string;
  relationship_id: string | null;
  consumed_by_subject: string | null;
  version: number;
}

/**
 * Ordered checks; the first failing one names the internal reason class.
 * FR-026: every check (including the contact digest) is evaluated for every
 * row before the first failure is chosen, so the computation does not end
 * earlier for one reason than for another.
 */
export function acceptanceRefusalReason(
  row: PendingRow,
  session: InvitationAcceptSession,
): InvitationRefusalReason | null {
  const consumed = row.state === 'consumed';
  const replayed = consumed && row.consumed_by_subject === session.subjectId;
  const notPending = row.state !== 'pending';
  const expired = row.expires_at.getTime() <= session.now.getTime();
  const wrongTenant =
    session.tenantId !== null && session.tenantId !== row.tenant_id;
  const sessionDigest = session.verifiedEmail
    ? digestInvitationContact(session.verifiedEmail)
    : null;
  const wrongSubject =
    sessionDigest === null || sessionDigest !== row.intended_contact_digest;
  if (consumed) return replayed ? 'replayed' : 'consumed';
  if (notPending) return 'revoked';
  if (expired) return 'expired';
  if (wrongTenant) return 'wrong_tenant';
  if (wrongSubject) return 'wrong_subject';
  return null;
}

/** Rolls the acceptance transaction back when the tenant bind loses a race. */
class TenantMembershipLost extends Error {}

/**
 * Rolls the acceptance back when the guardian relationship is no longer live
 * ('not_live') or its party was bound by another acceptance ('already_bound').
 */
class GuardianBindingLost extends Error {
  constructor(readonly cause: 'not_live' | 'already_bound') {
    super(cause);
  }
}

export async function acceptIdentityInvitation(
  deps: InvitationAcceptDeps,
  session: InvitationAcceptSession,
  body: IdentityInvitationAcceptDto,
): Promise<{ invitation_id: string; grant_id: string }> {
  const now = deps.monotonicNow ?? defaultMonotonicNow;
  const floorMs = deps.refusalFloorMs ?? INVITATION_REFUSAL_FLOOR_MS;
  // FR-026: the clock starts before the lookup; no path returns before it.
  const startedAt = now();
  const refuseWith = async (args: {
    tenantId: string | null;
    invitationId: string | null;
    reason: InvitationRefusalReason;
  }): Promise<never> => {
    try {
      return await refuseInvitation(deps.prisma, args);
    } finally {
      await padToFloor(startedAt, floorMs, now);
    }
  };
  const row: PendingRow | null =
    await deps.prisma.identity_invitations.findUnique({
      where: { token_hash: hashInvitationToken(body.token) },
      select: {
        id: true,
        tenant_id: true,
        organization_id: true,
        state: true,
        expires_at: true,
        issued_by: true,
        intended_contact_digest: true,
        capability_ceiling_ref: true,
        purpose: true,
        relationship_id: true,
        consumed_by_subject: true,
        version: true,
      },
    });
  if (!row) {
    return refuseWith({
      tenantId: null,
      invitationId: null,
      reason: 'unknown_token',
    });
  }
  const refuse = (reason: InvitationRefusalReason) =>
    refuseWith({ tenantId: row.tenant_id, invitationId: row.id, reason });
  // FR-026: the inviter-ceiling read runs for every resolved row, whatever
  // the earlier checks found, so a resolved refusal always does the same
  // lookup, the same ceiling read and the same audit write.
  const reason = acceptanceRefusalReason(row, session);
  // P3 G-10: evaluated for every resolved row so a guardian refusal does no
  // more or less work than a staff one. The gate never throws outward here.
  const guardianAdmitted = deps.guardianPurposeAdmitted?.() ?? false;
  // A failing ceiling read fails closed into the generic refusal instead of
  // a distinguishable 500.
  const inviterStillAuthorized = await deps.ports
    .withinInviterCeiling({
      tenantId: row.tenant_id,
      inviterId: row.issued_by,
      organizationId: row.organization_id,
      capabilityCeilingRef: row.capability_ceiling_ref,
    })
    .catch(() => false);
  if (reason) {
    const alreadyAccepted =
      reason === 'replayed' &&
      (await invitationAlreadyAcceptedByCaller(deps.prisma, row, session));
    try {
      return await refuse(reason);
    } catch (error) {
      if (alreadyAccepted) {
        throw new DomainException(
          ErrorCode.IDENTITY_INVITATION_ALREADY_ACCEPTED,
          'You have already accepted this invitation.',
        );
      }
      throw error;
    }
  }
  if (!inviterStillAuthorized) return refuse('inviter_narrowed');
  // A withdrawn guardian release row makes the invitation unusable: the same
  // generic refusal, labelled 'revoked' internally (the authority is gone).
  if (row.purpose === 'guardian' && !guardianAdmitted) return refuse('revoked');

  const outcome = await deps.prisma
    .$transaction(async (tx) => {
      // INV-AUTHZ-356: the caller is locked and read before any write; the
      // throw rolls the transaction back.
      await lockAndAssertNotPlatformAccount(tx, session.subjectId);
      if (!(await tenantAcceptsInvitations(tx, row.tenant_id, session.now))) {
        return { unavailable: true as const };
      }
      // AUTH-004: the claim proves nothing about the mailbox. The provider's
      // confirmed address for this subject must exist and match the contact.
      const confirmed = await readConfirmedProviderEmail(tx, session.subjectId);
      if (confirmed === null) return { unconfirmed: true as const };
      if (digestInvitationContact(confirmed) !== row.intended_contact_digest) {
        return { mismatch: true as const };
      }
      const consumed = await tx.identity_invitations.updateMany({
        where: {
          id: row.id,
          tenant_id: row.tenant_id,
          state: 'pending',
          version: row.version,
        },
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
      // FR-009/FR-019: a tenant-less invitee becomes a member of the
      // invitation's tenant in the same transaction as the consumption and the
      // grant, or not at all. A profile bound to another tenant meanwhile rolls
      // everything back into the generic refusal.
      if (session.tenantId === null) {
        await declareProfileTenantBinding(tx, 'invitation_accept');
        const bound = await tx.profiles.updateMany({
          where: {
            id: session.subjectId,
            OR: [{ tenant_id: null }, { tenant_id: row.tenant_id }],
          },
          data: { tenant_id: row.tenant_id, updated_at: session.now },
        });
        if (bound.count !== 1) throw new TenantMembershipLost();
      } else {
        // INV-TENANCY: the session claim is not the authority. The stored
        // profile must already belong to the invitation's tenant, or nothing
        // is granted and the generic refusal answers.
        const member = await tx.profiles.findFirst({
          where: { id: session.subjectId, tenant_id: row.tenant_id },
          select: { id: true },
        });
        if (!member) throw new TenantMembershipLost();
      }
      const isGuardian = row.purpose === 'guardian';
      // P3 G-10: a guardian invitation binds exactly one unbound guardian
      // party and issues no role grant. A relationship that is no longer live,
      // or a party already bound, rolls the consumption back.
      let grantId: string;
      if (isGuardian) {
        const binding = await bindGuardianInvitationParty(tx, {
          tenantId: row.tenant_id,
          organizationId: row.organization_id,
          relationshipId: row.relationship_id,
          subjectId: session.subjectId,
          now: session.now,
        });
        if (!binding.bound) throw new GuardianBindingLost(binding.reason);
        grantId = binding.binding.relationshipId;
      } else {
        const granted = await deps.ports.grantOnAcceptance(tx, {
          tenantId: row.tenant_id,
          organizationId: row.organization_id,
          subjectId: session.subjectId,
          capabilityCeilingRef: row.capability_ceiling_ref,
          inviterId: row.issued_by,
          invitationId: row.id,
        });
        // No grant for this ceiling (unknown role or a refused grant rule):
        // roll the consumption back, never a bare accept.
        if (!granted) throw operationDisabled();
        grantId = granted;
        // Feature 30 FR-075: the provisioned owner is recorded with the grant.
        await recordBootstrapOwner(tx, {
          tenantId: row.tenant_id,
          capabilityCeilingRef: row.capability_ceiling_ref,
          contactDigest: row.intended_contact_digest,
          ownerPersonId: session.subjectId,
          now: session.now,
        });
      }
      const auditActor = await ensureAcceptedInviteeMirror(
        tx,
        session.subjectId,
        row.tenant_id,
      );
      await tx.audit_logs.create({
        data: {
          tenant_id: row.tenant_id,
          user_id: auditActor,
          action: 'identity.invitation.accepted',
          resource_type: 'identity_invitation',
          resource_id: row.id,
          school_id: row.organization_id,
          status: 'success',
          changes: {
            version: row.version + 1,
            tenant_membership_bound: session.tenantId === null,
          },
        },
      });
      return { lost: false as const, grantId };
    })
    .catch((error: unknown) => {
      if (error instanceof TenantMembershipLost)
        return { wrongTenant: true as const };
      if (error instanceof GuardianBindingLost)
        return { guardianLost: error.cause };
      throw error;
    });
  if ('wrongTenant' in outcome) return refuse('wrong_tenant');
  if ('unavailable' in outcome) return refuse('inviter_narrowed');
  if ('unconfirmed' in outcome) return refuse('unconfirmed_contact');
  if ('mismatch' in outcome) return refuse('wrong_subject');
  if ('guardianLost' in outcome) {
    // The relationship is gone (revoked/disputed/ended/superseded) or another
    // acceptance already bound the party: one generic refusal either way.
    return refuse(outcome.guardianLost === 'not_live' ? 'revoked' : 'consumed');
  }
  if (outcome.lost) return refuse('consumed');
  return { invitation_id: row.id, grant_id: outcome.grantId };
}
