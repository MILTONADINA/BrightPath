import { FinanceInvoicesController } from './finance-invoices.controller';
import { InvoicesService } from './invoices.service';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('FinanceInvoicesController pagination', () => {
  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  const invoices = {
    create: jest.fn().mockResolvedValue({ id: 'invoice-1' }),
    findAll: jest.fn().mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
    }),
    getStats: jest.fn().mockResolvedValue({ totalInvoiced: 0 }),
    getSummaryStats: jest.fn().mockResolvedValue({ totalInvoiced: 0 }),
  } as unknown as jest.Mocked<InvoicesService>;
  const controller = new FinanceInvoicesController(invoices);
  const authorizedRoleRows = [
    { role: UserRole.BURSAR, organization_id: 'school-1' },
  ];
  const req = {
    user: { sub: 'user-1' },
    organizationScope,
    authorizedRoleRows,
  };

  afterEach(() => jest.clearAllMocks());

  it('forwards the cursor and limit so the list endpoint really advances', async () => {
    await controller.findAllInvoices(req, {
      status: 'pending',
      limit: 100,
      after: 'invoice-cursor-101',
    });

    expect(invoices.findAll).toHaveBeenCalledWith(
      'user-1',
      undefined,
      'pending',
      { startDate: undefined, endDate: undefined, termId: undefined },
      { limit: 100, after: 'invoice-cursor-101' },
      organizationScope,
    );
  });

  it('forwards the validated school and calendar window to the summary aggregate', async () => {
    const scope = {
      organizationId: '1bb6359f-c5da-4aa1-a8e3-ab8f866eea03',
      startDate: '2026-03-01',
      endDate: '2026-03-31',
    };
    await controller.getSummary(req, scope);
    expect(invoices.getStats).toHaveBeenCalledWith(
      'user-1',
      scope,
      organizationScope,
    );
  });

  it('keeps the general summary within the authorizing role-row scope', async () => {
    await controller.getSummary(req);
    expect(invoices.getStats).toHaveBeenCalledWith(
      'user-1',
      {},
      organizationScope,
    );
  });

  it('binds invoice creation to the route-authorizing bursar role row', async () => {
    const input = {
      invoice_number: 'INV-1',
      student_id: '11111111-1111-4111-8111-111111111111',
      academic_year_id: '22222222-2222-4222-8222-222222222222',
      issue_date: '2026-08-24',
      due_date: '2026-08-31',
    };

    await controller.createInvoice(req, input);

    expect(invoices.create).toHaveBeenCalledWith('user-1', input, {
      authorizedRoleRows,
      capabilityRoles: [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR],
    });
  });

  it.each([
    'createInvoice',
    'getRecentInvoices',
    'findOneInvoice',
    'getSummary',
    'getSummaryStats',
  ] as const)('admits bursars on the promised %s route', (handlerName) => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      FinanceInvoicesController.prototype[handlerName],
    ) as string[];

    expect(roles).toContain(UserRole.BURSAR);
  });
});
