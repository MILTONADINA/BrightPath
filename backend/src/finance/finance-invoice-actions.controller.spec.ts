import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceInvoiceActionsController } from './finance-invoice-actions.controller';
import { FinanceInvoiceActionsService } from './finance-invoice-actions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';

const organizationScope = {
  tenantWide: false,
  organizationIds: ['school-1'],
};
const req = {
  user: { sub: 'u-1' },
  headers: {},
  organizationScope,
} as unknown as RoleScopedRequest;
const reqNoSub = { user: {} } as unknown as RoleScopedRequest;

describe('FinanceInvoiceActionsController', () => {
  let controller: FinanceInvoiceActionsController;
  let svc: jest.Mocked<FinanceInvoiceActionsService>;

  beforeEach(async () => {
    svc = {
      cancelInvoice: jest.fn().mockResolvedValue({ success: true }),
      voidInvoice: jest.fn().mockResolvedValue({ success: true }),
      sendReminder: jest.fn().mockResolvedValue({ success: true }),
      verifyReceipt: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceInvoiceActionsService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceInvoiceActionsController],
      providers: [{ provide: FinanceInvoiceActionsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceInvoiceActionsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('cancel delegates with the caller sub and id', async () => {
    const res = await controller.cancel(req, 'inv-1');
    expect(svc.cancelInvoice).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      organizationScope,
    );
    expect(res).toEqual({ success: true });
  });

  it('void delegates with the caller sub, id and dto', async () => {
    await controller.void(req, 'inv-1', {
      metadata: { voided_reason: 'duplicate' },
    });
    expect(svc.voidInvoice).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      { metadata: { voided_reason: 'duplicate' } },
      organizationScope,
    );
  });

  it('sendReminder delegates with the caller sub, id and dto', async () => {
    await controller.sendReminder(req, 'inv-1', { channel: 'email' });
    expect(svc.sendReminder).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      { channel: 'email' },
      undefined,
      organizationScope,
    );
  });

  it('forwards the outer request identity to the durable reminder claim', async () => {
    const identifiedReq = {
      user: { sub: 'u-1' },
      headers: { 'x-idempotency-key': 'outer-request-tagged' },
      organizationScope,
    } as unknown as RoleScopedRequest;

    await controller.sendReminder(identifiedReq, 'inv-1', { channel: 'sms' });

    expect(svc.sendReminder).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      { channel: 'sms' },
      'outer-request-tagged',
      organizationScope,
    );
  });

  it('verifyReceipt delegates with the caller sub, id and dto', async () => {
    await controller.verifyReceipt(req, 'pay-1', { status: 'verified' });
    expect(svc.verifyReceipt).toHaveBeenCalledWith(
      'u-1',
      'pay-1',
      { status: 'verified' },
      organizationScope,
    );
  });

  it('falls back to an empty sub on every handler when the JWT has none', async () => {
    await expect(async () =>
      controller.cancel(reqNoSub, 'inv-1'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.cancelInvoice).not.toHaveBeenCalled();
    await expect(async () =>
      controller.void(reqNoSub, 'inv-1', {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.voidInvoice).not.toHaveBeenCalled();
    await expect(async () =>
      controller.sendReminder(reqNoSub, 'inv-1', {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.sendReminder).not.toHaveBeenCalled();
    await expect(async () =>
      controller.verifyReceipt(reqNoSub, 'pay-1', { status: 'verified' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.verifyReceipt).not.toHaveBeenCalled();
  });
});
