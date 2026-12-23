import { listAuthorizedRelationshipConversationRecipientIds } from '../../messages/conversation-recipient-directory.helper';
import { resolveMessageSenderScope } from './message-audience-access.helper';
import { filterCurrentlyEntitled } from './message-inbox-scope.helper';
import { RecordBoundariesMessageDispatchService } from './record-boundaries-message-dispatch.service';

/*
 * A block made after a direct message is accepted still applies at dispatch and
 * at read. The real dispatch service, inbox filter, recipient revalidation and
 * block rule run; the fake comm_user_blocks evaluates the `where` it is sent.
 */

jest.mock('../../messages/conversation-recipient-directory.helper');
jest.mock('./message-audience-access.helper', () => ({
  ...jest.requireActual('./message-audience-access.helper'),
  resolveMessageSenderScope: jest.fn(),
}));
jest.mock('../record-boundary-common.helper', () => ({
  ...jest.requireActual('../record-boundary-common.helper'),
  writeRecordAudit: jest.fn(),
}));

const TENANT = 't-1';
const SENDER = 'sender';
const RECIPIENT = 'recipient';

const snapshot = {
  id: 'snap-1',
  tenant_id: TENANT,
  organization_id: 's-1',
  kind: 'direct',
  sender_user_id: SENDER,
  target_class_id: null,
};

interface Block {
  tenant_id: string;
  state: string;
  blocker_id: string;
  blockee_id: string;
}

const block = (over: Partial<Block> = {}): Block => ({
  tenant_id: TENANT,
  state: 'active',
  blocker_id: RECIPIENT,
  blockee_id: SENDER,
  ...over,
});

type Cell = string | { in: string[] };
type Predicate = Partial<Record<keyof Block, Cell>> & {
  OR?: Array<Partial<Record<keyof Block, Cell>>>;
};

function matches(row: Block, where: Predicate): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') {
      return (value as Predicate[]).some((part) => matches(row, part));
    }
    const cell = row[key as keyof Block];
    return typeof value === 'string'
      ? cell === value
      : (value as { in: string[] }).in.includes(cell);
  });
}

function harness(blocks: Block[]) {
  const settled: Array<Record<string, unknown>> = [];
  const operations = {
    findMany: jest
      .fn()
      .mockResolvedValueOnce([{ id: 'op-1' }])
      .mockResolvedValueOnce([{ id: 'op-1', recipient_user_id: RECIPIENT }])
      .mockResolvedValue([]),
    updateMany: jest.fn(({ data }: { data: Record<string, unknown> }) => {
      if (data.dispatch_state !== 'claimed') settled.push(data);
      return Promise.resolve({ count: 1 });
    }),
    findFirst: jest.fn().mockResolvedValue(null),
  };
  const prisma = {
    comm_user_blocks: {
      findMany: jest.fn(({ where }: { where: Predicate }) =>
        Promise.resolve(blocks.filter((row) => matches(row, where))),
      ),
    },
    user_roles: {
      findMany: jest.fn().mockResolvedValue([{ user_id: RECIPIENT }]),
    },
    message_recipient_operations: operations,
    message_audience_snapshots: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: (work: (tx: unknown) => Promise<unknown>) => work(prisma),
  };
  return { prisma, settled };
}

beforeEach(() => {
  (
    listAuthorizedRelationshipConversationRecipientIds as jest.Mock
  ).mockResolvedValue([RECIPIENT]);
  (resolveMessageSenderScope as jest.Mock).mockResolvedValue({
    tenantWide: true,
    organizationIds: [],
  });
});

const dispatchStates = async (blocks: Block[]) => {
  const { prisma, settled } = harness(blocks);
  await new RecordBoundariesMessageDispatchService(prisma as never).resume(
    snapshot,
  );
  return settled.map((row) => row.dispatch_state);
};

const visibleIds = async (blocks: Block[]) => {
  const { prisma } = harness(blocks);
  const rows = await filterCurrentlyEntitled(prisma as never, RECIPIENT, [
    { snapshot },
  ]);
  return rows.map((row) => row.snapshot.id);
};

describe('user block on an accepted direct message', () => {
  const eitherDirection: Array<[string, Block]> = [
    ['the recipient blocks the sender', block()],
    [
      'the sender blocks the recipient',
      block({ blocker_id: SENDER, blockee_id: RECIPIENT }),
    ],
  ];

  it.each(eitherDirection)(
    'is withheld at dispatch when %s',
    async (_name, row) => {
      await expect(dispatchStates([row])).resolves.toEqual(['withheld']);
    },
  );

  it.each(eitherDirection)('is hidden at read when %s', async (_name, row) => {
    await expect(visibleIds([row])).resolves.toEqual([]);
  });

  const inert: Array<[string, Block[]]> = [
    ['there is no block', []],
    ['the block was lifted', [block({ state: 'lifted' })]],
    ['the block belongs to another tenant', [block({ tenant_id: 't-2' })]],
    ['the block names another sender', [block({ blockee_id: 'someone' })]],
  ];

  it.each(inert)('is dispatched and readable when %s', async (_name, rows) => {
    await expect(dispatchStates(rows)).resolves.toEqual(['dispatched']);
    await expect(visibleIds(rows)).resolves.toEqual(['snap-1']);
  });
});
