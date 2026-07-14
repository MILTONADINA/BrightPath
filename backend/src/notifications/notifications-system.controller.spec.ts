import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsSystemController } from './notifications-system.controller';
import { NotificationsSystemService } from './notifications-system.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('NotificationsSystemController', () => {
  let controller: NotificationsSystemController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = { listSystem: jest.fn(), markSystemRead: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsSystemController],
      providers: [{ provide: NotificationsSystemService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(NotificationsSystemController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('listSystem delegates with the caller sub', async () => {
    service.listSystem.mockResolvedValue([]);
    const user = { sub: 'u-1', tenant_id: 't-1' };
    const res = await controller.listSystem(user as never);
    expect(service.listSystem).toHaveBeenCalledWith('u-1');
    expect(res).toEqual([]);
  });

  it('markSystemRead delegates with the caller sub and id', async () => {
    const row = { id: 'n-1' };
    service.markSystemRead.mockResolvedValue(row);
    const user = { sub: 'u-1', tenant_id: 't-1' };
    const res = await controller.markSystemRead('n-1', user as never);
    expect(service.markSystemRead).toHaveBeenCalledWith('u-1', 'n-1');
    expect(res).toBe(row);
  });
});
