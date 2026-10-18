import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BillingOwnerController } from './billing-owner.controller';
import { BillingUsageHistoryService } from './billing-usage-history.service';
import { BillingCustomerOrgsService } from './billing-customer-orgs.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('BillingOwnerController', () => {
  let controller: BillingOwnerController;
  const usage = { history: jest.fn() };
  const customerOrgs = {
    create: jest.fn(),
    list: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingOwnerController],
      providers: [
        { provide: BillingUsageHistoryService, useValue: usage },
        { provide: BillingCustomerOrgsService, useValue: customerOrgs },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BillingOwnerController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('usageHistory delegates with the caller sub', () => {
    usage.history.mockReturnValue([{ date: '2026-01' }]);
    expect(controller.usageHistory(req)).toEqual([{ date: '2026-01' }]);
    expect(usage.history).toHaveBeenCalledWith('u1', 't1');
  });

  it('listCustomerOrganizations delegates with the caller sub', () => {
    customerOrgs.list.mockReturnValue([{ id: 'org1' }]);
    expect(controller.listCustomerOrganizations(req)).toEqual([{ id: 'org1' }]);
    expect(customerOrgs.list).toHaveBeenCalledWith('u1', 't1');
  });

  it('createOrganization delegates with the caller sub and dto', () => {
    customerOrgs.create.mockReturnValue({ id: 'org1' });
    const dto: any = { name: 'Acme' };
    expect(controller.createOrganization(req, dto)).toEqual({ id: 'org1' });
    expect(customerOrgs.create).toHaveBeenCalledWith('u1', dto, 't1');
  });

  it('updateOrganization delegates with the caller sub, route id and dto', () => {
    customerOrgs.update.mockReturnValue({ id: 'org1', name: 'Renamed' });
    const dto: any = { name: 'Renamed' };
    expect(controller.updateOrganization(req, 'org1', dto)).toEqual({
      id: 'org1',
      name: 'Renamed',
    });
    expect(customerOrgs.update).toHaveBeenCalledWith('u1', 'org1', dto, 't1');
  });

  it('falls back to an empty subject when the JWT user is absent', async () => {
    usage.history.mockReturnValue([]);
    await expect(async () =>
      controller.usageHistory(requestFixture({})),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(usage.history).not.toHaveBeenCalled();
  });

  it.each([
    'usageHistory',
    'listCustomerOrganizations',
    'createOrganization',
    'updateOrganization',
  ] as const)(
    '%s remains owner-scoped and excludes a tenantless platform admin',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        BillingOwnerController.prototype[method],
      );
      expect(roles).toHaveLength(1);
      expect(roles).toContain(UserRole.OWNER);
      expect(roles).not.toContain(UserRole.PLATFORM_ADMIN);
    },
  );
});
