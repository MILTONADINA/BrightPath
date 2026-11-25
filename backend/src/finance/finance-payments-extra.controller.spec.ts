import { requestFixture } from '../../test/request-fixture';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinancePaymentsExtraController } from './finance-payments-extra.controller';
import { FinancePaymentsExtraService } from './finance-payments-extra.service';
import { PaymentsService } from './payments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PaymentsExportQueryService } from './payments-export-query.service';
import { LegacyPaymentEditDisposition } from './payment-edit-disposition.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';

const organizationScope = {
  tenantWide: false,
  organizationIds: ['school-a'],
};
const req = {
  user: { sub: 'u-1' },
  tenantId: 'tenant-1',
  organizationScope,
} as unknown as RoleScopedRequest;

describe('FinancePaymentsExtraController', () => {
  let controller: FinancePaymentsExtraController;
  let payments: jest.Mocked<PaymentsService>;
  let extra: jest.Mocked<FinancePaymentsExtraService>;
  let paymentExports: jest.Mocked<PaymentsExportQueryService>;
  let paymentEdits: jest.Mocked<LegacyPaymentEditDisposition>;

  beforeEach(async () => {
    payments = {
      findUnmatched: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ id: 'p-1' }),
    } as unknown as jest.Mocked<PaymentsService>;
    extra = {
      findDuplicate: jest.fn().mockResolvedValue(null),
      findReceiptsByInvoice: jest.fn().mockResolvedValue([]),
      findUnreconciledInvoices: jest.fn().mockResolvedValue([]),
      createPending: jest.fn().mockResolvedValue({ paymentId: 'p-new' }),
    } as unknown as jest.Mocked<FinancePaymentsExtraService>;
    paymentExports = {
      findPage: jest.fn().mockResolvedValue({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      }),
    } as unknown as jest.Mocked<PaymentsExportQueryService>;

    paymentEdits = {
      dispose: jest
        .fn()
        .mockResolvedValue({ id: 'correction-1', state: 'pending_approval' }),
    } as unknown as jest.Mocked<LegacyPaymentEditDisposition>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancePaymentsExtraController],
      providers: [
        { provide: PaymentsService, useValue: payments },
        { provide: FinancePaymentsExtraService, useValue: extra },
        { provide: PaymentsExportQueryService, useValue: paymentExports },
        { provide: LegacyPaymentEditDisposition, useValue: paymentEdits },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinancePaymentsExtraController);
  });

  afterEach(() => jest.clearAllMocks());

  it('unreconciledPayments delegates to findUnmatched', async () => {
    await controller.unreconciledPayments(req);
    expect(payments.findUnmatched).toHaveBeenCalledWith(
      'u-1',
      { limit: 100, after: undefined },
      organizationScope,
    );

    await controller.unreconciledPayments(req, {
      limit: 25,
      after: 'next-page',
    });
    expect(payments.findUnmatched).toHaveBeenLastCalledWith(
      'u-1',
      { limit: 25, after: 'next-page' },
      organizationScope,
    );
  });

  it('forwards payment export pagination instead of returning the capped list', async () => {
    const query = { limit: 100, after: 'next-page', start_date: '2026-01-01' };
    await controller.exportPaymentsPage(req, query);
    expect(paymentExports.findPage).toHaveBeenCalledWith(
      'u-1',
      query,
      organizationScope,
      'tenant-1',
    );
  });

  it('checkDuplicate passes txn + method (empty txn default)', async () => {
    await controller.checkDuplicate(req, 'TXN-1', 'mpesa');
    expect(extra.findDuplicate).toHaveBeenCalledWith(
      'u-1',
      'TXN-1',
      'mpesa',
      organizationScope,
    );
    await controller.checkDuplicate(req);
    expect(extra.findDuplicate).toHaveBeenCalledWith(
      'u-1',
      '',
      undefined,
      organizationScope,
    );
  });

  it('createPending / unreconciledInvoices / invoiceReceipts delegate', async () => {
    const dto = { invoiceId: 'inv-1', amount: 5000, paymentIntentId: 'pi_1' };
    await controller.createPending(req, dto);
    expect(extra.createPending).toHaveBeenCalledWith(
      'u-1',
      dto,
      organizationScope,
    );
    await controller.unreconciledInvoices(req);
    expect(extra.findUnreconciledInvoices).toHaveBeenCalledWith(
      'u-1',
      organizationScope,
    );
    await controller.invoiceReceipts(req, 'inv-1');
    expect(extra.findReceiptsByInvoice).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      organizationScope,
    );
  });

  it('updatePayment hands the body to the FR-028 split, never an in-place write', async () => {
    const dto = {
      amount: '100.00',
      status: 'completed',
      payment_date: '2026-06-05',
    };
    await expect(controller.updatePayment(req, 'p-1', dto)).resolves.toEqual({
      id: 'correction-1',
      state: 'pending_approval',
    });
    expect(paymentEdits.dispose).toHaveBeenCalledWith(
      { actorId: 'u-1', tenantId: 'tenant-1' },
      'p-1',
      dto,
    );
    expect(payments.update).not.toHaveBeenCalled();
  });

  it('updatePayment delegates a status-only body to the same disposition', async () => {
    await controller.updatePayment(req, 'p-1', { status: 'cancelled' });
    expect(paymentEdits.dispose).toHaveBeenLastCalledWith(
      { actorId: 'u-1', tenantId: 'tenant-1' },
      'p-1',
      { status: 'cancelled' },
    );
    expect(payments.update).not.toHaveBeenCalled();
  });

  it('updatePayment answers 401 without an actor before the disposition', async () => {
    await expect(async () =>
      controller.updatePayment(
        { user: {}, tenantId: 'tenant-1' } as unknown as RoleScopedRequest,
        'p-1',
        { status: 'cancelled' },
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(paymentEdits.dispose).not.toHaveBeenCalled();
  });

  it('updatePayment answers 403 without a tenant before the disposition', async () => {
    await expect(async () =>
      controller.updatePayment(
        { user: { sub: 'u-1' } } as unknown as RoleScopedRequest,
        'p-1',
        { status: 'cancelled' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(paymentEdits.dispose).not.toHaveBeenCalled();
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.unreconciledPayments(
        requestFixture({
          user: {},
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(payments.findUnmatched).not.toHaveBeenCalled();
  });
});
