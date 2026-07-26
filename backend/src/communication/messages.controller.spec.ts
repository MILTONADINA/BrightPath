import { readFileSync } from 'fs';
import { join } from 'path';
import { Test, TestingModule } from '@nestjs/testing';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

// F-017 dedup: MessagesController now only owns the non-overlapping read-state
// and thread routes (markAsRead/postMarkAsRead/markAsUnread/getThread). The
// list/single-read/send/delete handlers were removed because they shadowed the
// validated, role-aware CommunicationMessagesReadController / Communication
// controllers — so this spec no longer exercises create/findAll/findOne/delete.
describe('MessagesController (communication)', () => {
  let controller: MessagesController;
  let service: typeof mockService;

  const mockService = {
    markAsRead: jest.fn(),
    markAsUnread: jest.fn(),
    getThread: jest.fn(),
    getStats: jest.fn(),
  };

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MessagesController],
      providers: [{ provide: MessagesService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<MessagesController>(MessagesController);
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET stats', () => {
    it('passes the caller sub + tenant from the JWT to the service', async () => {
      const stats = { sent: 12, received: 34, unread: 5, total: 46 };
      service.getStats.mockResolvedValue(stats);

      await expect(controller.getStats(req)).resolves.toEqual(stats);
      // Never trusts a client-supplied user/tenant id — both come off the JWT.
      expect(service.getStats).toHaveBeenCalledWith('u1', 't1');
    });

    it('declares stats BEFORE every :id route so the literal segment wins', () => {
      // Nest/Express match in declaration order. If `stats` slips below the
      // `:id` handlers, CommunicationMessagesReadController's
      // @Get('messages/:id') ParseUUIDPipe rejects "stats" with a 400 and the
      // portal's four KPI cards silently fall back to 0 again.
      const src = readFileSync(
        join(__dirname, 'messages.controller.ts'),
        'utf8',
      );
      const statsAt = src.indexOf("@Get('stats')");
      expect(statsAt).toBeGreaterThan(-1);
      for (const idRoute of [
        "@Patch(':id/read')",
        "@Post(':id/read')",
        "@Post(':id/unread')",
        "@Get(':id/thread')",
      ]) {
        expect(src.indexOf(idRoute)).toBeGreaterThan(statsAt);
      }
    });

    it('falls back to an empty tenant when the JWT has no tenant claim', async () => {
      service.getStats.mockResolvedValue({});
      await controller.getStats({ user: { sub: 'u1' } } as any);
      // The service turns '' into a 403 rather than letting '' hit a @db.Uuid
      // column (Postgres cast error -> 500).
      expect(service.getStats).toHaveBeenCalledWith('u1', '');
    });
  });

  describe('read-state + thread routes', () => {
    it('should mark as read (PATCH)', async () => {
      service.markAsRead.mockResolvedValue({ success: true });
      await expect(controller.markAsRead('m1', req)).resolves.toEqual({
        success: true,
      });
      expect(service.markAsRead).toHaveBeenCalledWith('m1', 'u1', 't1');
    });

    it('should mark as read (POST alias)', async () => {
      service.markAsRead.mockResolvedValue({ success: true });
      await expect(controller.postMarkAsRead('m1', req)).resolves.toEqual({
        success: true,
      });
      expect(service.markAsRead).toHaveBeenCalledWith('m1', 'u1', 't1');
    });

    it('should mark as unread', async () => {
      service.markAsUnread.mockResolvedValue({ success: true });
      await expect(controller.markAsUnread('m1', req)).resolves.toEqual({
        success: true,
      });
      expect(service.markAsUnread).toHaveBeenCalledWith('m1', 'u1', 't1');
    });

    it('should get thread', async () => {
      service.getThread.mockResolvedValue({ root: {}, replies: [] });
      await expect(controller.getThread('m1', req)).resolves.toBeDefined();
      expect(service.getThread).toHaveBeenCalledWith('m1', 'u1', 't1');
    });
  });

  // === Branch: undefined tenant_id triggers ?? '' fallback ===
  describe('undefined tenant_id fallback', () => {
    it('markAsRead with undefined tenant_id', async () => {
      service.markAsRead.mockResolvedValue({});
      await controller.markAsRead('m1', { user: { sub: 'u1' } } as any);
      expect(service.markAsRead).toHaveBeenCalledWith('m1', 'u1', '');
    });
    it('markAsUnread with undefined tenant_id', async () => {
      service.markAsUnread.mockResolvedValue({});
      await controller.markAsUnread('m1', { user: { sub: 'u1' } } as any);
      expect(service.markAsUnread).toHaveBeenCalledWith('m1', 'u1', '');
    });
    it('getThread with undefined tenant_id', async () => {
      service.getThread.mockResolvedValue({});
      await controller.getThread('m1', { user: { sub: 'u1' } } as any);
      expect(service.getThread).toHaveBeenCalledWith('m1', 'u1', '');
    });
  });
});
