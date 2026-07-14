import { Test, TestingModule } from '@nestjs/testing';
import { ImportRateLimitController } from './import-rate-limit.controller';
import { ImportRateLimitService } from './import-rate-limit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('ImportRateLimitController', () => {
  let controller: ImportRateLimitController;
  const service = { getConfig: jest.fn(), check: jest.fn() };
  const req = { user: { sub: 'u1' } } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ImportRateLimitController],
      providers: [{ provide: ImportRateLimitService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ImportRateLimitController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getConfig delegates with sub (ignores path tenantId)', () => {
    service.getConfig.mockResolvedValue({ maxInvitesPerHour: 100 });
    void controller.getConfig(req);
    expect(service.getConfig).toHaveBeenCalledWith('u1');
  });

  it('check delegates with sub + dto', () => {
    const dto = { requestedCount: 5 };
    void controller.check(dto, req);
    expect(service.check).toHaveBeenCalledWith('u1', dto);
  });
});
