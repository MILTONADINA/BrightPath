import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceReconciliationController } from './finance-reconciliation.controller';
import { ReconciliationService } from './reconciliation.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ReconciliationCreditService } from './reconciliation-credit.service';

const organizationScope = {
  tenantWide: false,
  organizationIds: ['school-a'],
};
const reqWithTenant = {
  user: { sub: 'u-1', tenant_id: 'tenant-1' },
  organizationScope,
} as RoleScopedRequest;
const reqNoTenant = { user: { sub: 'u-1' } } as RoleScopedRequest;

describe('FinanceReconciliationController', () => {
  let controller: FinanceReconciliationController;
  let svc: jest.Mocked<ReconciliationService>;

  beforeEach(async () => {
    svc = {
      getHistory: jest.fn().mockResolvedValue([]),
      applyPaymentToInvoice: jest.fn().mockResolvedValue(undefined),
      autoMatchAll: jest.fn().mockResolvedValue({ matched: 0 }),
      matchPaymentToInvoice: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<ReconciliationService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceReconciliationController],
      providers: [
        { provide: ReconciliationService, useValue: svc },
        {
          provide: ReconciliationCreditService,
          useValue: { getCreditNotes: jest.fn(), applyCreditNote: jest.fn() },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceReconciliationController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getReconciliationHistory', () => {
    it('delegates with the caller tenant and the parsed limit', () => {
      controller.getReconciliationHistory(reqWithTenant, 25);
      expect(svc.getHistory).toHaveBeenCalledWith(
        'tenant-1',
        25,
        organizationScope,
      );
    });

    it('defaults to limit 50 when no/zero limit is supplied', () => {
      controller.getReconciliationHistory(reqWithTenant);
      expect(svc.getHistory).toHaveBeenCalledWith(
        'tenant-1',
        50,
        organizationScope,
      );
    });

    it('falls back to an empty tenant when the JWT carries none', async () => {
      await expect(async () =>
        controller.getReconciliationHistory(reqNoTenant, 10),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(svc.getHistory).not.toHaveBeenCalled();
    });
  });

  describe('reconcilePaymentManual', () => {
    const dto = { paymentId: 'p-1', invoiceId: 'inv-1', amount: 500 };

    it('delegates payment/invoice/amount with the caller tenant', () => {
      controller.reconcilePaymentManual(reqWithTenant, dto);
      expect(svc.applyPaymentToInvoice).toHaveBeenCalledWith(
        'p-1',
        'inv-1',
        500,
        'tenant-1',
        organizationScope,
      );
    });

    it('falls back to an empty tenant when the JWT carries none', async () => {
      await expect(async () =>
        controller.reconcilePaymentManual(reqNoTenant, dto),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(svc.applyPaymentToInvoice).not.toHaveBeenCalled();
    });
  });

  describe('autoMatchPayments', () => {
    it('delegates with the caller tenant', () => {
      controller.autoMatchPayments(reqWithTenant);
      expect(svc.autoMatchAll).toHaveBeenCalledWith(
        'tenant-1',
        organizationScope,
      );
    });

    it('falls back to an empty tenant when the JWT carries none', async () => {
      await expect(async () =>
        controller.autoMatchPayments(reqNoTenant),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(svc.autoMatchAll).not.toHaveBeenCalled();
    });
  });

  describe('matchPayment', () => {
    it('delegates with the caller sub and the payment/invoice ids', () => {
      controller.matchPayment(reqWithTenant, {
        paymentId: 'p-9',
        invoiceId: 'inv-9',
      });
      expect(svc.matchPaymentToInvoice).toHaveBeenCalledWith(
        'u-1',
        'p-9',
        'inv-9',
        organizationScope,
      );
    });
  });

  it.each([
    'getReconciliationHistory',
    'reconcilePaymentManual',
    'autoMatchPayments',
    'matchPayment',
  ] as const)('preserves BURSAR reachability on %s', (handler) => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        FinanceReconciliationController.prototype[handler],
      ),
    ).toEqual(expect.arrayContaining([UserRole.BURSAR]));
  });
});
