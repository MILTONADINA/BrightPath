import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import * as relationGuard from '../../finance/finance-exact-relation-guard.helper';
import * as settlementHelper from './statement-receipt-settlement.helper';
import {
  NO_APPROVED_SETTLEMENT_EVIDENCE,
  lockAuthenticatedSettlement,
  receiptContent,
  type LockedSettlement,
  type SettlementEvidenceReader,
} from './statement-receipt-settlement.helper';
import { correctReceipt, issueReceipt } from './statement-receipt-write.helper';
import {
  deliverReceipt,
  retrieveDeliveredReceipt,
} from './statement-receipt-delivery.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const PAYMENT = '33333333-3333-4333-8333-333333333333';
const STAFF = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const RECEIPT = '66666666-6666-4666-8666-666666666666';
const GUARDIAN = '77777777-7777-4777-8777-777777777777';
const leaf = { tenantWide: false, organizationIds: [SCHOOL] };
const evidence: SettlementEvidenceReader = {
  read: async () => ({
    evidenceRef: 'evt_signed_1',
    authenticatedAt: new Date(),
  }),
};

const payment = (status: string) => ({
  id: PAYMENT,
  tenant_id: TENANT,
  student_id: 'student-1',
  invoice_id: 'invoice-1',
  receipt_number: 'RCT-1',
  amount: new Prisma.Decimal('900.00'),
  currency: 'KES',
  payment_date: new Date('2026-11-10T00:00:00Z'),
  status,
  students: { organization_id: SCHOOL },
});

const refusal = async (p: Promise<unknown>): Promise<ErrorCode | undefined> => {
  try {
    await p;
  } catch (e) {
    return (e as DomainException).code;
  }
  return undefined;
};

function settlement(amount = '900.00'): LockedSettlement {
  return {
    paymentId: PAYMENT,
    studentId: 'student-1',
    organizationId: SCHOOL,
    currency: 'KES',
    amount,
    sourceVersion: (amount === '900.00' ? 'a' : 'b').repeat(64),
    body: {
      kind: 'statement_receipt',
      payment_id: PAYMENT,
      receipt_number: 'RCT-1',
      student_id: 'student-1',
      invoice_id: 'invoice-1',
      amount,
      currency: 'KES',
      payment_date: '2026-11-10',
      settlement_evidence_ref: 'evt_signed_1',
    },
  };
}

const receiptRow = (over: Record<string, unknown> = {}) => ({
  id: RECEIPT,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  payment_id: PAYMENT,
  student_id: 'student-1',
  version_no: 1,
  supersedes_id: null,
  content_digest: 'c'.repeat(64),
  source_version: 'a'.repeat(64),
  currency: 'KES',
  amount: new Prisma.Decimal('900.00'),
  content: {},
  correction_reason: null,
  request_digest: 'r'.repeat(64),
  issued_by: STAFF,
  issued_at: new Date('2026-11-12T00:00:00Z'),
  ...over,
});

