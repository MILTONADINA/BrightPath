import { RecordBoundariesMessageReadService } from './record-boundaries-message-read.service';
import * as access from './message-audience-access.helper';
import * as inboxScope from './message-inbox-scope.helper';

jest.mock('../record-boundary-common.helper', () => ({
  ...jest.requireActual('../record-boundary-common.helper'),
  withRecordSchema: (_m: string, work: () => Promise<unknown>) => work(),
}));
jest.mock('../../common/capabilities/record-boundaries.capabilities', () => ({
  ...jest.requireActual(
    '../../common/capabilities/record-boundaries.capabilities',
  ),
  isRecordBoundaryGranted: jest.fn((op: string) => !op.includes('direct')),
}));
jest.mock('./message-audience-access.helper', () => ({
  ...jest.requireActual('./message-audience-access.helper'),
  assertMessageSendAdmitted: jest.fn(),
  assertMessageReadAdmitted: jest.fn(),
  resolveMessageSenderScope: jest.fn(),
}));
jest.mock('./message-inbox-scope.helper');

const T = 't';
const O = 'o';
const inboxRow = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  dispatched_at: new Date('2026-01-01T00:00:00Z'),
  read_state: 'unread',
  read_at: null,
  message_audience_snapshots: {
    id: 'm1',
    tenant_id: T,
    organization_id: O,
    kind: 'class',
    sender_user_id: 's',
    target_class_id: 'c',
    body: 'hi',
    attachment_file_ids: [],
  },
  ...over,
});
const snapshot = {
  id: 'snap',
  tenant_id: T,
  organization_id: O,
  kind: 'class',
  purpose: 'p',
  sender_user_id: 'u',
  target_class_id: 'c',
  target_user_id: null,
  attachment_file_ids: [],
  estimated_count: 1,
  excluded_count: 0,
  committed_count: 1,
  exclusion_counts: {},
  dispatch_state: 'dispatched',
  intent_id: 'i',
  intent_digest: 'd',
  accepted_at: new Date('2026-01-01T00:00:00Z'),
};
const mk = () => {
  const prisma = {
    message_audience_snapshots: { findFirst: jest.fn() },
    message_recipient_operations: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  return {
    prisma,
    svc: new RecordBoundariesMessageReadService(prisma as never),
  };
};

beforeEach(() => {
  jest.clearAllMocks();
  (access.resolveMessageSenderScope as jest.Mock).mockResolvedValue({
    tenantWide: false,
    organizationIds: [O],
  });
});

describe('operationPage', () => {
  it('returns the sender page scoped to tenant, sender, granted kinds and school', async () => {
    const { prisma, svc } = mk();
    prisma.message_audience_snapshots.findFirst.mockResolvedValue(snapshot);
    prisma.message_recipient_operations.findMany.mockResolvedValue([
      {
        id: 'a',
        recipient_user_id: 'r',
        channel: 'in_app',
        authorization_outcome: 'authorized',
        dispatch_state: 'x',
        withheld_reason: null,
        dispatched_at: null,
        provider_state: 'p',
        read_state: 'unread',
        read_at: null,
      },
      {
        id: 'b',
        recipient_user_id: 'r2',
        channel: 'in_app',
        authorization_outcome: 'authorized',
        dispatch_state: 'x',
        withheld_reason: null,
        dispatched_at: null,
        provider_state: 'p',
        read_state: 'unread',
        read_at: null,
      },
    ]);
    const res = await svc.operationPage('u', T, ['teacher'], 'snap', {
      limit: 1,
      cursor: 'c0',
    } as never);
    expect(res.items).toHaveLength(1);
    expect(res.next_cursor).toBe('a');
    const where =
      prisma.message_audience_snapshots.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: 'snap',
      tenant_id: T,
      sender_user_id: 'u',
      kind: { in: ['class'] },
      organization_id: { in: [O] },
    });
    expect(
      prisma.message_recipient_operations.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: O,
      snapshot_id: 'snap',
      id: { gt: 'c0' },
    });
  });

  it('is a 404 when the snapshot is not the sender own', async () => {
    const { prisma, svc } = mk();
    prisma.message_audience_snapshots.findFirst.mockResolvedValue(null);
    await expect(
      svc.operationPage('u', T, [], 'snap', {} as never),
    ).rejects.toThrow();
    expect(prisma.message_recipient_operations.findMany).not.toHaveBeenCalled();
  });

  it('has no next cursor on the last page', async () => {
    const { prisma, svc } = mk();
    prisma.message_audience_snapshots.findFirst.mockResolvedValue(snapshot);
    prisma.message_recipient_operations.findMany.mockResolvedValue([]);
    const res = await svc.operationPage('u', T, [], 'snap', {} as never);
    expect(res).toMatchObject({ items: [], next_cursor: null });
    expect(
      prisma.message_recipient_operations.findMany.mock.calls[0][0].take,
    ).toBe(26);
  });
});

