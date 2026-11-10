import { BadRequestException } from '@nestjs/common';
import { FinanceFeeInvoicesController } from './finance-fee-invoices.controller';
import type { FeePolicyInvoiceIssueService } from './fee-policy-invoice-issue.service';
import type { InvoiceManualSettlementService } from './invoice-manual-settlement.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const VERSION = '71717171-7171-4717-8717-717171717171';
const INVOICE = '91919191-9191-4919-8919-919191919191';
const KEY = 'manual-cash-000001';

describe('finance fee invoice routes require an idempotency key', () => {
  const issue = jest.fn(async () => ({ issued: [] }));
  const settle = jest.fn(async () => ({ created: true }));
  const controller = new FinanceFeeInvoicesController(
    { issue } as unknown as FeePolicyInvoiceIssueService,
    { settle } as unknown as InvoiceManualSettlementService,
  );
  const req = {
    user: { sub: USER, tenant_id: TENANT },
    organizationScope: {
      tenantWide: false,
      organizationIds: ['55555555-5555-4555-8555-555555555555'],
    },
  };

  beforeEach(() => {
    issue.mockClear();
    settle.mockClear();
  });

  it('refuses an issuance without a valid key and never reaches the service', () => {
    expect(() =>
      controller.issueFromFeePolicy(
        req,
        VERSION,
        { student_id: VERSION },
        undefined,
      ),
    ).toThrow(BadRequestException);
    expect(issue).not.toHaveBeenCalled();
  });

  it('passes the actor, tenant, school scope and body to the issuance service', () => {
    controller.issueFromFeePolicy(req, VERSION, { student_id: INVOICE }, KEY);

    expect(issue).toHaveBeenCalledWith(
      USER,
      VERSION,
      { student_id: INVOICE },
      req.organizationScope,
      TENANT,
    );
  });

  it('refuses a settlement without a valid key and forwards the key when present', () => {
    expect(() =>
      controller.settleInvoice(
        req,
        INVOICE,
        { amount: '1.00', payment_method: 'cash' },
        'short',
      ),
    ).toThrow(BadRequestException);
    expect(settle).not.toHaveBeenCalled();

    controller.settleInvoice(
      req,
      INVOICE,
      { amount: '1.00', payment_method: 'cash' },
      KEY,
    );
    expect(settle).toHaveBeenCalledWith(
      USER,
      INVOICE,
      { amount: '1.00', payment_method: 'cash' },
      KEY,
      req.organizationScope,
      TENANT,
    );
  });
});
