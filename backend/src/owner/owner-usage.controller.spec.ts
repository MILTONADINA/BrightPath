import { Test, TestingModule } from '@nestjs/testing';
import { OwnerUsageController } from './owner-usage.controller';
import { OwnerUsageService } from './owner-usage.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('OwnerUsageController', () => {
  let controller: OwnerUsageController;
  const service = {
    planCode: jest.fn(),
    latestUsage: jest.fn(),
  };

  const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OwnerUsageController],
      providers: [{ provide: OwnerUsageService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(OwnerUsageController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('planCode delegates with the JWT subject', () => {
    service.planCode.mockReturnValue({ planCode: 'premium' });
    const res = controller.planCode(req);
    expect(service.planCode).toHaveBeenCalledWith('user-1');
    expect(res).toEqual({ planCode: 'premium' });
  });

  it('latestUsage delegates with the JWT subject', () => {
    service.latestUsage.mockReturnValue({ student_count: 5, storage_gb: 0 });
    const res = controller.latestUsage(req);
    expect(service.latestUsage).toHaveBeenCalledWith('user-1');
    expect(res).toEqual({ student_count: 5, storage_gb: 0 });
  });
});
