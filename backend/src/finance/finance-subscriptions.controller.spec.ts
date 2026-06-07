import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceSubscriptionsController } from './finance-subscriptions.controller';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceSubscriptionsController', () => {
  let controller: FinanceSubscriptionsController;
  let subs: jest.Mocked<FinanceSubscriptionsService>;
  let catalog: jest.Mocked<FinanceSubscriptionCatalogService>;

  beforeEach(async () => {
    subs = {
      listInvoices: jest.fn().mockResolvedValue([]),
      upcomingInvoices: jest.fn().mockResolvedValue([]),
      listPayments: jest.fn().mockResolvedValue([]),
      listPlanInstances: jest.fn().mockResolvedValue([]),
      billingHistory: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinanceSubscriptionsService>;
    catalog = {
      listPlans: jest.fn().mockResolvedValue([]),
      listAddons: jest.fn().mockResolvedValue([]),
      listTenants: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinanceSubscriptionCatalogService>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceSubscriptionsController],
      providers: [
        { provide: FinanceSubscriptionsService, useValue: subs },
        { provide: FinanceSubscriptionCatalogService, useValue: catalog },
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
    await controller.invoices(req);
    expect(subs.listInvoices).toHaveBeenCalledWith('u-1');
    await controller.allInvoices(req);
    expect(subs.listInvoices).toHaveBeenCalledWith('u-1', 500);
    await controller.recentInvoices(req, '5');
    expect(subs.listInvoices).toHaveBeenCalledWith('u-1', 5);
    await controller.recentInvoices(req, 'x');
    expect(subs.listInvoices).toHaveBeenCalledWith('u-1', 10);
    await controller.upcomingInvoices(req, '7');
    expect(subs.upcomingInvoices).toHaveBeenCalledWith('u-1', 7);
    await controller.upcomingInvoices(req);
    expect(subs.upcomingInvoices).toHaveBeenCalledWith('u-1', 30);
  });

  it('payments / plan-instances / billing-history delegate', async () => {
    await controller.payments(req, 'completed');
    expect(subs.listPayments).toHaveBeenCalledWith('u-1', 'completed');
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
    await controller.tenants();
    expect(catalog.listTenants).toHaveBeenCalled();
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.invoices({ user: {} } as unknown as Request);
    expect(subs.listInvoices).toHaveBeenCalledWith('');
  });
});