function mockTx() {
  return {
    statement_receipts: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => ({
        ...receiptRow(),
        ...data,
        id: 'new-receipt',
      })),
    },
    statement_receipt_deliveries: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    student_guardians: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ guardians: { user_id: 'g-user' } }),
    },
    payments: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    invoices: { update: jest.fn(), updateMany: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

afterEach(() => jest.restoreAllMocks());

describe('BP-STATEMENT-VIEW-001 FR-034 facts stay reconstructable and a receipt exists only after authenticated settlement', () => {
  it.each(['pending', 'redirect_success'])(
    'BP-STATEMENT-VIEW-001 FR-034: a %s payment produces no settled receipt',
    async (status) => {
      jest
        .spyOn(relationGuard, 'lockAndAssertPaymentRelations')
        .mockResolvedValue(undefined as never);
      const tx = mockTx();
      tx.payments.findFirst.mockResolvedValue(payment(status));
      expect(
        await refusal(
          lockAuthenticatedSettlement(
            tx as never,
            TENANT,
            PAYMENT,
            leaf,
            evidence,
          ),
        ),
      ).toBe(ErrorCode.STATEMENT_RECEIPT_SETTLEMENT_NOT_AUTHENTICATED);
      expect(
        await refusal(
          lockAuthenticatedSettlement(
            {
              ...tx,
              payments: {
                findFirst: jest.fn().mockResolvedValue(payment('completed')),
              },
            } as never,
            TENANT,
            PAYMENT,
            leaf,
            NO_APPROVED_SETTLEMENT_EVIDENCE,
          ),
        ),
      ).toBe(ErrorCode.STATEMENT_RECEIPT_SETTLEMENT_NOT_AUTHENTICATED);
    },
  );

  it('BP-STATEMENT-VIEW-001 FR-034: an authenticated settlement creates one attributable content-addressed receipt, replays to the same one and mutates no payment or invoice', async () => {
    jest
      .spyOn(settlementHelper, 'lockAuthenticatedSettlement')
      .mockResolvedValue(settlement());
    const tx = mockTx();
    const view = await issueReceipt(
      tx as never,
      STAFF,
      TENANT,
      leaf,
      { intent_id: INTENT, payment_id: PAYMENT },
      evidence,
    );
    const data = tx.statement_receipts.create.mock.calls[0][0].data;
    expect(view).toMatchObject({ version_no: 1, issued_by: STAFF });
    expect(data.content_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      payment_id: PAYMENT,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'STATEMENT_RECEIPT_ISSUE',
    );
    for (const w of [
      tx.payments.update,
      tx.payments.updateMany,
      tx.invoices.update,
      tx.invoices.updateMany,
    ]) {
      expect(w).not.toHaveBeenCalled();
    }
    const dup = mockTx();
    dup.statement_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(receiptRow())
      .mockResolvedValueOnce(null);
    expect(
      (
        await issueReceipt(
          dup as never,
          STAFF,
          TENANT,
          leaf,
          { intent_id: INTENT, payment_id: PAYMENT },
          evidence,
        )
      ).id,
    ).toBe(RECEIPT);
    expect(dup.statement_receipts.create).not.toHaveBeenCalled();
  });

  it('BP-STATEMENT-VIEW-001 FR-034: a correction appends a linked version with a distinct digest, keeps the original and refuses an unchanged settlement', async () => {
    expect(receiptContent(settlement(), 1, null).digest).not.toBe(
      receiptContent(settlement(), 2, RECEIPT).digest,
    );
    const tx = mockTx();
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(receiptRow())
      .mockResolvedValueOnce(null)
      .mockResolvedValue(null);
    jest
      .spyOn(settlementHelper, 'lockAuthenticatedSettlement')
      .mockResolvedValue(settlement('850.00'));
    const view = await correctReceipt(
      tx as never,
      STAFF,
      TENANT,
      leaf,
      RECEIPT,
      { intent_id: INTENT, reason: 'Keyed wrongly' },
      evidence,
    );
    expect(view).toMatchObject({ version_no: 2, supersedes_id: RECEIPT });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'STATEMENT_RECEIPT_CORRECT',
    );
    const same = mockTx();
    same.statement_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(receiptRow())
      .mockResolvedValueOnce(null);
    jest
      .spyOn(settlementHelper, 'lockAuthenticatedSettlement')
      .mockResolvedValue(settlement());
    expect(
      await refusal(
        correctReceipt(
          same as never,
          STAFF,
          TENANT,
          leaf,
          RECEIPT,
          { intent_id: INTENT, reason: 'x' },
          evidence,
        ),
      ),
    ).toBe(ErrorCode.STATEMENT_RECEIPT_NO_CHANGE);
  });

  it('BP-STATEMENT-VIEW-001 FR-034: delivery is a separate operation and retrieval revalidates the recipient so an unlinked guardian gets a non-disclosing 404', async () => {
    const d = mockTx();
    d.statement_receipts.findFirst
      .mockResolvedValueOnce(receiptRow())
      .mockResolvedValueOnce(null);
    expect(
      await refusal(
        deliverReceipt(d as never, STAFF, TENANT, leaf, RECEIPT, {
          intent_id: INTENT,
          recipient_guardian_id: GUARDIAN,
          channel: 'portal',
        }),
      ),
    ).toBe(ErrorCode.STATEMENT_RECEIPT_RECIPIENT_NOT_AUTHORIZED);
    expect(d.statement_receipt_deliveries.create).not.toHaveBeenCalled();
    const r = mockTx();
    r.statement_receipt_deliveries.findFirst.mockResolvedValue({
      id: 'delivery-1',
      receipt_id: RECEIPT,
      recipient_guardian_id: GUARDIAN,
      channel: 'portal',
      state: 'QUEUED',
      request_digest: 'r'.repeat(64),
      requested_at: new Date(),
      organization_id: SCHOOL,
    });
    r.statement_receipts.findFirst.mockResolvedValue(receiptRow());
    r.student_guardians.findFirst.mockResolvedValue(null);
    expect(
      await refusal(
        retrieveDeliveredReceipt(r as never, 'g-user', TENANT, 'delivery-1'),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });
});
