import { Test, TestingModule } from '@nestjs/testing';
import { ChildConsentPolicyController } from './child-consent-policy.controller';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

describe('ChildConsentPolicyController', () => {
  let controller: ChildConsentPolicyController;
  const service = {
    getPolicy: jest.fn(),
    updatePolicy: jest.fn(),
  };
  const req = { user: { sub: 'u1', tenant_id: 'tenant-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChildConsentPolicyController],
      providers: [{ provide: ChildConsentPolicyService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ChildConsentPolicyController);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns the tenant policy', async () => {
    service.getPolicy.mockResolvedValue({ enabled: true });
    expect(await controller.getPolicy(req)).toEqual({ enabled: true });
    expect(service.getPolicy).toHaveBeenCalledWith('tenant-1');
  });

  it('passes the update dto through to the service', async () => {
    service.updatePolicy.mockResolvedValue({ enabled: true });
    const dto = { enabled: true, minor_age_threshold: 16 };
    await controller.updatePolicy(req, dto as any);
    expect(service.updatePolicy).toHaveBeenCalledWith('tenant-1', dto, 'u1');
  });

  it('rejects when tenant context is missing', async () => {
    try {
      await controller.getPolicy({ user: {} } as any);
      fail('should have thrown');
    } catch (e) {
      expect((e as DomainException).code).toBe(ErrorCode.TENANT_NOT_FOUND);
    }
  });
});
