import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceReconciliationController } from './finance-reconciliation.controller';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { ReconciliationService } from './reconciliation.service';

describe('credit-note redemption controller (INV-MONEY-014)', () => {
  const scope = { tenantWide: false, organizationIds: ['school-1'] };
  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: scope,
  } as RoleScopedRequest;
  const reconciliation = {} as ReconciliationService;
  const credit = {
    getCreditNotes: jest.fn(),
    applyCreditNote: jest.fn(),
  } as unknown as jest.Mocked<ReconciliationCreditService>;
  const controller = new FinanceReconciliationController(
    reconciliation,
    credit,
  );

  afterEach(() => jest.clearAllMocks());

  it('lists only through the JWT tenant and guard-derived school scope', async () => {
    const query = { studentId: 'student-1', limit: 25 };
    await controller.listCreditNotes(req, query);
    expect(credit.getCreditNotes).toHaveBeenCalledWith(
      'student-1',
      'tenant-1',
      scope,
      query,
    );
  });

  it('binds the durable request UUID, actor, tenant, and school scope', async () => {
    await controller.applyCreditNote(req, 'credit-1', {
      invoiceId: 'invoice-1',
      amount: '10.00',
      clientRequestId: 'request-1',
    });
    expect(credit.applyCreditNote).toHaveBeenCalledWith(
      'credit-1',
      'invoice-1',
      '10.00',
      'tenant-1',
      {
        clientRequestId: 'request-1',
        actorId: 'user-1',
        actorScope: scope,
      },
    );
  });

  it.each(['listCreditNotes', 'applyCreditNote'] as const)(
    'keeps finance and bursar authorization on %s',
    (handler) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        FinanceReconciliationController.prototype[handler],
      );
      expect(roles).toEqual(
        expect.arrayContaining([UserRole.FINANCE, UserRole.BURSAR]),
      );
    },
  );
});
