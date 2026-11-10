import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  LmsDiscussionPublishDto,
  LmsDiscussionTopicDraftDto,
} from './dto/lms-discussion-unlocking.dto';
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
  assertLmsSafeText,
  lmsAudienceDenied,
  lmsInvalidTarget,
  lmsNotFound,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';

/**
 * Topic draft and publication (FR-001, US-67.1). A draft is invisible to every
 * reader. Publication is a separate authorized transition that re-derives the
 * audience from current server relationships at that moment: a revoked author
 * (or a revoked publisher) is denied and the draft and its history are kept.
 * The transition records the size and digest of the audience snapshot; reads
 * re-derive the audience, so a member removed later never sees the topic.
 */
@Injectable()
export class LmsDiscussionPublishService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  draftTopic(
    actor: LmsDiscussionActor,
    forumId: string,
    dto: LmsDiscussionTopicDraftDto,
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest('draft', { forumId, ...dto });
    return this.engine.run(async (tx) => {
      const prior = await this.engine.replay(
        tx,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (prior) return lmsTransitionView(prior);
      const forum = await this.port.findForum(
        tx,
        actor.tenantId,
        actor.organizationIds,
        forumId,
      );
      if (!forum) lmsNotFound();
      const member = await this.port.isCurrentAudience(
        tx,
        actor.tenantId,
        forum.organizationId,
        forum.classId,
        actor.actorId,
      );
      if (!member) lmsAudienceDenied();
      const body = assertLmsSafeText(dto.body);
      const topicId = await this.port.insertContribution(tx, {
        tenantId: actor.tenantId,
        forumId: forum.id,
        parentId: null,
        authorId: actor.actorId,
        body,
      });
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: forum.organizationId,
        operation: 'draft',
        objectKind: 'topic',
        objectId: topicId,
        scopeRef: forum.id,
        baseVersion: 0,
        stateChanging: true,
        actorId: actor.actorId,
        capability: LMS_DISCUSSION_CAPABILITY.TOPIC_DRAFT,
        reason: null,
        evidenceRef: null,
        outcome: {},
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      return lmsTransitionView(row);
    });
  }

  publish(
    actor: LmsDiscussionActor,
    topicId: string,
    dto: LmsDiscussionPublishDto,
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest('publish', { topicId, ...dto });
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
        topicId,
      );
      if (topic.id !== topic.topicId) lmsInvalidTarget();
      const state = await this.engine.latest(
        tx,
        actor.tenantId,
        topic.organizationId,
        'topic',
        topic.id,
        ['draft', 'publish'],
      );
      if (state?.operation !== 'draft') {
        throw new DomainException(
          ErrorCode.LMS_DISCUSSION_TOPIC_NOT_DRAFT,
          'Only a draft topic can be published.',
        );
      }
      const authorCurrent = await this.port.isCurrentAudience(
        tx,
        actor.tenantId,
        topic.organizationId,
        topic.classId,
        topic.authorId,
      );
      if (!authorCurrent) lmsAudienceDenied();
      await this.engine.assertBase(
        tx,
        actor.tenantId,
        topic.organizationId,
        'topic',
        topic.id,
        dto.base_version,
      );
      const audience = await this.port.currentAudience(
        tx,
        actor.tenantId,
        topic.organizationId,
        topic.classId,
      );
      const audienceDigest = createHash('sha256')
        .update(audience.join(','))
        .digest('hex');
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: topic.organizationId,
        operation: 'publish',
        objectKind: 'topic',
        objectId: topic.id,
        scopeRef: topic.forumId,
        baseVersion: dto.base_version,
        stateChanging: true,
        actorId: actor.actorId,
        capability: LMS_DISCUSSION_CAPABILITY.TOPIC_PUBLISH,
        reason: null,
        evidenceRef: null,
        outcome: {
          audience_count: audience.length,
          audience_digest: audienceDigest,
        },
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      return lmsTransitionView(row);
    });
  }
}
