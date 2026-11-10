import { Inject, Injectable } from '@nestjs/common';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsDiscussionAppealDto } from './dto/lms-discussion-unlocking.dto';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from './lms-discussion-contribution.port';
import {
  currentLmsDiscussionPolicy,
  lmsContributionForAudience,
} from './lms-discussion-policy.helper';
import {
  LmsDiscussionTransitionEngine,
  type LmsTransitionView,
  lmsTransitionView,
} from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsInvalidTarget,
  lmsNotFound,
  lmsPolicyNotConfigured,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';

const APPEALABLE = new Set(['quarantine', 'block']);
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Appeal (FR-003): a distinct versioned transition by the affected
 * participant against one quarantine or block. The appeal window is a school
 * policy value (LB-07); with no signed value the appeal is refused, never
 * defaulted. The appellant must still be in the current audience, and the
 * appeal names the moderated object's current version as its base. When the
 * item was purged under a retention plan the appeal records that outcome and
 * resurrects nothing.
 */
@Injectable()
export class LmsDiscussionAppealService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  appeal(
    actor: LmsDiscussionActor,
    transitionId: string,
    dto: LmsDiscussionAppealDto,
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest('appeal', { transitionId, ...dto });
    return this.engine.run(async (tx) => {
      const prior = await this.engine.replay(
        tx,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (prior) return lmsTransitionView(prior);
      const moderated = await tx.lms_discussion_transitions.findFirst({
        where: {
          id: transitionId,
          tenant_id: actor.tenantId,
          organization_id: { in: [...actor.organizationIds] },
        },
      });
      if (!moderated) lmsNotFound();
      if (!APPEALABLE.has(moderated.operation)) lmsInvalidTarget();
      const topicId =
        moderated.object_kind === 'participant'
          ? moderated.scope_ref
          : moderated.object_id;
      if (!topicId) lmsInvalidTarget();
      const c = await lmsContributionForAudience(this.port, tx, actor, topicId);
      const affected =
        moderated.object_kind === 'participant'
          ? moderated.object_id
          : c.authorId;
      if (affected !== actor.actorId) lmsNotFound();
      const policy = await currentLmsDiscussionPolicy(
        tx,
        actor.tenantId,
        c.organizationId,
      );
      if (!policy || policy.appealWindowDays == null) lmsPolicyNotConfigured();
      const closesAt =
        moderated.created_at.getTime() + policy.appealWindowDays * DAY_MS;
      if (Date.now() > closesAt) {
        throw new DomainException(
          ErrorCode.LMS_DISCUSSION_APPEAL_WINDOW_CLOSED,
          'The appeal window for this decision has closed.',
        );
      }
      const kind =
        moderated.object_kind === 'participant'
          ? 'participant'
          : 'contribution';
      await this.engine.assertBase(
        tx,
        actor.tenantId,
        c.organizationId,
        kind,
        moderated.object_id,
        dto.base_version,
      );
      const purged = await tx.lms_retention_outcomes.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: c.organizationId,
          contribution_id: moderated.object_id,
          outcome: 'completed',
        },
        select: { id: true },
      });
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: c.organizationId,
        operation: 'appeal',
        objectKind: kind,
        objectId: moderated.object_id,
        scopeRef: moderated.id,
        baseVersion: dto.base_version,
        stateChanging: false,
        actorId: actor.actorId,
        capability: LMS_DISCUSSION_CAPABILITY.APPEAL,
        reason: dto.reason,
        evidenceRef: dto.evidence_ref ?? null,
        outcome: { policy_version: policy.version, purged: Boolean(purged) },
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      return lmsTransitionView(row);
    });
  }
}
