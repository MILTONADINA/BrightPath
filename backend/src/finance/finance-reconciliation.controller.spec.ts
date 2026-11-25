import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceReconciliationController } from './finance-reconciliation.controller';
import { ReconciliationService } from './reconciliation.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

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
  let svc: {
    getHistory: jest.Mock;
    delegateLegacyAllocation: jest.Mock;
  };

  beforeEach(async () => {
    svc = {
      getHistory: jest.fn().mockResolvedValue([]),
      delegateLegacyAllocation: jest.fn().mockResolvedValue({
        allocations: [],
        replayed: false,
      }),
    };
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

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(async () =>
        controller.getReconciliationHistory(reqNoTenant, 10),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(svc.getHistory).not.toHaveBeenCalled();
    });
  });

  describe('reconcilePaymentManual', () => {
    const dto = { paymentId: 'p-1', invoiceId: 'inv-1', amount: '500.00' };

    it('delegates to the ledger allocation contract, never the invoice writer', () => {
      controller.reconcilePaymentManual(reqWithTenant, dto);
      expect(svc.delegateLegacyAllocation).toHaveBeenCalledWith({
        tenantId: 'tenant-1',
        actorId: 'u-1',
        paymentId: 'p-1',
        obligationId: 'inv-1',
        amount: '500.00',
      });
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(async () =>
        controller.reconcilePaymentManual(reqNoTenant, dto),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(svc.delegateLegacyAllocation).not.toHaveBeenCalled();
    });
  });

  describe('autoMatchPayments', () => {
    it('answers the standard disabled response and never reconciles', () => {
      let caught: unknown;
      try {
        controller.autoMatchPayments();
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(DomainException);
      expect((caught as DomainException).code).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
      expect((caught as DomainException).getStatus()).toBe(404);
      expect(svc.delegateLegacyAllocation).not.toHaveBeenCalled();
    });
  });

  describe('matchPayment', () => {
    it('delegates the full-amount match to the ledger allocation contract', () => {
      controller.matchPayment(reqWithTenant, {
        paymentId: 'p-9',
        invoiceId: 'inv-9',
      });
      expect(svc.delegateLegacyAllocation).toHaveBeenCalledWith({
        tenantId: 'tenant-1',
        actorId: 'u-1',
        paymentId: 'p-9',
        obligationId: 'inv-9',
      });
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
