import { PrismaService } from '../prisma/prisma.service';
import { Test, TestingModule } from '@nestjs/testing';
import { MessagesInboxQueryController } from './messages-inbox-query.controller';
import { MessagesInboxQueryService } from './messages-inbox-query.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MessagesInboxQueryController', () => {
  let controller: MessagesInboxQueryController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      unreadCount: jest.fn(),
      search: jest.fn(),
      deliveryStatus: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MessagesInboxQueryController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
          },
        },
        { provide: MessagesInboxQueryService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MessagesInboxQueryController);
  });

  afterEach(() => jest.clearAllMocks());

  it('unreadCount delegates with the caller sub', async () => {
    service.unreadCount.mockResolvedValue({ count: 4 });
    const req = { user: { sub: 'u-1' } };
    const res = await controller.unreadCount(req as never);
    expect(service.unreadCount).toHaveBeenCalledWith('u-1');
    expect(res).toEqual({ count: 4 });
  });

  it('search delegates the sub and query term', async () => {
    service.search.mockResolvedValue([]);
    const req = { user: { sub: 'u-2' } };
    await controller.search({ query: 'trip' }, req as never);
    expect(service.search).toHaveBeenCalledWith('u-2', 'trip');
  });

  it('deliveryStatus delegates the sub and message id', async () => {
    service.deliveryStatus.mockResolvedValue([]);
    const req = { user: { sub: 'u-3' } };
    await controller.deliveryStatus('m-9', req as never);
    expect(service.deliveryStatus).toHaveBeenCalledWith('u-3', 'm-9');
  });
});
