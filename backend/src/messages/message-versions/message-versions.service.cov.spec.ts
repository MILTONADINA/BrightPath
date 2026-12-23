import { ErrorCode } from '../../common/errors/error-codes';
import {
  MessageVersionsService,
  toMessageVersionDto,
} from './message-versions.service';

jest.mock(
  '../../common/capabilities/durable-process-release-comms.capabilities',
  () => ({
    ...jest.requireActual(
      '../../common/capabilities/durable-process-release-comms.capabilities',
    ),
    assertDurableCommsOperationAdmitted: jest.fn(),
    assertDurableProcessCapability: jest.fn(),
  }),
);
jest.mock('./message-edit.helper', () => ({ appendMessageEdit: jest.fn() }));
jest.mock('./message-retract.helper', () => ({ retractMessage: jest.fn() }));
jest.mock('./message-version-snapshot.helper', () => ({
  ...jest.requireActual('./message-version-snapshot.helper'),
  resolveMessageOrganization: jest.fn().mockResolvedValue('org-1'),
}));

import { appendMessageEdit } from './message-edit.helper';
import { retractMessage } from './message-retract.helper';

const actor = { id: 'user-1', tenantId: 'tenant-1' };
const row = (over: Record<string, unknown> = {}) =>
  ({
    message_id: 'm1',
    version_no: 2,
    kind: 'EDIT',
    content: 'c',
    attachments: null,
    audience_user_ids: ['a', 'b'],
    editor_id: 'user-1',
    created_at: new Date('2026-01-01T00:00:00Z'),
    ...over,
  }) as never;

function makePrisma() {
  return {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'o' }]),
    },
    conversation_messages: { findFirst: jest.fn() },
    conversation_participants: { findFirst: jest.fn() },
    message_versions: { findFirst: jest.fn(), findMany: jest.fn() },
    // FR-006: nothing is restricted here.
    comm_moderation_restrictions: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('toMessageVersionDto attachment counting', () => {
  it.each([
    [[{ a: 1 }, { b: 2 }], 2],
    [{ files: [1, 2, 3] }, 3],
    [{ url: 'x' }, 1],
    [{ file_id: 'f' }, 1],
    [{ path: 'p' }, 1],
    [{}, 0],
    [null, 0],
    ['str', 0],
  ])('counts %j as %i', (attachments, expected) => {
    const dto = toMessageVersionDto(row({ attachments }), true);
    expect(dto.attachments_retained).toBe(expected);
    expect(dto.audience_size).toBe(2);
    expect(dto.replayed).toBe(true);
    expect(dto.created_at).toBe('2026-01-01T00:00:00.000Z');
  });
});

