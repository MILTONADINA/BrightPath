import { Test, TestingModule } from '@nestjs/testing';
import { SecurityLoginAttemptsController } from './security-login-attempts.controller';
import { SecurityLoginAttemptsService } from './security-login-attempts.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';

describe('SecurityLoginAttemptsController', () => {
  let controller: SecurityLoginAttemptsController;
  const service = {
    failedCount: jest.fn().mockResolvedValue({ count: 3 }),
    listForUser: jest.fn().mockResolvedValue([]),
  };
  const req = { user: { sub: 'caller-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityLoginAttemptsController],
      providers: [{ provide: SecurityLoginAttemptsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SameTenantUserGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SecurityLoginAttemptsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('failedCount delegates with the caller sub', async () => {
    const r = await controller.failedCount(req);
    expect(r).toEqual({ count: 3 });
    expect(service.failedCount).toHaveBeenCalledWith('caller-1');
  });

  it('listForUser delegates with caller + userId + limit', async () => {
    await controller.listForUser('user-2', { limit: 5 }, req);
    expect(service.listForUser).toHaveBeenCalledWith('caller-1', 'user-2', 5);
  });

  it('listForUser defaults the limit to 20 when omitted', async () => {
    await controller.listForUser('user-2', {}, req);
    expect(service.listForUser).toHaveBeenCalledWith('caller-1', 'user-2', 20);
  });
});
