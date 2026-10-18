import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationBillingReadController } from './organization-billing-read.controller';
import { OrganizationBillingReadService } from './organization-billing-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthUser } from '../auth/authenticated-request.interface';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_SUBSCRIPTION_KEY } from '../common/decorators/skip-subscription.decorator';

describe('OrganizationBillingReadController', () => {
  let controller: OrganizationBillingReadController;

  const mockService = {
    listInvoices: jest.fn(),
    listPaymentMethods: jest.fn(),
    listUsage: jest.fn(),
    currentUsage: jest.fn(),
  };

  const user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationBillingReadController],
      providers: [
        { provide: OrganizationBillingReadService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(OrganizationBillingReadController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('listInvoices delegates with sub and jwt tenant', () => {
    const rows = [{ id: 'inv1' }];
    mockService.listInvoices.mockReturnValue(rows);
    expect(controller.listInvoices(user)).toBe(rows);
    expect(mockService.listInvoices).toHaveBeenCalledWith('user-1', 'tenant-1');
  });

  it('listPaymentMethods delegates with sub and jwt tenant', () => {
    const rows = [{ id: 'pm1' }];
    mockService.listPaymentMethods.mockReturnValue(rows);
    expect(controller.listPaymentMethods(user)).toBe(rows);
    expect(mockService.listPaymentMethods).toHaveBeenCalledWith(
      'user-1',
      'tenant-1',
    );
  });

  it('listUsage delegates with sub, jwt tenant and period bounds', () => {
    const rows = [{ id: 'u1' }];
    mockService.listUsage.mockReturnValue(rows);
    const result = controller.listUsage(user, {
      periodStart: '2026-01-01',
      periodEnd: '2026-02-01',
    });
    expect(result).toBe(rows);
    expect(mockService.listUsage).toHaveBeenCalledWith(
      'user-1',
      'tenant-1',
      '2026-01-01',
      '2026-02-01',
    );
  });

  it('listUsage passes undefined bounds when the query is empty', () => {
    mockService.listUsage.mockReturnValue([]);
    controller.listUsage(user, {});
    expect(mockService.listUsage).toHaveBeenCalledWith(
      'user-1',
      'tenant-1',
      undefined,
      undefined,
    );
  });

  it('currentUsage delegates with sub and jwt tenant', () => {
    const snap = { id: 'u1' };
    mockService.currentUsage.mockReturnValue(snap);
    expect(controller.currentUsage(user)).toBe(snap);
    expect(mockService.currentUsage).toHaveBeenCalledWith('user-1', 'tenant-1');
  });

  it.each(['listInvoices', 'listPaymentMethods'] as const)(
    '%s remains reachable for authenticated billing recovery',
    (method) => {
      expect(
        Reflect.getMetadata(
          SKIP_SUBSCRIPTION_KEY,
          OrganizationBillingReadController.prototype[method],
        ),
      ).toBe(true);
    },
  );

  it.each([
    'listInvoices',
    'listPaymentMethods',
    'listUsage',
    'currentUsage',
  ] as const)('%s preserves advertised ORG_ADMIN billing access', (method) => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      OrganizationBillingReadController.prototype[method],
    );
    expect(roles).toContain(UserRole.ORG_ADMIN);
  });
});
