import { FinanceReconciliationCandidatesController } from './finance-reconciliation-candidates.controller';
import type { InvoicesService } from './invoices.service';
import type { PaymentsService } from './payments.service';
import type { FinanceQuarantineService } from './finance-quarantine.service';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('FinanceReconciliationCandidatesController', () => {
  const payments = { findUnmatched: jest.fn() };
  const invoices = { findUnpaid: jest.fn() };
  const quarantine = { page: jest.fn() };
  const controller = new FinanceReconciliationCandidatesController(
    payments as unknown as PaymentsService,
    invoices as unknown as InvoicesService,
    quarantine as unknown as FinanceQuarantineService,
  );
  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const request = {
    user: { sub: 'user-1' },
    tenantId: 'tenant-a',
    organizationScope,
  };

  afterEach(() => jest.clearAllMocks());

  it('forwards validated cursor pages to both candidate reads', async () => {
    await controller.unmatched(request, { limit: 25, after: 'payments-next' });
    expect(payments.findUnmatched).toHaveBeenCalledWith(
      'user-1',
      { limit: 25, after: 'payments-next' },
      organizationScope,
    );

    await controller.unpaid(request, { limit: 50, after: 'invoices-next' });
    expect(invoices.findUnpaid).toHaveBeenCalledWith(
      'user-1',
      organizationScope,
      { limit: 50, after: 'invoices-next' },
    );
  });

  it('uses a backward-safe default page for direct callers', async () => {
    await controller.unmatched(request);
    expect(payments.findUnmatched).toHaveBeenCalledWith(
      'user-1',
      { limit: 100, after: undefined },
      organizationScope,
    );

    await controller.unpaid(request);
    expect(invoices.findUnpaid).toHaveBeenCalledWith(
      'user-1',
      organizationScope,
      { limit: 100, after: undefined },
    );
  });

  it('routes quarantine only through the dedicated admin contract', async () => {
    const tenantWide = { tenantWide: true, organizationIds: [] };
    await controller.quarantinePage(
      { ...request, organizationScope: tenantWide },
      { limit: 17, after: 'opaque-generation-cursor' },
    );
    expect(quarantine.page).toHaveBeenCalledWith('tenant-a', tenantWide, {
      limit: 17,
      after: 'opaque-generation-cursor',
    });
    expect(Reflect.getMetadata(ROLES_KEY, controller.quarantinePage)).toEqual([
      UserRole.ADMIN,
    ]);
  });
});
