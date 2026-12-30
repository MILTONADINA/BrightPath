import { Test, TestingModule } from '@nestjs/testing';
import { ChildConsentPolicyController } from './child-consent-policy.controller';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ForbiddenException } from '@nestjs/common';

describe('ChildConsentPolicyController', () => {
  let controller: ChildConsentPolicyController;
  const service = {
    getPolicy: jest.fn(),
    updatePolicy: jest.fn(),
  };
  const req = {
    user: { sub: 'u1', tenant_id: 'tenant-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  };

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

  it('SEC-089 INV-TENANCY-002 ADR-006 refuses school-only changes to tenant-wide child policy', async () => {
    await expect(
      controller.updatePolicy(
        {
          ...req,
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        },
        { enabled: false },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.updatePolicy).not.toHaveBeenCalled();
  });

  it('rejects when tenant context is missing', async () => {
    try {
      await controller.getPolicy({ user: {} } as any);
      fail('should have thrown');
    } catch (e) {
      expect((e as DomainException).code).toBe(ErrorCode.TENANT_NOT_FOUND);
    }
  });

  // FR-002 (BP-AUDIT-SEARCH-001): the platform operator is denied school
  // content. Asserted on the route roles metadata, which RolesGuard enforces.
  it('FR-002: the platform operator role is not admitted to the child-consent policy routes', () => {
    const getRoles = (handler: (...args: never[]) => unknown) =>
      Reflect.getMetadata(ROLES_KEY, handler) as string[];
    expect(
      getRoles(ChildConsentPolicyController.prototype.getPolicy),
    ).not.toContain(UserRole.PLATFORM_ADMIN);
    expect(
      getRoles(ChildConsentPolicyController.prototype.updatePolicy),
    ).not.toContain(UserRole.PLATFORM_ADMIN);
  });
});
