import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MessagesThreadService } from './messages-thread.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * MessagesThreadService.markAsUnread — the mailbox "mark unread" action
 * (PATCH /communication/messages/:id/unread).
 *
 * Same SEC-1 contract as the rest of the service: the lookup is participation
 * AND tenant scoped (Prisma runs as service_role and bypasses RLS, so the
 * explicit tenant_id is the only isolation), a non-participant gets 404 rather
 * than 403 so message existence is never confirmed, and the flag is only ever
 * cleared on the caller's OWN delivery row — never on a co-recipient's.
 */
describe('MessagesThreadService', () => {
  let service: MessagesThreadService;

  const mockPrismaService = {
    messages: {
      findFirst: jest.fn(),
    },
    message_recipients: {
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesThreadService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<MessagesThreadService>(MessagesThreadService);
  });

  // resetAllMocks so a per-test resolved value cannot survive as a persistent
  // implementation in a later test.
  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('markAsUnread', () => {
    it('clears read_at on the caller own delivery row only', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({
        id: 'msg-1',
        sender_id: 'teacher-1',
      });
      mockPrismaService.message_recipients.updateMany.mockResolvedValue({
        count: 1,
      });

      await expect(
        service.markAsUnread('msg-1', 'user-1', 'tenant-1'),
      ).resolves.toEqual({ success: true, alreadyUnread: false });

      // recipient_id pins the write to the caller: without it, marking a
      // message unread would reset every co-recipient's read state too.
      expect(
        mockPrismaService.message_recipients.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          message_id: 'msg-1',
          recipient_id: 'user-1',
          tenant_id: 'tenant-1',
          read_at: { not: null },
        },
        data: { read_at: null },
      });
    });

    it('scopes the message lookup to the tenant and the caller participation', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({ id: 'msg-1' });
      mockPrismaService.message_recipients.updateMany.mockResolvedValue({
        count: 1,
      });

      await service.markAsUnread('msg-1', 'user-1', 'tenant-1');

      expect(mockPrismaService.messages.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'msg-1',
          tenant_id: 'tenant-1',
          OR: [
            { sender_id: 'user-1' },
            {
              message_recipients: {
                some: {
                  recipient_id: 'user-1',
                  tenant_id: 'tenant-1',
                  deleted_at: null,
                },
              },
            },
          ],
        },
      });
    });

    it('reports an already-unread message instead of failing (idempotent retry)', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue({ id: 'msg-1' });
      mockPrismaService.message_recipients.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.markAsUnread('msg-1', 'user-1', 'tenant-1'),
      ).resolves.toEqual({ success: true, alreadyUnread: true });
    });

    it('404s a non-participant (or foreign-tenant) message without writing', async () => {
      mockPrismaService.messages.findFirst.mockResolvedValue(null);

      await expect(
        service.markAsUnread('msg-other', 'snooper', 'tenant-1'),
      ).rejects.toThrow(
        new NotFoundException('Message with ID msg-other not found'),
      );

      // The read flag of a message the caller is not part of must stay untouched.
      expect(
        mockPrismaService.message_recipients.updateMany,
      ).not.toHaveBeenCalled();
    });
  });
});
