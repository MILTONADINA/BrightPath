import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { FinanceReportsController } from './finance-reports.controller';

describe('FinanceReportsController term report', () => {
  const invoices = { getReportByTerm: jest.fn() };
  const controller = new FinanceReportsController(
    {} as never,
    invoices as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('threads actor scope and the validated cursor query', () => {
    const organizationScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };
    controller.reportByTerm(
      { user: { sub: 'actor-a' }, organizationScope } as never,
      { termId: 'term-a', limit: 40, after: 'term-cursor' },
    );

    expect(invoices.getReportByTerm).toHaveBeenCalledWith(
      'actor-a',
      'term-a',
      organizationScope,
      { limit: 40, after: 'term-cursor' },
    );
  });

  it.each(['reportByTerm', 'exportReport'] as const)(
    'preserves finance, bursar, principal, and deputy-principal reachability on %s',
    (handler) => {
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          FinanceReportsController.prototype[handler],
        ),
      ).toEqual(
        expect.arrayContaining([
          UserRole.FINANCE,
          UserRole.BURSAR,
          UserRole.PRINCIPAL,
          UserRole.DEPUTY_PRINCIPAL,
        ]),
      );
    },
  );
});

describe('FinanceReportsController exportReport missing actor', () => {
  it('refuses with 401 before reading any profile', async () => {
    const prisma = { profiles: { findUnique: jest.fn() } };
    const controller = new FinanceReportsController(
      prisma as never,
      {} as never,
    );
    await expect(
      controller.exportReport({ user: {} } as never, {} as never, {}),
    ).rejects.toThrow('Authenticated actor required');
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });
});
