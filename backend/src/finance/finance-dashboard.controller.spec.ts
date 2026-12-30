import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceDashboardController } from './finance-dashboard.controller';
import { FinanceDashboardService } from './finance-dashboard.service';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from './payments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';

const organizationScope = {
  tenantWide: false,
  organizationIds: ['school-1'],
};
const req = {
  user: { sub: 'u-1' },
  organizationScope,
} as unknown as RoleScopedRequest;

describe('FinanceDashboardController', () => {
  let controller: FinanceDashboardController;
  let dashboard: jest.Mocked<FinanceDashboardService>;
  let invoices: jest.Mocked<InvoicesService>;
  let payments: jest.Mocked<PaymentsService>;

  beforeEach(async () => {
    dashboard = {
      getOverdueFees: jest.fn().mockResolvedValue({ count: 0, total: 0 }),
      getStudentFees: jest.fn().mockResolvedValue([]),
      getStudentFeesDetailed: jest.fn().mockResolvedValue([]),
      getUserOrganization: jest
        .fn()
        .mockResolvedValue({ organizationId: null }),
    } as unknown as jest.Mocked<FinanceDashboardService>;
    invoices = {
      getCollectionByGrade: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<InvoicesService>;
    payments = {
      findPaymentPlans: jest.fn().mockResolvedValue([]),
      findDetailedPaymentPlans: jest.fn().mockResolvedValue([]),
      markInstallmentPaid: jest
        .fn()
        .mockResolvedValue({ id: 'inst-1', status: 'paid' }),
    } as unknown as jest.Mocked<PaymentsService>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceDashboardController],
      providers: [
        { provide: FinanceDashboardService, useValue: dashboard },
        { provide: InvoicesService, useValue: invoices },
        { provide: PaymentsService, useValue: payments },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceDashboardController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates each endpoint with the caller sub + params', async () => {
    await controller.collectionByGrade(req);
    expect(invoices.getCollectionByGrade).toHaveBeenCalledWith(
      'u-1',
      organizationScope,
    );
    await controller.overdueFees(req);
    expect(dashboard.getOverdueFees).toHaveBeenCalledWith(
      'u-1',
      organizationScope,
    );
    await controller.paymentPlans(req, 's1');
    expect(payments.findPaymentPlans).toHaveBeenCalledWith(
      'u-1',
      's1',
      organizationScope,
    );
    await controller.userOrganization(req, 'target-1');
    expect(dashboard.getUserOrganization).toHaveBeenCalledWith(
      'u-1',
      'target-1',
      organizationScope,
    );
    await controller.paymentPlansDetailed(req, { limit: 20, after: 'older' });
    expect(payments.findDetailedPaymentPlans).toHaveBeenCalledWith(
      'u-1',
      organizationScope,
      { limit: 20, after: 'older' },
    );
    await controller.recordInstallmentPayment(req, 'plan-1', 'inst-1', {
      status: 'paid',
    });
    expect(payments.markInstallmentPaid).toHaveBeenCalledWith(
      'u-1',
      'plan-1',
      'inst-1',
      organizationScope,
    );
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.overdueFees(requestFixture({ user: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(dashboard.getOverdueFees).not.toHaveBeenCalled();
  });
});
