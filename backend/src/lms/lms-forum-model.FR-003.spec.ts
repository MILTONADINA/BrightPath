import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LMS_FORUM_CAPABILITY } from '../common/capabilities/lms-forum.capabilities';
import {
  ME,
  NO_GRANTS,
  REPLY,
  TOPIC,
  doc,
  forumRow,
  grantsFor,
  prismaMock,
  replyRow,
  teacher,
  topicRow,
} from './lms-forum-model-fixtures.spec-helper';
import { applyEndorsement } from './lms-forum-endorse.helper';
import { createTopicReply } from './lms-forum-reply-create.helper';

const codeOf = (e: unknown) => (e as DomainException).code;
const ENDORSE = grantsFor(LMS_FORUM_CAPABILITY.REPLY_ENDORSE);

function endorsable(prisma: ReturnType<typeof prismaMock>, reply = replyRow()) {
  prisma.lms_replies.findFirst.mockResolvedValueOnce(reply);
  prisma.lms_topics.findFirst.mockResolvedValueOnce({
    forum_id: 'f',
    moderation_state: 'visible',
  });
  prisma.$queryRaw.mockResolvedValue([forumRow()]);
  prisma.lms_contribution_transitions.findFirst.mockResolvedValue(null);
}

describe('FR-003 versioned replies with distinct endorsement and safeguarding states', () => {
  it('a reply binds to the topic version and starts in neutral distinct states', async () => {
    const prisma = prismaMock();
    prisma.lms_topics.findFirst.mockResolvedValue(
      topicRow({ current_version: 2 }),
    );
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_replies.findFirst.mockResolvedValue(null);
    prisma.lms_replies.create.mockResolvedValue(replyRow({ topic_version: 2 }));
    const out = await createTopicReply(prisma as any, teacher, TOPIC, {
      body: doc('answer'),
      intent_id: 'intent-4001',
    });
    expect(prisma.lms_replies.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        topic_version: 2,
        created_by: ME,
        parent_reply_id: null,
      }),
    );
    expect(prisma.lms_reply_versions.create.mock.calls[0][0].data.version).toBe(
      1,
    );
    expect(out.endorsement_state).toBe('none');
  });

  it('a locked topic refuses new replies', async () => {
    const prisma = prismaMock();
    prisma.lms_topics.findFirst.mockResolvedValue(
      topicRow({ lock_state: 'locked' }),
    );
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    const err = await createTopicReply(prisma as any, teacher, TOPIC, {
      body: doc('late'),
      intent_id: 'intent-4002',
    }).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.TOPIC_LOCKED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a parent from another topic or school is a 404', async () => {
    const prisma = prismaMock();
    prisma.lms_topics.findFirst.mockResolvedValue(topicRow());
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_replies.findFirst.mockResolvedValueOnce(null);
    await expect(
      createTopicReply(prisma as any, teacher, TOPIC, {
        body: doc('x'),
        parent_reply_id: REPLY,
        intent_id: 'intent-4003',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.lms_replies.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ id: REPLY, topic_id: TOPIC }),
    );
  });

  it('endorsement records the exact reply version with provenance', async () => {
    const prisma = prismaMock();
    endorsable(prisma);
    prisma.lms_replies.updateMany.mockResolvedValue({ count: 1 });
    prisma.lms_replies.findFirst.mockResolvedValueOnce(
      replyRow({
        endorsement_state: 'endorsed',
        endorsed_version: 1,
        state_version: 2,
      }),
    );
    const out = await applyEndorsement(
      prisma as any,
      ENDORSE,
      teacher,
      'endorse',
      REPLY,
      {
        reply_version: 1,
        base_version: 1,
        reason: 'correct method',
        intent_id: 'intent-4004',
      },
    );
    expect(out.endorsed_version).toBe(1);
    expect(
      prisma.lms_contribution_transitions.create.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        reply_id: REPLY,
        reply_version: 1,
        transition: 'endorse',
        actor_id: ME,
      }),
    );
  });

  it('endorsing a stale reply version is refused', async () => {
    const prisma = prismaMock();
    endorsable(prisma, replyRow({ current_version: 2 }));
    const err = await applyEndorsement(
      prisma as any,
      ENDORSE,
      teacher,
      'endorse',
      REPLY,
      {
        reply_version: 1,
        base_version: 1,
        reason: 'x',
        intent_id: 'intent-4005',
      },
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.REPLY_TRANSITION_INVALID);
  });

  it('revoke needs an endorsed reply and the same capability', async () => {
    const prisma = prismaMock();
    endorsable(prisma);
    const err = await applyEndorsement(
      prisma as any,
      NO_GRANTS,
      teacher,
      'revoke_endorsement',
      REPLY,
      {
        reply_version: 1,
        base_version: 1,
        reason: 'x',
        intent_id: 'intent-4006',
      },
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.CAPABILITY_REQUIRED);
  });
});
