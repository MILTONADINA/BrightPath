import { NotFoundException } from '@nestjs/common';
import {
  FORUM,
  doc,
  forumRow,
  prismaMock,
  teacher,
  topicRow,
} from './lms-forum-model-fixtures.spec-helper';
import { createForumTopic } from './lms-forum-topic-create.helper';

// OP-DEDUP-FU-F68-REVOKED: the surviving feature 68 topic create (POST
// /lms/forums/:forumId/topics) refuses a participant whose access was revoked:
// authority comes from the request's current server-loaded roles, never the body.
describe('OP-DEDUP-FU-F68-REVOKED feature 68 topic create refuses a revoked participant', () => {
  const input = {
    title: 'Homework',
    body: doc('question'),
    intent_id: 'intent-3001',
  };

  it('a current participant creates the topic', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_topics.findFirst.mockResolvedValue(null);
    prisma.lms_topics.create.mockResolvedValue(topicRow());
    await expect(
      createForumTopic(prisma as any, teacher, FORUM, input),
    ).resolves.toBeDefined();
    expect(prisma.lms_topics.create).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['role at the school revoked', { ...teacher, roleRows: [] }],
    [
      'school removed from the role scope',
      { ...teacher, roleScope: { tenantWide: false, organizationIds: [] } },
    ],
  ])('%s: 404 and nothing is written', async (_label, revoked) => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_topics.findFirst.mockResolvedValue(null);
    prisma.lms_topics.create.mockResolvedValue(topicRow());
    await expect(
      createForumTopic(prisma as any, revoked as any, FORUM, input),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.lms_topics.create).not.toHaveBeenCalled();
    expect(prisma.lms_topic_versions.create).not.toHaveBeenCalled();
  });
});
