import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { invitationNotIssued } from './identity-invitation-issue-policy.helper';
import {
  isRelationshipLive,
  type RelationshipPartyType,
  type RelationshipState,
} from './learner-relationship.rules';

/**
 * P3 build step 4 (matrix row G-10): a guardian invitation is a staff
 * invitation extended with ONE existing learner_relationships row it is bound
 * to. The binding is resolved on the server with tenant, leaf-school,
 * relationship-id and guardian-purpose predicates (FR-001, ADR-006), re-checked
 * in memory (Prisma bypasses RLS), and the learner must currently belong to
 * that same leaf school (R14: a relationship at one leaf grants nothing at a
 * sibling leaf). A disputed, revoked, ended or future relationship binds
 * nothing (FR-018, BP-GUARDIAN-LINK-AC-001).
 *
 * Deny by default. OWNER-INVITE-001 Option A limits invitations to staff
 * (no guardian or student invitations until LB-04 Option B and LB-08), and
 * Q-08 (how a guardian invitation binds to the verified relationship and what
 * proof of guardianship is acceptable) is open. So every relationship-bound
 * issue is refused, bound or not, with the single FR-020 neutral refusal and
 * before any invitation row, notification or grant exists. Only the redacted
 * reason class is logged; no identifier is.
 */
export const GUARDIAN_INVITATION_DECISIONS = Object.freeze({
  'OWNER-INVITE-001': 'STAFF_ONLY',
  'Q-08': 'OPEN',
} as const);

const LIVE_STATES: RelationshipState[] = ['active', 'narrowed'];
const logger = new Logger('GuardianInvitationBinding');

export type GuardianBindingReader = Pick<
  Prisma.TransactionClient,
  'learner_relationships' | 'students'
>;

export interface GuardianBindingRequest {
  tenantId: string;
  organizationId: string;
  relationshipId: string;
  now: Date;
}

export interface GuardianBinding {
  relationshipId: string;
  organizationId: string;
  learnerId: string;
}

/** The live guardian relationship at the named leaf, or null. */
export async function resolveGuardianInvitationBinding(
  reader: GuardianBindingReader,
  req: GuardianBindingRequest,
): Promise<GuardianBinding | null> {
  const row = await reader.learner_relationships.findFirst({
    where: {
      id: req.relationshipId,
      tenant_id: req.tenantId,
      organization_id: req.organizationId,
      purpose: 'guardian',
      state: { in: LIVE_STATES },
      effective_from: { lte: req.now },
      OR: [{ effective_to: null }, { effective_to: { gt: req.now } }],
    },
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      learner_id: true,
      party_type: true,
      party_id: true,
      purpose: true,
      state: true,
      effective_from: true,
      effective_to: true,
    },
  });
  if (
    !row ||
    row.id !== req.relationshipId ||
    row.tenant_id !== req.tenantId ||
    row.organization_id !== req.organizationId ||
    row.purpose !== 'guardian' ||
    !isRelationshipLive(
      {
        learner_id: row.learner_id,
        party_type: row.party_type as RelationshipPartyType,
        party_id: row.party_id,
        purpose: row.purpose,
        state: row.state as RelationshipState,
        effective_from: row.effective_from,
        effective_to: row.effective_to,
      },
      req.now,
    )
  ) {
    return null;
  }
  const learner = await reader.students.findFirst({
    where: {
      id: row.learner_id,
      tenant_id: req.tenantId,
      organization_id: req.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!learner) return null;
  return {
    relationshipId: row.id,
    organizationId: row.organization_id,
    learnerId: row.learner_id,
  };
}

/**
 * Called by the issue path for a relationship-bound invitation. Always throws
 * the FR-020 neutral refusal while OWNER-INVITE-001 is staff-only and Q-08 is
 * open; the binding is still resolved first so an unbound request and a bound
 * one are indistinguishable to the caller.
 */
export async function refuseGuardianInvitation(
  reader: GuardianBindingReader,
  req: GuardianBindingRequest,
): Promise<never> {
  const binding = await resolveGuardianInvitationBinding(reader, req);
  logger.warn(
    binding
      ? 'Guardian invitation refused: DECISION OWNER-INVITE-001 staff only, Q-08 open'
      : 'Guardian invitation refused: no live guardian relationship at the named school',
  );
  throw invitationNotIssued();
}
