/**
 * US-31.6: messages go to a server-derived current audience and keep delivery
 * states distinct. Independent test: change a guardian relationship after the
 * audience snapshot and before dispatch/read; no former recipient receives
 * content, nothing counts the hidden items, and read is separate from delivery.
 */
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('../../common/capabilities/record-boundaries.capabilities', () => {
  const actual = jest.requireActual(
    '../../common/capabilities/record-boundaries.capabilities',
  );
  return { ...actual, RECORD_BOUNDARY_PROFILE_DENIED: new Set() };
});
jest.mock('./message-audience-revalidate.helper', () => ({
  currentRecipients: jest.fn(),
}));
import { currentRecipients } from './message-audience-revalidate.helper';
import { RecordBoundariesMessageReadService } from './record-boundaries-message-read.service';

const inboxRow = (id: string, snapshotId: string) => ({
  id,
  dispatched_at: new Date('2026-11-12T08:00:00Z'),
  read_state: 'unread',
  read_at: null,
  message_audience_snapshots: {
    id: snapshotId,
    tenant_id: 't',
    organization_id: 'o',
    kind: 'class',
    sender_user_id: 'teacher',
    target_class_id: `class-${snapshotId}`,
    body: `body ${snapshotId}`,
    attachment_file_ids: [],
  },
});

function prismaWith(rows: unknown[]) {
  return {
    user_roles: {
      findMany: jest.fn().mockResolvedValue([{ organization_id: 'o' }]),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
    message_recipient_operations: {
      findMany: jest.fn().mockResolvedValue(rows),
      findFirst: jest.fn().mockResolvedValue(rows[0] ?? null),
      updateMany: jest.fn(),
    },
  };
}

describe('US-31.6 message audience', () => {
  afterEach(() => jest.resetAllMocks());

  it('a former recipient sees no content and no hidden-item count', async () => {
    const prisma = prismaWith([
      inboxRow('op1', 's-current'),
      inboxRow('op2', 's-revoked'),
    ]);
    (currentRecipients as jest.Mock).mockImplementation(
      async (_p: unknown, snapshot: { id: string }) =>
        new Set(snapshot.id === 's-current' ? ['parent'] : []),
    );
    const page = await new RecordBoundariesMessageReadService(
      prisma as never,
    ).inbox('parent', 't', {});
    expect(page.items.map((i) => i.message_id)).toEqual(['s-current']);
    expect(Object.keys(page).sort()).toEqual(['items', 'next_cursor']);
    const where =
      prisma.message_recipient_operations.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: 't',
      organization_id: { in: ['o'] },
      recipient_user_id: 'parent',
      dispatch_state: 'dispatched',
    });
  });

  it('caps a page at 100 rows', async () => {
    const prisma = prismaWith([]);
    await new RecordBoundariesMessageReadService(prisma as never).inbox(
      'parent',
      't',
      {
        limit: 500,
      },
    );
    expect(
      prisma.message_recipient_operations.findMany.mock.calls[0][0].take,
    ).toBe(101);
  });

  it('refuses an authenticated read once the relationship is revoked', async () => {
    const prisma = prismaWith([inboxRow('op2', 's-revoked')]);
    (currentRecipients as jest.Mock).mockResolvedValue(new Set());
    await expect(
      new RecordBoundariesMessageReadService(prisma as never).markRead(
        'parent',
        't',
        'op2',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
    expect(
      prisma.message_recipient_operations.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('records a read only on the read fields, never on delivery', async () => {
    const prisma = prismaWith([inboxRow('op1', 's-current')]);
    (currentRecipients as jest.Mock).mockResolvedValue(new Set(['parent']));
    await new RecordBoundariesMessageReadService(prisma as never).markRead(
      'parent',
      't',
      'op1',
    );
    const update =
      prisma.message_recipient_operations.updateMany.mock.calls[0][0];
    expect(update.where).toMatchObject({
      read_state: 'unread',
      dispatch_state: 'dispatched',
    });
    expect(Object.keys(update.data).sort()).toEqual(['read_at', 'read_state']);
  });
});
