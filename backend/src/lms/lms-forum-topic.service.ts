import { Inject, Injectable } from '@nestjs/common';
import {
  LMS_FORUM_GRANTS,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  LmsForumContributionTransitionDto,
  LmsForumEndorseDto,
  LmsForumReplyCreateDto,
  LmsForumTopicCreateDto,
  LmsForumTopicReadQueryDto,
} from './dto/lms-forum-topic.dto';
import {
  applyEndorsement,
  type EndorseTransition,
} from './lms-forum-endorse.helper';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';
import { createTopicReply } from './lms-forum-reply-create.helper';
import { createForumTopic } from './lms-forum-topic-create.helper';
import { readForumTopic } from './lms-forum-topic-read.helper';
import {
  applyTopicTransition,
  type TopicTransition,
} from './lms-forum-topic-transition.helper';

export const LMS_FORUM_TOPICS_MIGRATION =
  '20261110124403_68_lms_forum_topics_replies.sql';
const FEATURE = 'LMS forum topics and replies';

/**
 * Versioned topics and replies (FR-002 / FR-003, US-68.2 / US-68.3): safe
 * rich text, attributable pin/lock and endorse transitions, bounded counters.
 */
@Injectable()
export class LmsForumTopicService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_FORUM_GRANTS)
    private readonly grants: LmsForumCapabilityGrants,
  ) {}

  private run<T>(fn: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(FEATURE, LMS_FORUM_TOPICS_MIGRATION, fn);
  }

  createTopic(
    actor: LmsForumActor,
    forumId: string,
    dto: LmsForumTopicCreateDto,
  ) {
    return this.run(() => createForumTopic(this.prisma, actor, forumId, dto));
  }

  readTopic(
    actor: LmsForumActor,
    topicId: string,
    query: LmsForumTopicReadQueryDto,
  ) {
    return this.run(() =>
      readForumTopic(this.prisma, this.grants, actor, topicId, query),
    );
  }

  topicTransition(
    actor: LmsForumActor,
    transition: TopicTransition,
    topicId: string,
    dto: LmsForumContributionTransitionDto,
  ) {
    return this.run(() =>
      applyTopicTransition(
        this.prisma,
        this.grants,
        actor,
        transition,
        topicId,
        dto,
      ),
    );
  }

  createReply(
    actor: LmsForumActor,
    topicId: string,
    dto: LmsForumReplyCreateDto,
  ) {
    return this.run(() => createTopicReply(this.prisma, actor, topicId, dto));
  }

  endorsement(
    actor: LmsForumActor,
    transition: EndorseTransition,
    replyId: string,
    dto: LmsForumEndorseDto,
  ) {
    return this.run(() =>
      applyEndorsement(
        this.prisma,
        this.grants,
        actor,
        transition,
        replyId,
        dto,
      ),
    );
  }
}
