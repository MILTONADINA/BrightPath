import { LmsForumTopicService } from './lms-forum-topic.service';

jest.mock('../common/pending-schema.helper', () => ({
  requireAppliedSchema: jest.fn(
    (_feature: string, _migration: string, fn: () => Promise<unknown>) => fn(),
  ),
}));
jest.mock('./lms-forum-topic-create.helper', () => ({
  createForumTopic: jest.fn().mockResolvedValue({ id: 'topic-1' }),
}));
jest.mock('./lms-forum-topic-read.helper', () => ({
  readForumTopic: jest.fn().mockResolvedValue({ id: 'topic-1' }),
}));
jest.mock('./lms-forum-topic-transition.helper', () => ({
  applyTopicTransition: jest.fn().mockResolvedValue({ state: 'locked' }),
}));
jest.mock('./lms-forum-reply-create.helper', () => ({
  createTopicReply: jest.fn().mockResolvedValue({ id: 'reply-1' }),
}));
jest.mock('./lms-forum-endorse.helper', () => ({
  applyEndorsement: jest.fn().mockResolvedValue({ endorsed: true }),
}));

const createForumTopic = jest.requireMock('./lms-forum-topic-create.helper')
  .createForumTopic as jest.Mock;
const readForumTopic = jest.requireMock('./lms-forum-topic-read.helper')
  .readForumTopic as jest.Mock;
const applyTopicTransition = jest.requireMock(
  './lms-forum-topic-transition.helper',
).applyTopicTransition as jest.Mock;
const createTopicReply = jest.requireMock('./lms-forum-reply-create.helper')
  .createTopicReply as jest.Mock;
const applyEndorsement = jest.requireMock('./lms-forum-endorse.helper')
  .applyEndorsement as jest.Mock;

describe('LmsForumTopicService', () => {
  const prisma = { tag: 'prisma' };
  const grants = { tag: 'grants' };
  const actor = { tenantId: 'tenant-1', actorId: 'actor-1' };
  const service = new LmsForumTopicService(prisma as never, grants as never);

  it('runs each topic operation through the applied-schema gate', async () => {
    await expect(
      service.createTopic(actor as never, 'forum-1', { title: 'T' } as never),
    ).resolves.toEqual({ id: 'topic-1' });
    expect(createForumTopic).toHaveBeenCalledWith(prisma, actor, 'forum-1', {
      title: 'T',
    });

    await expect(
      service.readTopic(actor as never, 'topic-1', {} as never),
    ).resolves.toEqual({ id: 'topic-1' });
    expect(readForumTopic).toHaveBeenCalledWith(
      prisma,
      grants,
      actor,
      'topic-1',
      {},
    );

    await expect(
      service.topicTransition(
        actor as never,
        'lock' as never,
        'topic-1',
        {} as never,
      ),
    ).resolves.toEqual({ state: 'locked' });
    expect(applyTopicTransition).toHaveBeenCalledWith(
      prisma,
      grants,
      actor,
      'lock',
      'topic-1',
      {},
    );

    await expect(
      service.createReply(actor as never, 'topic-1', { body: 'hi' } as never),
    ).resolves.toEqual({ id: 'reply-1' });
    expect(createTopicReply).toHaveBeenCalledWith(prisma, actor, 'topic-1', {
      body: 'hi',
    });

    await expect(
      service.endorsement(
        actor as never,
        'endorse' as never,
        'reply-1',
        {} as never,
      ),
    ).resolves.toEqual({ endorsed: true });
    expect(applyEndorsement).toHaveBeenCalledWith(
      prisma,
      grants,
      actor,
      'endorse',
      'reply-1',
      {},
    );
  });
});
