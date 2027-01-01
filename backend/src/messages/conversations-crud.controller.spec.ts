import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConversationsCrudController } from './conversations-crud.controller';
import { ConversationsCrudService } from './conversations-crud.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ConversationsCrudController', () => {
  let controller: ConversationsCrudController;
  let crud: Record<string, jest.Mock>;

  beforeEach(async () => {
    crud = {
      editMessage: jest.fn(),
      deleteMessage: jest.fn(),
      createConversation: jest.fn(),
      listMessages: jest.fn(),
      sendMessage: jest.fn(),
      markRead: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConversationsCrudController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
          },
        },
        { provide: ConversationsCrudService, useValue: crud },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ConversationsCrudController);
  });

  afterEach(() => jest.clearAllMocks());

  it('editMessage forwards messageId, dto, sub and tenant', async () => {
    crud.editMessage.mockResolvedValue({ id: 'm-1' });
    const req = { user: { sub: 'u-1', tenant_id: 't-1' } };
    const dto = { content: 'edited' } as never;
    const res = await controller.editMessage('m-1', dto, req as never);
    expect(crud.editMessage).toHaveBeenCalledWith('m-1', dto, 'u-1', 't-1');
    expect(res).toEqual({ id: 'm-1' });
  });

  it('deleteMessage refuses with 403 when JWT omits the tenant', async () => {
    const req = { user: { sub: 'u-2' } };
    await expect(
      (async () => controller.deleteMessage('m-2', req as never))(),
    ).rejects.toThrow(ForbiddenException);
    expect(crud.deleteMessage).not.toHaveBeenCalled();
  });

  it('createConversation forwards dto, sub and tenant', async () => {
    crud.createConversation.mockResolvedValue({ id: 'c-1' });
    const req = { user: { sub: 'u-3', tenant_id: 't-3' } };
    const dto = { participantIds: ['x'] } as never;
    await controller.createConversation(dto, req as never);
    expect(crud.createConversation).toHaveBeenCalledWith(dto, 'u-3', 't-3');
  });

  it('listMessages parses a valid limit and passes before', async () => {
    crud.listMessages.mockResolvedValue([]);
    const req = { user: { sub: 'u-4', tenant_id: 't-4' } };
    await controller.listMessages('c-4', '10', 'cursor-1', req as never);
    expect(crud.listMessages).toHaveBeenCalledWith(
      'c-4',
      'u-4',
      't-4',
      10,
      'cursor-1',
    );
  });

  it('listMessages defaults limit to 50 when missing', async () => {
    crud.listMessages.mockResolvedValue([]);
    const req = { user: { sub: 'u-5', tenant_id: 't-5' } };
    await controller.listMessages('c-5', undefined, undefined, req as never);
    expect(crud.listMessages).toHaveBeenCalledWith(
      'c-5',
      'u-5',
      't-5',
      50,
      undefined,
    );
  });

  it('listMessages clamps non-positive / NaN limits back to 50', async () => {
    crud.listMessages.mockResolvedValue([]);
    const req = { user: { sub: 'u-6', tenant_id: 't-6' } };
    await controller.listMessages('c-6', '0', undefined, req as never);
    expect(crud.listMessages).toHaveBeenLastCalledWith(
      'c-6',
      'u-6',
      't-6',
      50,
      undefined,
    );
    await controller.listMessages('c-6', 'abc', undefined, req as never);
    expect(crud.listMessages).toHaveBeenLastCalledWith(
      'c-6',
      'u-6',
      't-6',
      50,
      undefined,
    );
  });

  it('sendMessage injects the conversation id from the path', async () => {
    crud.sendMessage.mockResolvedValue({ id: 'm-9' });
    const req = { user: { sub: 'u-7', tenant_id: 't-7' } };
    const dto = { content: 'hi' } as never;
    await controller.sendMessage('c-7', dto, req as never);
    expect(crud.sendMessage).toHaveBeenCalledWith(
      { content: 'hi', conversation_id: 'c-7' },
      'u-7',
      't-7',
    );
  });

  it('markRead forwards id, sub and tenant', async () => {
    crud.markRead.mockResolvedValue({ success: true });
    const req = { user: { sub: 'u-8', tenant_id: 't-8' } };
    await controller.markRead('c-8', req as never);
    expect(crud.markRead).toHaveBeenCalledWith('c-8', 'u-8', 't-8');
  });
});
