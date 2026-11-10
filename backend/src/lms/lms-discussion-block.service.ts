import { Inject, Injectable } from '@nestjs/common';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import type { LmsDiscussionBlockDto } from './dto/lms-discussion-unlocking.dto';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from './lms-discussion-contribution.port';
import { lmsContributionForAudience } from './lms-discussion-policy.helper';
import {
  LmsDiscussionTransitionEngine,
  type LmsTransitionView,
  lmsTransitionView,
} from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsInvalidTarget,
  lmsNotFound,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';

/** Block (FR-004): a distinct versioned transition on one participant interaction. */
@Injectable()
export class LmsDiscussionBlockService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  /**
   * Block one participant's interaction in one thread. The block applies only
   * to the interaction the transition names (LB-07/LB-08 exceptions are OPEN)
   * and grants no wider disclosure. Both parties must be in the current audience.
   */
  block(
    actor: LmsDiscussionActor,
    participantId: string,
    dto: LmsDiscussionBlockDto,
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest('block', { participantId, ...dto });
    return this.engine.run(async (tx) => {
      const prior = await this.engine.replay(
        tx,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (prior) return lmsTransitionView(prior);
      const topic = await lmsContributionForAudience(
        this.port,
        tx,
        actor,
        dto.topic_id,
      );
      if (topic.topicId !== topic.id || participantId === actor.actorId) {
        lmsInvalidTarget();
      }
      const target = await this.port.isCurrentAudience(
        tx,
        actor.tenantId,
        topic.organizationId,
        topic.classId,
        participantId,
      );
      if (!target) lmsNotFound();
      await this.engine.assertBase(
        tx,
        actor.tenantId,
        topic.organizationId,
        'participant',
        participantId,
        dto.base_version,
      );
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: topic.organizationId,
        operation: 'block',
        objectKind: 'participant',
        objectId: participantId,
        scopeRef: topic.id,
        baseVersion: dto.base_version,
        stateChanging: true,
        actorId: actor.actorId,
        capability: LMS_DISCUSSION_CAPABILITY.BLOCK,
        reason: dto.reason,
        evidenceRef: dto.evidence_ref ?? null,
        outcome: {},
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      return lmsTransitionView(row);
    });
  }
}
