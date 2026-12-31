import { Test, TestingModule } from '@nestjs/testing';
import { ConversationParticipantsService } from './conversation-participants.service';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { CONVERSATION_GROUP_MANAGE_GRANTS } from './conversation-group-manage-grants';

describe('ConversationParticipantsService', () => {
  let service: ConversationParticipantsService;
  let prisma: {
    conversation_participants: {
      createMany: jest.Mock;
      updateMany: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
    };
    conversations: { findFirst: jest.Mock; updateMany: jest.Mock };
    profiles: { findMany: jest.Mock; findFirst: jest.Mock };
    audit_logs: { createMany: jest.Mock };
    $transaction: jest.Mock;
    $executeRaw: jest.Mock;
  };
  let conversations: { verifyParticipant: jest.Mock };
  let sendPolicy: { assertGroupAudience: jest.Mock };
  let grants: { isGranted: jest.Mock };

  beforeEach(async () => {
    prisma = {
      conversation_participants: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ role: 'admin' }),
        // Nobody requested is an active member yet.
        findMany: jest.fn().mockResolvedValue([]),
      },
      // By default the caller `u-1` created the group (FR-029 rule 1).
      conversations: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ created_by: 'u-1', type: 'group' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      // By default every requested id resolves to an in-tenant profile.
      profiles: {
        findMany: jest.fn().mockResolvedValue(
          ['u-1', 'u-2', 'u-3'].map((id) => ({
            id,
            organization_id: 'school-1',
          })),
        ),
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
      },
      // Interactive transaction: hand the callback the same client so the
      // reactivate + insert writes are exercised (and asserted) as one unit.
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      // The removal's membership lock.
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    conversations = {
      verifyParticipant: jest.fn().mockResolvedValue(undefined),
    };
    sendPolicy = {
      assertGroupAudience: jest.fn().mockResolvedValue(undefined),
    };
    // FR-029 rule 1: by default the caller holds the group-manage grant.
    grants = { isGranted: jest.fn().mockResolvedValue(true) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationParticipantsService,
        { provide: PrismaService, useValue: prisma },
        { provide: MessagesConversationsService, useValue: conversations },
        { provide: ConversationSendPolicyService, useValue: sendPolicy },
        { provide: CONVERSATION_GROUP_MANAGE_GRANTS, useValue: grants },
      ],
    }).compile();
    service = module.get(ConversationParticipantsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('adds de-duplicated participants after verifying the caller', async () => {
    const res = await service.addParticipants(
      'c-1',
      ['u-2', 'u-2', 'u-3'],
      'u-1',
      't-1',
    );
    // FR-029 rule 1: a group asks the grant for the creator's school.
    expect(grants.isGranted).toHaveBeenCalledWith({
      tenantId: 't-1',
      organizationId: 'school-1',
      actorId: 'u-1',
    });
    // The ids are validated against profiles in the caller's tenant. The
    // lookup is de-duplicated first, so the `in` set and the explicit `take`
    // bound are both the unique id count (here 2).
    expect(prisma.profiles.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['u-2', 'u-3'] }, tenant_id: 't-1' },
      select: { id: true },
      take: 2,
    });
    expect(sendPolicy.assertGroupAudience).toHaveBeenCalledWith(
      ['u-2', 'u-3'],
      'u-1',
      't-1',
    );
    const data =
      prisma.conversation_participants.createMany.mock.calls[0][0].data;
    expect(data.map((d: { user_id: string }) => d.user_id)).toEqual([
      'u-2',
      'u-3',
    ]);
    expect(
      data.every((d: { tenant_id: string }) => d.tenant_id === 't-1'),
    ).toBe(true);
    expect(res).toEqual({ success: true, added: 2 });
    // Reactivates any previously-departed rows (clears left_at) so a member who
    // left can rejoin — createMany(skipDuplicates) alone would skip them.
    expect(prisma.conversation_participants.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          conversation_id: 'c-1',
          user_id: { in: ['u-2', 'u-3'] },
          left_at: { not: null },
        }),
        data: { left_at: null, role: 'member', joined_at: expect.any(Date) },
      }),
    );
  });

  it('reactivate + insert share one $transaction (atomic, no partial commit)', async () => {
    // Both writes must run inside the interactive transaction so a failure
    // between them can never leave reactivations committed without the inserts.
    const inTx: string[] = [];
    prisma.$transaction.mockImplementationOnce(
      async (cb: (tx: unknown) => unknown) => {
        const tx = {
          conversations: prisma.conversations,
          audit_logs: prisma.audit_logs,
          conversation_participants: {
            findMany: jest.fn().mockResolvedValue([]),
            updateMany: jest.fn().mockImplementation(() => {
              inTx.push('updateMany');
              return Promise.resolve({ count: 1 });
            }),
            createMany: jest.fn().mockImplementation(() => {
              inTx.push('createMany');
              return Promise.resolve({ count: 2 });
            }),
          },
        };
        return cb(tx);
      },
    );

    const res = await service.addParticipants(
      'c-1',
      ['u-2', 'u-3'],
      'u-1',
      't-1',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    // Both writes ran, in order, inside the single transaction callback and
    // NOT against the top-level client.
    expect(inTx).toEqual(['updateMany', 'createMany']);
    expect(prisma.conversation_participants.updateMany).not.toHaveBeenCalled();
    expect(prisma.conversation_participants.createMany).not.toHaveBeenCalled();
    expect(res).toEqual({ success: true, added: 2 });
  });

  it('drops user ids that belong to another tenant (IDOR guard)', async () => {
    // 'foreign' is requested but not returned by the tenant-scoped lookup.
    prisma.profiles.findMany.mockResolvedValueOnce([{ id: 'u-2' }]);
    prisma.conversation_participants.createMany.mockResolvedValueOnce({
      count: 1,
    });
    const res = await service.addParticipants(
      'c-1',
      ['u-2', 'foreign'],
      'u-1',
      't-1',
    );
    const data =
      prisma.conversation_participants.createMany.mock.calls[0][0].data;
    expect(data.map((d: { user_id: string }) => d.user_id)).toEqual(['u-2']);
    expect(res).toEqual({ success: true, added: 1 });
  });

  it('writes nothing when no requested id is in the caller tenant', async () => {
    prisma.profiles.findMany.mockResolvedValueOnce([]);
    const res = await service.addParticipants(
      'c-1',
      ['foreign-1', 'foreign-2'],
      'u-1',
      't-1',
    );
    expect(prisma.conversation_participants.createMany).not.toHaveBeenCalled();
    expect(sendPolicy.assertGroupAudience).not.toHaveBeenCalled();
    expect(res).toEqual({ success: true, added: 0 });
  });

  it('rejects a relationship-unauthorized participant before membership writes', async () => {
    sendPolicy.assertGroupAudience.mockRejectedValueOnce(
      new Error('recipient relationship denied'),
    );

    await expect(
      service.addParticipants('c-1', ['u-2'], 'u-1', 't-1'),
    ).rejects.toThrow('recipient relationship denied');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.conversation_participants.updateMany).not.toHaveBeenCalled();
    expect(prisma.conversation_participants.createMany).not.toHaveBeenCalled();
  });

  it('soft-removes a participant (sets left_at), tenant-scoped', async () => {
    const res = await service.removeParticipant('c-1', 'u-2', 'u-1', 't-1');
    expect(grants.isGranted).toHaveBeenCalled();
    expect(prisma.conversation_participants.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          conversation_id: 'c-1',
          user_id: 'u-2',
          tenant_id: 't-1',
          left_at: null,
        }),
        data: expect.objectContaining({ left_at: expect.any(Date) }),
      }),
    );
    expect(res).toEqual({ success: true });
  });

  it('takes the exclusive membership lock first, inside the removal transaction (FR-029)', async () => {
    const inTx: string[] = [];
    prisma.$transaction.mockImplementationOnce(
      async (cb: (tx: unknown) => unknown) =>
        cb({
          $executeRaw: jest.fn((query: { sql: string; values: unknown[] }) => {
            expect(query.sql).toContain('pg_advisory_xact_lock(');
            expect(query.sql).toContain('?::uuid, ?::uuid');
            expect(query.values).toEqual(['t-1', 'c-1']);
            inTx.push('lock');
            return Promise.resolve(1);
          }),
          audit_logs: {
            createMany: jest.fn(() => {
              inTx.push('record');
              return Promise.resolve({ count: 1 });
            }),
          },
          conversation_participants: {
            updateMany: jest.fn(() => {
              inTx.push('updateMany');
              return Promise.resolve({ count: 1 });
            }),
          },
        }),
    );

    await service.removeParticipant('c-1', 'u-2', 'u-1', 't-1');

    expect(inTx).toEqual(['lock', 'updateMany', 'record']);
    expect(prisma.conversation_participants.updateMany).not.toHaveBeenCalled();
  });

  it('refuses to add participants when the caller is a plain member', async () => {
    // Membership mutations are admin-only: a plain member must not be able to
    // pull a third party into a thread and expose its history to them.
    prisma.conversation_participants.findFirst.mockResolvedValueOnce({
      role: 'member',
    });
    prisma.conversations.findFirst.mockResolvedValueOnce({
      created_by: 'teacher-1',
      type: 'group',
    });
    grants.isGranted.mockResolvedValueOnce(false);
    await expect(
      service.addParticipants('c-1', ['u-3'], 'parent-1', 't-1'),
    ).rejects.toThrow('Only a group manager can change this group');
    expect(prisma.conversation_participants.createMany).not.toHaveBeenCalled();
    expect(prisma.profiles.findMany).not.toHaveBeenCalled();
  });

  it('refuses to evict another member when the caller is a plain member', async () => {
    prisma.conversation_participants.findFirst.mockResolvedValueOnce({
      role: 'member',
    });
    prisma.conversations.findFirst.mockResolvedValueOnce({
      created_by: 'teacher-1',
      type: 'group',
    });
    grants.isGranted.mockResolvedValueOnce(false);
    await expect(
      service.removeParticipant('c-1', 'teacher-1', 'parent-1', 't-1'),
    ).rejects.toThrow('Only a group manager can change this group');
    expect(prisma.conversation_participants.updateMany).not.toHaveBeenCalled();
  });

  it('lets a plain member remove themselves (leave)', async () => {
    prisma.conversation_participants.findFirst.mockResolvedValueOnce({
      role: 'member',
    });
    const res = await service.removeParticipant(
      'c-1',
      'parent-1',
      'parent-1',
      't-1',
    );
    expect(res).toEqual({ success: true });
    expect(prisma.conversation_participants.updateMany).toHaveBeenCalled();
  });

  it('accepts a grant holder whatever the participant role row says', async () => {
    // Legacy threads whose participant rows predate the role stamp.
    prisma.conversation_participants.findFirst.mockResolvedValueOnce({
      role: 'member',
    });
    prisma.conversations.findFirst.mockResolvedValueOnce({
      created_by: 'u-1',
      type: 'group',
    });
    const res = await service.addParticipants('c-1', ['u-2'], 'u-1', 't-1');
    expect(res).toEqual({ success: true, added: 2 });
    expect(prisma.conversations.findFirst).toHaveBeenCalledWith({
      where: { id: 'c-1', tenant_id: 't-1' },
      select: { created_by: true, type: true },
    });
  });

  it('refuses a creator who holds no group grant', async () => {
    grants.isGranted.mockResolvedValueOnce(false);
    await expect(
      service.addParticipants('c-1', ['u-2'], 'u-1', 't-1'),
    ).rejects.toThrow('Only a group manager can change this group');
    expect(prisma.conversation_participants.createMany).not.toHaveBeenCalled();
  });
});