describe('MessageVersionsService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('edit delegates tenant-scoped to the edit helper', async () => {
    const prisma = makePrisma();
    (appendMessageEdit as jest.Mock).mockResolvedValue({
      version: row(),
      replayed: false,
    });
    const out = await new MessageVersionsService(prisma as never).edit(
      'm1',
      { body: 'b', baseVersion: 1, intentId: 'i' },
      actor,
    );
    expect(out.replayed).toBe(false);
    expect(appendMessageEdit).toHaveBeenCalledWith(prisma, {
      messageId: 'm1',
      tenantId: 'tenant-1',
      actorId: 'user-1',
      body: 'b',
      baseVersion: 1,
      intentId: 'i',
    });
  });

  it('retract maps the helper result to the retraction dto', async () => {
    const prisma = makePrisma();
    (retractMessage as jest.Mock).mockResolvedValue({
      version: row({ version_no: 3 }),
      evidenceHeld: true,
      replayed: true,
    });
    await expect(
      new MessageVersionsService(prisma as never).retract('m1', 'i', actor),
    ).resolves.toEqual({
      message_id: 'm1',
      retracted: true,
      version: 3,
      evidence_preserved: true,
      evidence_held: true,
      provider_cancellation: 'NOT_ATTEMPTED',
      replayed: true,
    });
  });

  describe('history', () => {
    it('hides a message that does not exist in the tenant', async () => {
      const prisma = makePrisma();
      prisma.conversation_messages.findFirst.mockResolvedValue(null);
      await expect(
        new MessageVersionsService(prisma as never).history(
          'm1',
          {} as never,
          actor,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
      expect(
        prisma.conversation_messages.findFirst.mock.calls[0][0].where,
      ).toEqual({
        id: 'm1',
        tenant_id: 'tenant-1',
      });
      expect(prisma.conversation_participants.findFirst).not.toHaveBeenCalled();
    });

    it('hides a message from a non-participant', async () => {
      const prisma = makePrisma();
      prisma.conversation_messages.findFirst.mockResolvedValue({
        conversation_id: 'c',
        sender_id: 's',
      });
      prisma.conversation_participants.findFirst.mockResolvedValue(null);
      await expect(
        new MessageVersionsService(prisma as never).history(
          'm1',
          {} as never,
          actor,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    });

    it('returns only the retraction marker after a retraction', async () => {
      const prisma = makePrisma();
      prisma.conversation_messages.findFirst.mockResolvedValue({
        conversation_id: 'c',
        sender_id: 's',
      });
      prisma.conversation_participants.findFirst.mockResolvedValue({ id: 'p' });
      prisma.message_versions.findFirst.mockResolvedValue(
        row({ kind: 'RETRACTION' }),
      );
      const out = await new MessageVersionsService(prisma as never).history(
        'm1',
        {} as never,
        actor,
      );
      expect(out.next_before_version).toBeNull();
      expect(out.data).toHaveLength(1);
      expect(out.data[0].kind).toBe('RETRACTION');
      expect(prisma.message_versions.findMany).not.toHaveBeenCalled();
    });

    it('pages audience-filtered versions with a cursor and a 100 cap', async () => {
      const prisma = makePrisma();
      prisma.conversation_messages.findFirst.mockResolvedValue({
        conversation_id: 'c',
        sender_id: 's',
      });
      prisma.conversation_participants.findFirst.mockResolvedValue({ id: 'p' });
      prisma.message_versions.findFirst.mockResolvedValue(row());
      prisma.message_versions.findMany.mockResolvedValue([
        row({ version_no: 5 }),
        row({ version_no: 4 }),
        row({ version_no: 3 }),
      ]);
      const out = await new MessageVersionsService(prisma as never).history(
        'm1',
        { limit: 2, before_version: 6 } as never,
        actor,
      );
      expect(out.data.map((d) => d.version)).toEqual([5, 4]);
      expect(out.next_before_version).toBe(4);
      const args = prisma.message_versions.findMany.mock.calls[0][0];
      expect(args.take).toBe(3);
      expect(args.where).toMatchObject({
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        audience_user_ids: { has: 'user-1' },
        version_no: { lt: 6 },
      });
    });

    it('uses the default page size and no cursor on the last page', async () => {
      const prisma = makePrisma();
      prisma.conversation_messages.findFirst.mockResolvedValue({
        conversation_id: 'c',
        sender_id: 's',
      });
      prisma.conversation_participants.findFirst.mockResolvedValue({ id: 'p' });
      prisma.message_versions.findFirst.mockResolvedValue(null);
      prisma.message_versions.findMany.mockResolvedValue([row()]);
      const out = await new MessageVersionsService(prisma as never).history(
        'm1',
        {} as never,
        actor,
      );
      expect(out.next_before_version).toBeNull();
      const args = prisma.message_versions.findMany.mock.calls[0][0];
      expect(args.take).toBe(26);
      expect(args.where.version_no).toBeUndefined();
      await new MessageVersionsService(prisma as never).history(
        'm1',
        { limit: 500 } as never,
        actor,
      );
      expect(prisma.message_versions.findMany.mock.calls[1][0].take).toBe(101);
    });
  });
});
