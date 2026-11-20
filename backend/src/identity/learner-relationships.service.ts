import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { validateInterval } from './learner-relationship.rules';
import {
  appendRelationshipFacts,
  assertPartyInTenant,
  duplicateOpenRelationship,
  findScopedLearner,
  isUniqueViolation,
  relationshipInvalid,
  relationshipNotFound,
  relationshipRequestDigest,
  relationshipVersionConflict,
  replayRelationshipIntent,
  type RelationshipActorContext,
} from './learner-relationship-write.helper';
import { applyRelationshipTransition } from './learner-relationship-transition.helper';
import { withDenialFact } from './learner-relationship-denial.helper';
import {
  listLearnerRelationships,
  readRelationship,
  toRelationshipView,
} from './learner-relationship-read.helper';
import type {
  IdentityLearnerRelationshipEstablishDto,
  IdentityLearnerRelationshipListQueryDto,
  IdentityLearnerRelationshipTransitionDto,
} from './dto/identity-learner-relationship.dto';

/**
 * US-21.8 / FR-011: establish, narrow, dispute, supersede and revoke one
 * purpose-specific learner relationship as idempotent versioned transitions.
 * Controllers call the release gate first; this service never decides
 * admission.
 */
@Injectable()
export class LearnerRelationshipsService {
  constructor(private readonly prisma: PrismaService) {}

  establish(
    ctx: RelationshipActorContext,
    body: IdentityLearnerRelationshipEstablishDto,
  ) {
    return withDenialFact(this.prisma, ctx.tenantId, () =>
      this.establishScoped(ctx, body),
    );
  }

  private async establishScoped(
    ctx: RelationshipActorContext,
    body: IdentityLearnerRelationshipEstablishDto,
  ) {
    const from = new Date(body.effective_from);
    const to = body.effective_to ? new Date(body.effective_to) : null;
    if (validateInterval(from, to) !== 'ok') {
      throw relationshipInvalid('The effective interval is not valid.');
    }
    const { intent_id, ...content } = body;
    const digest = relationshipRequestDigest(
      'relationship.establish',
      ctx.actorUserId,
      content,
    );
    try {
      const id = await this.prisma.$transaction(async (tx) => {
        const replayed = await replayRelationshipIntent(
          tx,
          ctx.tenantId,
          intent_id,
          digest,
        );
        if (replayed) return replayed;
        const learner = await findScopedLearner(tx, ctx, body.learner_id);
        await assertPartyInTenant(
          tx,
          ctx.tenantId,
          body.party_type,
          body.party_id,
        );
        const created = await tx.learner_relationships.create({
          data: {
            tenant_id: ctx.tenantId,
            organization_id: learner.organization_id,
            learner_id: learner.id,
            party_type: body.party_type,
            party_id: body.party_id,
            purpose: body.purpose,
            state: 'active',
            effective_from: from,
            effective_to: to,
            proof_ref: body.proof_ref,
            consent_basis_ref: body.consent_basis_ref ?? null,
            custody_restriction_ref: body.custody_restriction_ref ?? null,
            version: 1,
            created_by: ctx.actorUserId,
          },
          select: { id: true },
        });
        await appendRelationshipFacts(tx, {
          tenantId: ctx.tenantId,
          organizationId: learner.organization_id,
          relationshipId: created.id,
          version: 1,
          transition: 'establish',
          state: 'active',
          effectiveFrom: from,
          effectiveTo: to,
          evidenceRef: body.proof_ref,
          actorUserId: ctx.actorUserId,
          intentId: intent_id,
          digest,
        });
        return created.id;
      });
      return this.readScoped(ctx, id);
    } catch (error) {
      if (isUniqueViolation(error)) throw duplicateOpenRelationship();
      throw error;
    }
  }

  transition(
    ctx: RelationshipActorContext,
    relationshipId: string,
    body: IdentityLearnerRelationshipTransitionDto,
  ) {
    return withDenialFact(this.prisma, ctx.tenantId, () =>
      this.transitionScoped(ctx, relationshipId, body),
    );
  }

  private async transitionScoped(
    ctx: RelationshipActorContext,
    relationshipId: string,
    body: IdentityLearnerRelationshipTransitionDto,
  ) {
    const { intent_id, ...content } = body;
    const digest = relationshipRequestDigest(
      `relationship.${body.transition}`,
      ctx.actorUserId,
      { relationship_id: relationshipId, ...content },
    );
    try {
      await this.prisma.$transaction(async (tx) => {
        const replayed = await replayRelationshipIntent(
          tx,
          ctx.tenantId,
          intent_id,
          digest,
        );
        if (replayed) return;
        await applyRelationshipTransition(
          tx,
          ctx,
          relationshipId,
          body,
          digest,
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw relationshipVersionConflict();
      throw error;
    }
    return this.readScoped(ctx, relationshipId);
  }

  read(ctx: RelationshipActorContext, relationshipId: string) {
    return withDenialFact(this.prisma, ctx.tenantId, () =>
      this.readScoped(ctx, relationshipId),
    );
  }

  private async readScoped(
    ctx: RelationshipActorContext,
    relationshipId: string,
  ) {
    const row = await readRelationship(this.prisma, ctx, relationshipId);
    if (!row) throw relationshipNotFound();
    return toRelationshipView(row);
  }

  list(
    ctx: RelationshipActorContext,
    learnerId: string,
    query: IdentityLearnerRelationshipListQueryDto,
  ) {
    return withDenialFact(this.prisma, ctx.tenantId, () =>
      listLearnerRelationships(this.prisma, ctx, learnerId, query),
    );
  }
}
