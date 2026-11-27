import { MessagesReadService } from './messages-read.service';
import { MessagesService } from './messages.service';

const USER = '00000000-0000-4000-8000-000000000011';
const TENANT = '00000000-0000-4000-8000-000000000022';

describe('unread conversation count delegation', () => {
  it('counts unread messages for the caller in the tenant', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
      relationships: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const read = new MessagesReadService(prisma as never, {} as never);
    await expect(read.unreadCount(USER, TENANT)).resolves.toEqual({ count: 0 });
    const messages = new MessagesService(
      {} as never,
      {} as never,
      read,
      {} as never,
    );
    await expect(
      messages.unreadConversationCount(USER, TENANT),
    ).resolves.toEqual({ count: 0 });
  });
});
