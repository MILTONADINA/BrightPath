import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsSentController } from './notifications-sent.controller';
import { NotificationsSentService } from './notifications-sent.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('NotificationsSentController', () => {
  let controller: NotificationsSentController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = { listSent: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsSentController],
      providers: [{ provide: NotificationsSentService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(NotificationsSentController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('forwards the caller sub to the service and ignores senderId param', async () => {
    service.listSent.mockResolvedValue([]);
    const user = { sub: 'u-1', tenant_id: 't-1' };
    const res = await controller.listSent(user as never, {
      senderId: 'someone-else',
    });
    expect(service.listSent).toHaveBeenCalledWith('u-1');
    expect(res).toEqual([]);
  });
});