describe('inbox', () => {
  it('is empty when the caller has no recipient school', async () => {
    const { prisma, svc } = mk();
    (inboxScope.recipientOrganizationIds as jest.Mock).mockResolvedValue([]);
    expect(await svc.inbox('u', T, {} as never)).toEqual({
      items: [],
      next_cursor: null,
    });
    expect(prisma.message_recipient_operations.findMany).not.toHaveBeenCalled();
  });

  it('shows only still-entitled items but pages on the raw cursor', async () => {
    const { prisma, svc } = mk();
    (inboxScope.recipientOrganizationIds as jest.Mock).mockResolvedValue([O]);
    prisma.message_recipient_operations.findMany.mockResolvedValue([
      inboxRow('z'),
      inboxRow('y'),
    ]);
    (inboxScope.filterCurrentlyEntitled as jest.Mock).mockImplementation(
      async (_p, _a, items) => items.slice(1),
    );
    const res = await svc.inbox('u', T, { limit: 1, cursor: 'zz' } as never);
    expect(res.items).toHaveLength(0);
    expect(res.next_cursor).toBe('z');
    expect(
      prisma.message_recipient_operations.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: { in: [O] },
      recipient_user_id: 'u',
      dispatch_state: 'dispatched',
      id: { lt: 'zz' },
    });
  });

  it('returns entitled items with no next cursor on the last page', async () => {
    const { prisma, svc } = mk();
    (inboxScope.recipientOrganizationIds as jest.Mock).mockResolvedValue([O]);
    prisma.message_recipient_operations.findMany.mockResolvedValue([
      inboxRow('z'),
    ]);
    (inboxScope.filterCurrentlyEntitled as jest.Mock).mockImplementation(
      async (_p, _a, items) => items,
    );
    const res = await svc.inbox('u', T, {} as never);
    expect(res.items[0]).toMatchObject({ operation_id: 'z', body: 'hi' });
    expect(res.next_cursor).toBeNull();
  });
});

describe('markRead', () => {
  it('404s for a missing row or one the caller is no longer entitled to', async () => {
    const { prisma, svc } = mk();
    (inboxScope.recipientOrganizationIds as jest.Mock).mockResolvedValue([O]);
    prisma.message_recipient_operations.findFirst.mockResolvedValue(null);
    await expect(svc.markRead('u', T, 'op')).rejects.toThrow();
    prisma.message_recipient_operations.findFirst.mockResolvedValue(
      inboxRow('op'),
    );
    (inboxScope.filterCurrentlyEntitled as jest.Mock).mockResolvedValue([]);
    await expect(svc.markRead('u', T, 'op')).rejects.toThrow();
    expect(
      prisma.message_recipient_operations.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('marks unread items read once and returns the fresh row', async () => {
    const { prisma, svc } = mk();
    (inboxScope.recipientOrganizationIds as jest.Mock).mockResolvedValue([O]);
    prisma.message_recipient_operations.findFirst
      .mockResolvedValueOnce(inboxRow('op'))
      .mockResolvedValueOnce(
        inboxRow('op', {
          read_state: 'read',
          read_at: new Date('2026-01-02T00:00:00Z'),
        }),
      );
    (inboxScope.filterCurrentlyEntitled as jest.Mock).mockImplementation(
      async (_p, _a, items) => items,
    );
    const res = await svc.markRead('u', T, 'op');
    expect(res).toMatchObject({
      read_state: 'read',
      read_at: '2026-01-02T00:00:00.000Z',
    });
    expect(
      prisma.message_recipient_operations.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      id: 'op',
      tenant_id: T,
      recipient_user_id: 'u',
      read_state: 'unread',
    });
  });

  it('falls back to the pre-update row when the reload is empty', async () => {
    const { prisma, svc } = mk();
    (inboxScope.recipientOrganizationIds as jest.Mock).mockResolvedValue([O]);
    prisma.message_recipient_operations.findFirst
      .mockResolvedValueOnce(inboxRow('op'))
      .mockResolvedValueOnce(null);
    (inboxScope.filterCurrentlyEntitled as jest.Mock).mockImplementation(
      async (_p, _a, items) => items,
    );
    expect((await svc.markRead('u', T, 'op')).operation_id).toBe('op');
  });
});
