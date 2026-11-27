import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { invitationNotIssued } from './identity-invitation-issue-policy.helper';
import {
  isRelationshipLive,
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
 * The relationship's party is a guardian record that is NOT yet bound to a
 * provider subject (`guardians.user_id IS NULL`). Acceptance binds exactly
 * that record once (PRINCIPAL-BIND-001); a relationship whose party already
 * has a subject refuses acceptance, so one relationship yields at most one
 * principal. Contact equality is never used to find either record (FR-010).
 */
const LIVE_STATES: RelationshipState[] = ['active', 'narrowed'];
const logger = new Logger('GuardianInvitationBinding');

export type GuardianBindingReader = Pick<
  Prisma.TransactionClient,
  'learner_relationships' | 'students' | 'guardians'
>;

export interface GuardianBindingRequest {
  tenantId: string;
  organizationId: string;
  /** Null when a caller names no relationship: it resolves to nothing. */
  relationshipId: string | null;
  now: Date;
}

export interface GuardianBinding {
  relationshipId: string;
  organizationId: string;
  learnerId: string;
  /** The unbound guardian record acceptance links to one subject. */
  guardianId: string;
}

/** The live, not-yet-bound guardian relationship at the named leaf, or null. */
export async function resolveGuardianInvitationBinding(
  reader: GuardianBindingReader,
  req: GuardianBindingRequest,
): Promise<GuardianBinding | null> {
  if (!req.relationshipId) return null;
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
    row.party_type !== 'guardian' ||
    !isRelationshipLive(
      {
        learner_id: row.learner_id,
        party_type: row.party_type,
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
  const guardian = await reader.guardians.findFirst({
    where: { id: row.party_id, tenant_id: req.tenantId, user_id: null },
    select: { id: true },
  });
  if (!guardian) return null;
  return {
    relationshipId: row.id,
    organizationId: row.organization_id,
    learnerId: row.learner_id,
    guardianId: guardian.id,
  };
}

/**
 * Issue path: the binding or the one neutral FR-020 refusal, before any
 * invitation row, notification or grant exists. Only the reason class is
 * logged; no identifier is.
 */
export async function requireGuardianInvitationBinding(
  reader: GuardianBindingReader,
  req: GuardianBindingRequest,
): Promise<GuardianBinding> {
  const binding = await resolveGuardianInvitationBinding(reader, req);
  if (!binding) {
    logger.warn(
      'Guardian invitation refused: no live guardian relationship with an unbound party at the named school',
    );
    throw invitationNotIssued();
  }
  return binding;
}

/**
 * Acceptance path: atomically bind the accepting subject to the relationship's
 * party. 'not_live' means the relationship is gone (revoked, disputed, ended,
 * superseded or at another leaf); 'already_bound' means another acceptance won
 * the party. Both roll the whole acceptance back.
 */
export type GuardianBindingOutcome =
  | { bound: true; binding: GuardianBinding }
  | { bound: false; reason: 'not_live' | 'already_bound' };

export async function bindGuardianInvitationParty(
  tx: GuardianBindingReader,
  args: {
    tenantId: string;
    organizationId: string;
    relationshipId: string | null;
    subjectId: string;
    now: Date;
  },
): Promise<GuardianBindingOutcome> {
  if (!args.relationshipId) return { bound: false, reason: 'not_live' };
  const binding = await resolveGuardianInvitationBinding(tx, {
    tenantId: args.tenantId,
    organizationId: args.organizationId,
    relationshipId: args.relationshipId,
    now: args.now,
  });
  if (!binding) return { bound: false, reason: 'not_live' };
  const bound = await tx.guardians.updateMany({
    where: {
      id: binding.guardianId,
      tenant_id: args.tenantId,
      user_id: null,
    },
    data: { user_id: args.subjectId, updated_at: args.now },
  });
  if (bound.count !== 1) return { bound: false, reason: 'already_bound' };
  return { bound: true, binding };
}
