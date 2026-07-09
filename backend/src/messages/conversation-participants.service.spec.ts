import { Test, TestingModule } from '@nestjs/testing';
import { ConversationParticipantsService } from './conversation-participants.service';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesConversationsService } from './messages-conversations.service';

describe('ConversationParticipantsService', () => {
  let service: ConversationParticipantsService;
  let prisma: {
    conversation_participants: { createMany: jest.Mock; updateMany: jest.Mock };
    profiles: { findMany: jest.Mock };
  };
  let conversations: { verifyParticipant: jest.Mock };

  beforeEach(async () => {
    prisma = {
      conversation_participants: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // By default every requested id resolves to an in-tenant profile.
      profiles: {
        findMany: jest.fn().mockResolvedValue([{ id: 'u-2' }, { id: 'u-3' }]),
      },
    };
    conversations = {
      verifyParticipant: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationParticipantsService,
        { provide: PrismaService, useValue: prisma },
        { provide: MessagesConversationsService, useValue: conversations },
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
    expect(conversations.verifyParticipant).toHaveBeenCalledWith(
      'c-1',
      'u-1',
      't-1',
    );
    // The ids are validated against profiles in the caller's tenant. The
    // lookup is de-duplicated first, so the `in` set and the explicit `take`
    // bound are both the unique id count (here 2).
    expect(prisma.profiles.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['u-2', 'u-3'] }, tenant_id: 't-1' },
      select: { id: true },
      take: 2,
    });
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
        data: { left_at: null, role: 'member' },
      }),
    );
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
    expect(res).toEqual({ success: true, added: 0 });
  });

  it('soft-removes a participant (sets left_at), tenant-scoped', async () => {
    const res = await service.removeParticipant('c-1', 'u-2', 'u-1', 't-1');
    expect(conversations.verifyParticipant).toHaveBeenCalledWith(
      'c-1',
      'u-1',
      't-1',
    );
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

  it('refuses to mutate when the caller is not a participant', async () => {
    conversations.verifyParticipant.mockRejectedValueOnce(
      new Error('not a participant'),
    );
    await expect(
      service.addParticipants('c-1', ['u-2'], 'intruder', 't-1'),
    ).rejects.toThrow('not a participant');
    expect(prisma.conversation_participants.createMany).not.toHaveBeenCalled();
  });
});
