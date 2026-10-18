import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceOrgMgmtController } from './finance-org-mgmt.controller';
import { FinanceOrgMgmtService } from './finance-org-mgmt.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

const organizationScope = { tenantWide: false, organizationIds: ['o-1'] };
const req = {
  user: { sub: 'u-1' },
  organizationScope,
} as unknown as RoleScopedRequest;

describe('FinanceOrgMgmtController', () => {
  let controller: FinanceOrgMgmtController;
  let svc: jest.Mocked<FinanceOrgMgmtService>;

  beforeEach(async () => {
    svc = {
      getBillingContact: jest.fn().mockResolvedValue(null),
      setBillingContact: jest.fn().mockResolvedValue({ success: true }),
      availableTenants: jest.fn().mockResolvedValue([]),
      listInstitutions: jest.fn().mockResolvedValue([]),
      addInstitution: jest.fn().mockResolvedValue({ id: 'oi-1' }),
      removeInstitution: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceOrgMgmtService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceOrgMgmtController],
      providers: [{ provide: FinanceOrgMgmtService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceOrgMgmtController);
  });

  afterEach(() => jest.clearAllMocks());

  it('billing-contact get/set delegate with the sub', async () => {
    await controller.getBillingContact(req, 'o-1');
    expect(svc.getBillingContact).toHaveBeenCalledWith(
      'u-1',
      'o-1',
      organizationScope,
    );
    const dto = { name: 'Jane', email: 'b@x.com' };
    await controller.setBillingContact(req, 'o-1', dto);
    expect(svc.setBillingContact).toHaveBeenCalledWith(
      'u-1',
      'o-1',
      dto,
      organizationScope,
    );
  });

  it('keeps tenant-bound billing-contact aliases off the platform role', () => {
    for (const handler of [
      FinanceOrgMgmtController.prototype.getBillingContact,
      FinanceOrgMgmtController.prototype.setBillingContact,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([
        UserRole.ADMIN,
        UserRole.FINANCE,
      ]);
    }
  });

  it('preserves platform-only cross-tenant organization routes', () => {
    for (const handler of [
      FinanceOrgMgmtController.prototype.availableTenants,
      FinanceOrgMgmtController.prototype.listInstitutions,
      FinanceOrgMgmtController.prototype.addInstitution,
      FinanceOrgMgmtController.prototype.removeInstitution,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([
        UserRole.PLATFORM_ADMIN,
      ]);
    }
  });

  it('list-institutions delegates by orgId', async () => {
    await controller.listInstitutions('o-1');
    expect(svc.listInstitutions).toHaveBeenCalledWith('o-1');
  });

  it('available-tenants + remove-institution delegate by ids', async () => {
    await controller.availableTenants('o-1');
    expect(svc.availableTenants).toHaveBeenCalledWith('o-1');
    await controller.removeInstitution('o-1', 't-1');
    expect(svc.removeInstitution).toHaveBeenCalledWith('o-1', 't-1');
    await controller.addInstitution('o-1', { tenantId: 't-2' });
    expect(svc.addInstitution).toHaveBeenCalledWith('o-1', { tenantId: 't-2' });
  });

  it('falls back to empty sub when JWT has none', async () => {
    await expect(async () =>
      controller.getBillingContact(requestFixture({ user: {} }), 'o-1'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.getBillingContact).not.toHaveBeenCalled();
  });
});
