import { authenticatedRequestFixture } from '../../test/request-fixture';
import { ForbiddenException, INestApplication } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { CommunicationService } from './communication.service';
import { CommunicationMessagesReadController } from './communication-messages-read.controller';
import { CommunicationModule } from './communication.module';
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

    it('serves the literal stats route before the competing messages/:id route', async () => {
      // Drive Nest's real router using the controller order declared by the
      // production module. A source-order regex stayed green even when another
      // controller captured "stats" and ParseUUIDPipe returned 400.
      const declaredControllers =
        (Reflect.getMetadata(
          MODULE_METADATA.CONTROLLERS,
          CommunicationModule,
        ) as unknown[]) ?? [];
      const competingControllers = declaredControllers.filter(
        (candidate) =>
          candidate === MessagesController ||
          candidate === CommunicationMessagesReadController,
      );
      const stats = { sent: 12, received: 34, unread: 5, total: 46 };
      const routingModule = await Test.createTestingModule({
        controllers: competingControllers,
        providers: [
          {
            provide: MessagesService,
            useValue: {
              ...mockService,
              getStats: jest.fn().mockResolvedValue(stats),
            },
          },
          {
            provide: CommunicationService,
            useValue: { getMessage: jest.fn() },
          },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({
          canActivate: (context: {
            switchToHttp(): { getRequest(): { user?: unknown } };
          }) => {
            context.switchToHttp().getRequest().user = req.user;
            return true;
          },
        })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      const app: INestApplication = routingModule.createNestApplication();

      await app.init();
      const res = await request(app.getHttpServer())
        .get('/communication/messages/stats')
        .expect(200);
      expect(res.status).toBe(200);
      expect(res.body).toEqual(stats);
      await app.close();
    });

    it('refuses with 403 when the JWT has no tenant claim', async () => {
      await expect(
        (async () =>
          controller.getStats(
            authenticatedRequestFixture({ user: { sub: 'u1' } }),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(service.getStats).not.toHaveBeenCalled();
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

  // === Missing tenant_id is refused (403), never forwarded as '' ===
  describe('undefined tenant_id is refused', () => {
    it('markAsRead with undefined tenant_id', async () => {
      await expect(
        (async () =>
          controller.markAsRead(
            'm1',
            authenticatedRequestFixture({ user: { sub: 'u1' } }),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(service.markAsRead).not.toHaveBeenCalled();
    });
    it('markAsUnread with undefined tenant_id', async () => {
      await expect(
        (async () =>
          controller.markAsUnread(
            'm1',
            authenticatedRequestFixture({ user: { sub: 'u1' } }),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(service.markAsUnread).not.toHaveBeenCalled();
    });
    it('getThread with undefined tenant_id', async () => {
      await expect(
        (async () =>
          controller.getThread(
            'm1',
            authenticatedRequestFixture({ user: { sub: 'u1' } }),
          ))(),
      ).rejects.toThrow(ForbiddenException);
      expect(service.getThread).not.toHaveBeenCalled();
    });
  });
});
