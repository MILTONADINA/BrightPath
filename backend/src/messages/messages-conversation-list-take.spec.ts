import { listConversationPage } from './messages-conversation-list-page.helper';

jest.mock('./message-visibility.helper', () => ({
  ...jest.requireActual('./message-visibility.helper'),
  hiddenCounterpartIds: jest.fn(async () => ({ hidden: [], complete: true })),
  moderatedMessageIds: jest.fn(async () => new Set<string>()),
}));

/** lastVisibleMessages: explicit `take` = number of page conversation ids. */

const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '33333333-3333-4333-8333-333333333333';
type Args = { where: { id?: { in: string[] } }; take?: number };

function setup(n: number) {
  const convs = Array.from({ length: n }, (_, i) => ({
    id: `c${i + 1}`,
    type: 'direct',
    title: null,
    last_message_at: null,
    created_at: new Date('2026-11-01T00:00:00Z'),
    conversation_participants: [],
  }));
  const findMany = jest.fn(async (a: Args) => {
    if (a.where.id) {
      return a.where.id.in.map((id) => ({
        id,
        conversation_messages: [{ id: `m-${id}` }],
      }));
    }
    return convs;
  });
  const prisma = {
    conversations: { findMany, count: jest.fn(async () => n) },
    conversation_participants: { findMany: jest.fn(async () => []) },
    $queryRaw: jest.fn(async () => []),
    // FR-016: no report, so no restored version is projected.
    comm_message_reports: { findMany: jest.fn(async () => []) },
  };
  const messages = {
    toMessageResponse: jest.fn(async (m: { id: string }) => ({ id: m.id })),
  };
  return { prisma: prisma as never, messages: messages as never, findMany };
}

describe('listConversationPage preview read take', () => {
  it('takes conversationIds.length (N=3) and every preview is returned', async () => {
    const { prisma, messages, findMany } = setup(3);
    const page = await listConversationPage(prisma, messages, USER, TENANT, {
      limit: 50,
    } as never);
    const preview = findMany.mock.calls
      .map(([a]) => a as Args)
      .find((a) => a.where.id);
    expect(preview?.where.id?.in).toEqual(['c1', 'c2', 'c3']);
    expect(preview?.take).toBe(3);
    expect(page.data.map((c) => c.lastMessage)).toEqual([
      { id: 'm-c1' },
      { id: 'm-c2' },
      { id: 'm-c3' },
    ]);
  });

  it('an empty page never issues the preview read', async () => {
    const { prisma, messages, findMany } = setup(0);
    const page = await listConversationPage(prisma, messages, USER, TENANT, {
      limit: 50,
    } as never);
    expect(page.data).toEqual([]);
    expect(
      findMany.mock.calls.filter(([a]) => (a as Args).where.id),
    ).toHaveLength(0);
  });
});
