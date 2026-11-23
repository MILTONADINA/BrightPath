import type { PrismaService } from '../prisma/prisma.service';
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
import { ensureAcceptedInviteeMirror } from './identity-invitation-accept-user-mirror.helper';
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
 * in the same transaction through the grant port (OWNER-GRANT-001 role-grant
 * template); a ceiling naming no first-school role, or a refused grant rule,
 * writes nothing and the whole acceptance rolls back.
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
  if (reason) return refuse(reason);
  if (!inviterStillAuthorized) return refuse('inviter_narrowed');

  const outcome = await deps.prisma
    .$transaction(async (tx) => {
      if (!(await tenantAcceptsInvitations(tx, row.tenant_id, session.now))) {
        return { unavailable: true as const };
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
        const bound = await tx.profiles.updateMany({
          where: {
            id: session.subjectId,
            OR: [{ tenant_id: null }, { tenant_id: row.tenant_id }],
          },
          data: { tenant_id: row.tenant_id, updated_at: session.now },
        });
        if (bound.count !== 1) throw new TenantMembershipLost();
      }
      const grantId = await deps.ports.grantOnAcceptance(tx, {
        tenantId: row.tenant_id,
        organizationId: row.organization_id,
        subjectId: session.subjectId,
        capabilityCeilingRef: row.capability_ceiling_ref,
        inviterId: row.issued_by,
        invitationId: row.id,
      });
      // No grant for this ceiling (unknown role or a refused grant rule): roll
      // the consumption back, never a bare accept.
      if (!grantId) throw operationDisabled();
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
      throw error;
    });
  if ('wrongTenant' in outcome) return refuse('wrong_tenant');
  if ('unavailable' in outcome) return refuse('inviter_narrowed');
  if (outcome.lost) return refuse('consumed');
  return { invitation_id: row.id, grant_id: outcome.grantId };
}
