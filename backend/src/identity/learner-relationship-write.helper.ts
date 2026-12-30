import { createHash } from 'crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  requiredOrganizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  TRANSITION_AUDIT_ACTION,
  type RelationshipPartyType,
  type RelationshipState,
  type RelationshipTransition,
} from './learner-relationship.rules';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/**
 * Shared write primitives for learner relationships (FR-011, FR-003, FR-004).
 *
 * Every write commits the relationship fact, its append-only version row, its
 * audit fact and its outbox row in ONE transaction, so a partial write can
 * neither grant access without provenance nor leave a revocation invisible to
 * delayed work. Audit and outbox rows carry opaque ids only (FR-004).
 */

export type RelationshipTx = Prisma.TransactionClient;

export interface RelationshipActorContext {
  tenantId: string;
  actorUserId: string;
  scope: ActorOrganizationScope;
}

/** Canonical, key-sorted JSON so the digest is independent of key order. */
function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
}

/** Semantic digest bound to operation, actor and request content (FR-003). */
export function relationshipRequestDigest(
  operation: string,
  actorUserId: string,
  content: Record<string, unknown>,
): string {
  return createHash('sha256')
    .update(canonical({ operation, actor: actorUserId, content }))
    .digest('hex');
}

/**
 * ZERO_OR_ONE replay: a recorded intent returns its relationship id when the
 * digest matches and is a conflict otherwise. Null means "not seen yet".
 */
export async function replayRelationshipIntent(
  tx: RelationshipTx,
  tenantId: string,
  intentId: string,
  digest: string,
): Promise<string | null> {
  const prior = await tx.learner_relationship_versions.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: { relationship_id: true, request_digest: true },
  });
  if (!prior) return null;
  if (prior.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to different request content.',
    });
  }
  return prior.relationship_id;
}

/** Uniform not-found for foreign, sibling-school or missing ids (FR-001). */
export function relationshipNotFound(): DomainException {
  return new DomainException(
    ErrorCode.RELATIONSHIP_NOT_FOUND,
    'Relationship or learner not found.',
  );
}

/** Resolve the learner inside tenant AND the caller's school scope. */
export async function findScopedLearner(
  tx: RelationshipTx,
  ctx: RelationshipActorContext,
  learnerId: string,
): Promise<{ id: string; organization_id: string }> {
  const learner = await tx.students.findFirst({
    where: {
      id: learnerId,
      tenant_id: ctx.tenantId,
      deleted_at: null,
      ...requiredOrganizationRecordScopeWhere(ctx.scope),
    },
    select: { id: true, organization_id: true },
  });
  if (!learner) throw relationshipNotFound();
  return learner;
}

/**
 * The party must be an existing record of the same tenant. A matching email or
 * phone is never used to find or create a party (FR-010): only the explicit id.
 */
export async function assertPartyInTenant(
  tx: RelationshipTx,
  tenantId: string,
  partyType: RelationshipPartyType,
  partyId: string,
): Promise<void> {
  const found =
    partyType === 'guardian'
      ? await tx.guardians.findFirst({
          where: { id: partyId, tenant_id: tenantId },
          select: { id: true },
        })
      : await tx.profiles.findFirst({
          where: { id: partyId, tenant_id: tenantId },
          select: { id: true },
        });
  if (!found) throw relationshipNotFound();
}

export interface VersionFact {
  tenantId: string;
  organizationId: string;
  relationshipId: string;
  version: number;
  transition: RelationshipTransition | 'establish';
  state: RelationshipState;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  evidenceRef: string | null;
  actorUserId: string;
  intentId: string;
  digest: string;
}

/** Version row + audit fact + outbox row, all on the caller's transaction. */
export async function appendRelationshipFacts(
  tx: RelationshipTx,
  fact: VersionFact,
): Promise<void> {
  await tx.learner_relationship_versions.create({
    data: {
      tenant_id: fact.tenantId,
      organization_id: fact.organizationId,
      relationship_id: fact.relationshipId,
      version: fact.version,
      transition: fact.transition,
      state: fact.state,
      effective_from: fact.effectiveFrom,
      effective_to: fact.effectiveTo,
      evidence_ref: fact.evidenceRef,
      actor_id: fact.actorUserId,
      intent_id: fact.intentId,
      request_digest: fact.digest,
    },
  });
  const action = TRANSITION_AUDIT_ACTION[fact.transition];
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorUserId,
      action,
      resource_type: 'learner_relationship',
      resource_id: fact.relationshipId,
      school_id: fact.organizationId,
      status: 'success',
      changes: { version: fact.version, state: fact.state },
    },
  });
  await tx.learner_relationship_outbox.create({
    data: {
      tenant_id: fact.tenantId,
      organization_id: fact.organizationId,
      relationship_id: fact.relationshipId,
      version: fact.version,
      event_type: action,
    },
  });
}

/** Map a unique violation on the one-open-per-(learner, party, purpose) index. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export function duplicateOpenRelationship(): DomainException {
  return new DomainException(
    ErrorCode.RELATIONSHIP_CONFLICT,
    'An open relationship for this learner, party and purpose already exists.',
  );
}

export function relationshipVersionConflict(): DomainException {
  return new DomainException(
    ErrorCode.RELATIONSHIP_CONFLICT,
    'The relationship changed since it was read. Reload and try again.',
  );
}

export function relationshipInvalid(message: string): DomainException {
  return new DomainException(ErrorCode.RELATIONSHIP_INVALID, message);
}
