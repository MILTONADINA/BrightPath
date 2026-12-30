import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LMS_FORUM_CAPABILITY } from '../common/capabilities/lms-forum.capabilities';
import { LmsForumTopicCreateDto } from './dto/lms-forum-topic.dto';
import {
  FORUM,
  ME,
  NO_GRANTS,
  S,
  TOPIC,
  doc,
  forumRow,
  grantsFor,
  prismaMock,
  teacher,
  topicRow,
} from './lms-forum-model-fixtures.spec-helper';
import { COUNTER_BOUND } from './lms-forum-contribution.rows';
import { createForumTopic } from './lms-forum-topic-create.helper';
import { readForumTopic } from './lms-forum-topic-read.helper';

const outsider = {
  ...teacher,
  actorId: '12121212-1212-4212-8212-121212121212',
  roleScope: { tenantWide: false, organizationIds: ['other-school'] },
  roleRows: [{ role: 'teacher', organization_id: 'other-school' }],
};

function readable(
  prisma: ReturnType<typeof prismaMock>,
  counters = { view_count: 5, reply_count: 2 },
) {
  prisma.lms_topics.findFirst.mockResolvedValue(topicRow());
  prisma.$queryRaw.mockResolvedValue([forumRow()]);
  prisma.lms_topic_versions.findFirst.mockResolvedValue({
    title: 'Homework',
    body: doc('<script>steal()</script>'),
    author_id: ME,
  });
  prisma.lms_topic_counters.findFirst.mockResolvedValue(counters);
}

describe('US-68.2 audience and counters never grant access; markup is inert', () => {
  it('a spoofed audience field in the body is rejected by the DTO whitelist shape', async () => {
    const dto = plainToInstance(LmsForumTopicCreateDto, {
      title: 'x',
      body: doc('y'),
      intent_id: 'intent-3001',
      audience: 'class-7a',
      author_id: 'someone',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'audience',
      'author_id',
    ]);
  });

  it('a non-member of the school gets 404 regardless of a high view count', async () => {
    const prisma = prismaMock();
    prisma.lms_topics.findFirst.mockResolvedValue(null);
    prisma.lms_topic_counters.findFirst.mockResolvedValue({
      view_count: 999999,
      reply_count: 0,
    });
    await expect(
      readForumTopic(prisma as any, NO_GRANTS, outsider, TOPIC, {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    const where = prisma.lms_topics.findFirst.mock.calls[0][0].where;
    expect(where.organization_id).toEqual({ in: ['other-school'] });
    expect(prisma.lms_topic_counters.findFirst).not.toHaveBeenCalled();
  });

  it('a hidden topic is 404 even to an in-school caller', async () => {
    const prisma = prismaMock();
    prisma.lms_topics.findFirst.mockResolvedValue(
      topicRow({ moderation_state: 'hidden' }),
    );
    await expect(
      readForumTopic(prisma as any, NO_GRANTS, teacher, TOPIC, {}),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('reads render inert HTML and expose pin/lock only with the capability', async () => {
    const prisma = prismaMock();
    readable(prisma);
    const out = await readForumTopic(
      prisma as any,
      grantsFor(LMS_FORUM_CAPABILITY.TOPIC_PIN),
      teacher,
      TOPIC,
      {},
    );
    expect(out.body_html).toBe('<p>&lt;script&gt;steal()&lt;/script&gt;</p>');
    expect(out.capabilities).toEqual({
      can_pin: true,
      can_lock: false,
      can_endorse: false,
    });
    expect(out.counters).toEqual({ views: 5, replies: 2 });
  });

  it('counters stay within the declared bound', async () => {
    const prisma = prismaMock();
    readable(prisma, {
      view_count: COUNTER_BOUND + 50,
      reply_count: COUNTER_BOUND + 1,
    });
    const out = await readForumTopic(
      prisma as any,
      NO_GRANTS,
      teacher,
      TOPIC,
      {},
    );
    expect(out.counters).toEqual({
      views: COUNTER_BOUND,
      replies: COUNTER_BOUND,
    });
  });

  it('a deduplicated view does not increment the counter', async () => {
    const prisma = prismaMock();
    readable(prisma);
    prisma.$executeRaw.mockResolvedValueOnce(0);
    await readForumTopic(prisma as any, NO_GRANTS, teacher, TOPIC, {});
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('the stored audience version is provenance computed by the server', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_topics.findFirst.mockResolvedValue(null);
    prisma.lms_topics.create.mockResolvedValue(topicRow());
    await createForumTopic(prisma as any, teacher, FORUM, {
      title: 't',
      body: doc('x'),
      intent_id: 'intent-3002',
    });
    const data = prisma.lms_topics.create.mock.calls[0][0].data;
    expect(data).toEqual(
      expect.objectContaining({ organization_id: S, created_by: ME }),
    );
  });
});
