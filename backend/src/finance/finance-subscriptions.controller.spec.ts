import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceSubscriptionsController } from './finance-subscriptions.controller';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';
import { FinancePdfService } from './finance-pdf.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceSubscriptionsController', () => {
  let controller: FinanceSubscriptionsController;
  let subs: jest.Mocked<FinanceSubscriptionsService>;
  let catalog: jest.Mocked<FinanceSubscriptionCatalogService>;
  let pdf: jest.Mocked<FinancePdfService>;

  beforeEach(async () => {
    subs = {
      listInvoices: jest.fn().mockResolvedValue([]),
      invoicePage: jest.fn().mockResolvedValue({ data: [] }),
      upcomingInvoices: jest.fn().mockResolvedValue([]),
      listPayments: jest.fn().mockResolvedValue([]),
      paymentPage: jest.fn().mockResolvedValue({ data: [] }),
      listPlanInstances: jest.fn().mockResolvedValue([]),
      billingHistory: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinanceSubscriptionsService>;
    catalog = {
      listPlans: jest.fn().mockResolvedValue([]),
      listAddons: jest.fn().mockResolvedValue([]),
      createAddon: jest.fn().mockResolvedValue({ id: 'a1' }),
      listTenants: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinanceSubscriptionCatalogService>;
    pdf = {
      subscriptionInvoicePdf: jest
        .fn()
        .mockResolvedValue({ url: 'data:application/pdf;base64,AAA' }),
    } as unknown as jest.Mocked<FinancePdfService>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceSubscriptionsController],
      providers: [
        { provide: FinanceSubscriptionsService, useValue: subs },
        { provide: FinanceSubscriptionCatalogService, useValue: catalog },
        { provide: FinancePdfService, useValue: pdf },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceSubscriptionsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('invoices / all / recent / upcoming delegate with parsed params', async () => {
    await controller.invoices(req, { limit: 5, after: 'c1' } as any);
    expect(subs.invoicePage).toHaveBeenCalledWith('u-1', {
      limit: 5,
      after: 'c1',
    });
    await controller.allInvoices(req, {} as any);
    expect(subs.invoicePage).toHaveBeenCalledWith('u-1', {});
    await controller.recentInvoices(req, '5');
    expect(subs.listInvoices).toHaveBeenCalledWith('u-1', 5);
    await controller.recentInvoices(req, 'x');
    expect(subs.listInvoices).toHaveBeenCalledWith('u-1', 10);
    await controller.upcomingInvoices(req, '7');
    expect(subs.upcomingInvoices).toHaveBeenCalledWith('u-1', 7);
    await controller.upcomingInvoices(req);
    expect(subs.upcomingInvoices).toHaveBeenCalledWith('u-1', 30);
  });

  it('invoicePdf delegates to the PDF service with the JWT sub + invoice id', async () => {
    const res = await controller.invoicePdf(req, 'sub-inv-1');
    expect(pdf.subscriptionInvoicePdf).toHaveBeenCalledWith('u-1', 'sub-inv-1');
    expect(res).toEqual({ url: 'data:application/pdf;base64,AAA' });
  });

  it('payments / plan-instances / billing-history delegate', async () => {
    await controller.payments(req, { status: 'completed' } as any);
    expect(subs.paymentPage).toHaveBeenCalledWith('u-1', {
      status: 'completed',
    });
    await controller.planInstances(req);
    expect(subs.listPlanInstances).toHaveBeenCalledWith('u-1');
    await controller.billingHistory(req);
    expect(subs.billingHistory).toHaveBeenCalledWith('u-1');
  });

  it('catalog + tenants delegate', async () => {
    await controller.plans();
    expect(catalog.listPlans).toHaveBeenCalled();
    await controller.addons();
    expect(catalog.listAddons).toHaveBeenCalled();
    await controller.tenants({ page: 3, limit: 25 });
    expect(catalog.listTenants).toHaveBeenCalledWith(3, 25);
  });

  it('createAddon delegates the DTO to the catalog service', async () => {
    const dto = { name: 'SMS', addon_type: 'per_msg', price: 5 } as any;
    await controller.createAddon(dto);
    expect(catalog.createAddon).toHaveBeenCalledWith(dto);
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.invoices(requestFixture({ user: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(subs.invoicePage).not.toHaveBeenCalled();
  });

  it.each(['invoices', 'invoicePdf'] as const)(
    'admits canonical owner and bursar billing roles on %s',
    (handler) => {
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          FinanceSubscriptionsController.prototype[handler],
        ),
      ).toEqual([
        UserRole.ADMIN,
        UserRole.OWNER,
        UserRole.FINANCE,
        UserRole.BURSAR,
        UserRole.PLATFORM_ADMIN,
      ]);
    },
  );
});
