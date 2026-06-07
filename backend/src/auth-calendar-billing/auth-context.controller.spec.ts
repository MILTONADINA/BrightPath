import { Test, TestingModule } from '@nestjs/testing';
import { AuthContextController } from './auth-context.controller';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { SupabaseGuard } from '../auth/supabase.guard';

describe('AuthContextController', () => {
  let controller: AuthContextController;
  let service: { getTenantId: jest.Mock };

  beforeEach(async () => {
    service = { getTenantId: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthContextController],
      providers: [{ provide: AuthCalendarBillingService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AuthContextController);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns the resolved tenant id', async () => {
    service.getTenantId.mockResolvedValue('t-1');
    const result = await controller.getContext({ sub: 'u-1' });
    expect(result).toEqual({ tenantId: 't-1' });
    expect(service.getTenantId).toHaveBeenCalledWith('u-1');
  });

  it('returns null tenant id when unresolved', async () => {
    service.getTenantId.mockResolvedValue(null);
    const result = await controller.getContext({ sub: 'u-1' });
    expect(result).toEqual({ tenantId: null });
  });
});
