import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConversationParticipantsController } from './conversation-participants.controller';
import { ConversationParticipantsService } from './conversation-participants.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ConversationParticipantsController', () => {
  let controller: ConversationParticipantsController;
  let participants: Record<string, jest.Mock>;

  beforeEach(async () => {
    participants = {
      addParticipants: jest.fn(),
      removeParticipant: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConversationParticipantsController],
      providers: [
        { provide: ConversationParticipantsService, useValue: participants },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ConversationParticipantsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('addParticipants forwards id, userIds, sub and tenant', async () => {
    participants.addParticipants.mockResolvedValue({ added: 2 });
    const req = { user: { sub: 'u-1', tenant_id: 't-1' } };
    const dto = { userIds: ['a', 'b'] } as never;
    const res = await controller.addParticipants('c-1', dto, req as never);
    expect(participants.addParticipants).toHaveBeenCalledWith(
      'c-1',
      ['a', 'b'],
      'u-1',
      't-1',
    );
    expect(res).toEqual({ added: 2 });
  });

  it('removeParticipant refuses with 403 when JWT omits the tenant', async () => {
    const req = { user: { sub: 'u-2' } };
    await expect(
      (async () =>
        controller.removeParticipant('c-2', 'target-2', req as never))(),
    ).rejects.toThrow(ForbiddenException);
    expect(participants.removeParticipant).not.toHaveBeenCalled();
  });
});
