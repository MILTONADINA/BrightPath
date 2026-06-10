import { Test, TestingModule } from '@nestjs/testing';
import { ConversationParticipantsService } from './conversation-participants.service';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesConversationsService } from './messages-conversations.service';

describe('ConversationParticipantsService', () => {
  let service: ConversationParticipantsService;
  let prisma: {
    conversation_participants: { createMany: jest.Mock; updateMany: jest.Mock };
  };
  let conversations: { verifyParticipant: jest.Mock };

  beforeEach(async () => {
    prisma = {
      conversation_participants: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
