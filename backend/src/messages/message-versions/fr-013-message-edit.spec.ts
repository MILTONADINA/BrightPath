/**
 * FR-013 (BP-MESSAGE-EDIT-001 / BP-MESSAGE-EDIT-AC-001): an edit appends an
 * authorized version under the current audience and editing policy, keeps
 * prior content and accepted attachment identities, rejects an unauthorized
 * sender or stale base, and never broadens the original audience.
 */
import { appendMessageEdit } from './message-edit.helper';
import { MessageVersionsService } from './message-versions.service';
import { narrowedAudience } from './message-version-snapshot.helper';
import { ErrorCode } from '../../common/errors/error-codes';

const TENANT = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-000000000a01';
const SENDER = '00000000-0000-4000-8000-000000000b01';
const OTHER = '00000000-0000-4000-8000-000000000b02';
const LEFT = '00000000-0000-4000-8000-000000000b03';
const MSG = '00000000-0000-4000-8000-000000000c01';
const CONV = '00000000-0000-4000-8000-000000000e01';
const ATTACHMENTS = { files: [{ file_id: 'f-accepted-1' }] };

function makeMessagePrisma(participants: string[] = [SENDER, OTHER]) {
  const versions: Record<string, unknown>[] = [];
  const message = {
    id: MSG,
    tenant_id: TENANT,
    conversation_id: CONV,
    sender_id: SENDER,
    content: 'Original text',
    attachments: ATTACHMENTS,
    is_deleted: false,
  };
  const prisma = {
    message,
    versions,
    conversation_messages: {
      findFirst: jest
        .fn()
        .mockImplementation(() => Promise.resolve({ ...message })),
      findFirstOrThrow: jest
        .fn()
        .mockImplementation(() => Promise.resolve({ ...message, users: {} })),
      update: jest.fn().mockImplementation(({ data }) => {
        Object.assign(message, data);
        return Promise.resolve({ ...message, users: {} });
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    conversation_participants: {
      findMany: jest
        .fn()
        .mockImplementation(() =>
          Promise.resolve(participants.map((user_id) => ({ user_id }))),
        ),
      findFirst: jest.fn().mockResolvedValue({ id: 'p1' }),
    },
    conversations: {
      findFirst: jest.fn().mockResolvedValue({ is_archived: false }),
    },
    profiles: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: ORG }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: ORG }]),
    },
    evidence_holds: { findFirst: jest.fn().mockResolvedValue(null) },
    message_versions: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        const match = versions
          .filter((v) => !where.intent_id || v.intent_id === where.intent_id)
          .sort((a, b) => (b.version_no as number) - (a.version_no as number));
        return Promise.resolve(match[0] ?? null);
      }),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockImplementation(({ data }) => {
        const row = {
          id: `mv-${versions.length + 1}`,
          created_at: new Date(),
          evidence_held: false,
          ...data,
        };
        versions.push(row);
        return Promise.resolve(row);
      }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
    // The row lock an edit takes first (feature 55 GR-12).
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

const edit = (overrides: Record<string, unknown> = {}) => ({
  messageId: MSG,
  tenantId: TENANT,
  actorId: SENDER,
  body: 'Edited text',
  baseVersion: 1 as number | undefined,
  intentId: '00000000-0000-4000-8000-000000000d01' as string | undefined,
  ...overrides,
});

describe('FR-013 message edit', () => {
  it('is denied by release admission before any domain read (LB-07-COMMS)', async () => {
    const prisma = makeMessagePrisma();
    await expect(
      new MessageVersionsService(prisma as never).edit(
        MSG,
        { body: 'x', baseVersion: 1, intentId: undefined },
        { id: SENDER, tenantId: TENANT },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('appends version 2 and preserves the original as version 1 with its attachments', async () => {
    const prisma = makeMessagePrisma();
    const result = await appendMessageEdit(prisma as never, edit());
    expect(result.version).toMatchObject({
      version_no: 2,
      kind: 'EDIT',
      content: 'Edited text',
    });
    expect(prisma.versions[0]).toMatchObject({
      version_no: 1,
      kind: 'ORIGINAL',
      content: 'Original text',
      attachments: ATTACHMENTS,
    });
    expect(prisma.versions[1].attachments).toEqual(ATTACHMENTS);
    expect(prisma.conversation_messages.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: MSG, tenant_id: TENANT },
        data: expect.not.objectContaining({ attachments: expect.anything() }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'message.edit',
        school_id: ORG,
        tenant_id: TENANT,
      }),
    });
  });

  it('rejects an unauthorized sender without writing', async () => {
    const prisma = makeMessagePrisma();
    await expect(
      appendMessageEdit(prisma as never, edit({ actorId: OTHER })),
    ).rejects.toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
    });
    expect(prisma.versions).toHaveLength(0);
  });

  it('rejects a stale base with 409 and keeps the current version', async () => {
    const prisma = makeMessagePrisma();
    await appendMessageEdit(prisma as never, edit());
    await expect(
      appendMessageEdit(
        prisma as never,
        edit({
          body: 'Second',
          baseVersion: 1,
          intentId: '00000000-0000-4000-8000-000000000d02',
        }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.MESSAGE_VERSION_STALE_BASE });
    expect(prisma.versions).toHaveLength(2);
  });

  it('an edit without a base version is rejected as stale (legacy PATCH)', async () => {
    const prisma = makeMessagePrisma();
    await expect(
      appendMessageEdit(prisma as never, edit({ baseVersion: undefined })),
    ).rejects.toMatchObject({ code: ErrorCode.MESSAGE_VERSION_STALE_BASE });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('replays the same intent and rejects the intent reused for different content', async () => {
    const prisma = makeMessagePrisma();
    await appendMessageEdit(prisma as never, edit());
    const replay = await appendMessageEdit(prisma as never, edit());
    expect(replay.replayed).toBe(true);
    expect(prisma.versions).toHaveLength(2);
    await expect(
      appendMessageEdit(
        prisma as never,
        edit({ body: 'Other', baseVersion: 2 }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.MESSAGE_INTENT_CONFLICT });
  });

  it('never broadens the audience: someone who joined later is not added', async () => {
    const prisma = makeMessagePrisma([SENDER, OTHER]);
    await appendMessageEdit(prisma as never, edit());
    prisma.conversation_participants.findMany.mockResolvedValue(
      [SENDER, OTHER, LEFT].map((user_id) => ({ user_id })),
    );
    const second = await appendMessageEdit(
      prisma as never,
      edit({
        body: 'Third',
        baseVersion: 2,
        intentId: '00000000-0000-4000-8000-000000000d03',
      }),
    );
    expect(second.version.audience_user_ids).toEqual([SENDER, OTHER].sort());
    expect(narrowedAudience([SENDER, OTHER], [SENDER])).toEqual([SENDER]);
  });

  it('a sender who left the conversation cannot edit (current audience policy)', async () => {
    const prisma = makeMessagePrisma([OTHER]);
    await expect(
      appendMessageEdit(prisma as never, edit()),
    ).rejects.toMatchObject({
      code: ErrorCode.MESSAGE_EDIT_POLICY_DENIED,
    });
  });

  it('an archived conversation or an unresolved school refuses edits', async () => {
    const archived = makeMessagePrisma();
    archived.conversations.findFirst.mockResolvedValue({ is_archived: true });
    await expect(
      appendMessageEdit(archived as never, edit()),
    ).rejects.toMatchObject({
      code: ErrorCode.MESSAGE_EDIT_POLICY_DENIED,
    });
    const noSchool = makeMessagePrisma();
    noSchool.profiles.findFirst.mockResolvedValue({ organization_id: null });
    await expect(
      appendMessageEdit(noSchool as never, edit()),
    ).rejects.toMatchObject({
      code: ErrorCode.MESSAGE_EDIT_POLICY_DENIED,
    });
  });
});
