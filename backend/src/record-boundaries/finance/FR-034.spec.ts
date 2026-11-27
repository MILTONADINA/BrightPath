/**
 * FR-034 (BP-STATEMENT-VIEW-001, BP-BLUEPRINT-0248-R02-AC-001,
 * BP-BLUEPRINT-0249-R01-AC-001, BP-BLUEPRINT-0267-R01-AC-001): original
 * invoice, settlement and correction facts stay reconstructable; a success
 * redirect or accepted request produces no settled receipt; an authenticated
 * settlement creates one attributable content-addressed receipt and separate
 * delivery operations; a correction issues a linked version; retrieval
 * re-validates the recipient's current authority.
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import * as relationGuard from '../../finance/finance-exact-relation-guard.helper';
import * as settlementHelper from './statement-receipt-settlement.helper';
import {
  NO_APPROVED_SETTLEMENT_EVIDENCE,
  assertStatementReceiptProfileApproved,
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
import { RecordBoundaryStatementReceiptService } from './statement-receipt.service';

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

function payment(status: string, amount = '1500.00') {
  return {
    id: PAYMENT,
    tenant_id: TENANT,
    student_id: 'student-1',
    invoice_id: 'invoice-1',
    receipt_number: 'RCT-1',
    amount: new Prisma.Decimal(amount),
    currency: 'KES',
    payment_date: new Date('2026-11-10T00:00:00Z'),
    status,
    students: { organization_id: SCHOOL },
  };
}

async function refusal(
  p: Promise<unknown> | (() => unknown),
): Promise<ErrorCode | undefined> {
  try {
    await (typeof p === 'function' ? p() : p);
  } catch (error) {
    return (error as DomainException).code;
  }
  return undefined;
}

function settlement(amount = '1500.00'): LockedSettlement {
  const body = {
    kind: 'statement_receipt',
    payment_id: PAYMENT,
    receipt_number: 'RCT-1',
    student_id: 'student-1',
    invoice_id: 'invoice-1',
    amount,
    currency: 'KES',
    payment_date: '2026-11-10',
    settlement_evidence_ref: 'evt_signed_1',
  };
  return {
    paymentId: PAYMENT,
    studentId: 'student-1',
    organizationId: SCHOOL,
    currency: 'KES',
    amount,
    sourceVersion: (amount === '1500.00' ? 'a' : 'b').repeat(64),
    body,
  };
}

function receiptRow(over: Record<string, unknown> = {}) {
  return {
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
    amount: new Prisma.Decimal('1500.00'),
    content: {},
    correction_reason: null,
    request_digest: 'r'.repeat(64),
    issued_by: STAFF,
    issued_at: new Date('2026-11-12T00:00:00Z'),
    ...over,
  };
}

function mockTx() {
  return {
    statement_receipts: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) => ({
          ...receiptRow(),
          ...data,
          id: 'new-receipt',
        })),
    },
    statement_receipt_deliveries: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => ({
        ...data,
        id: 'delivery-1',
        requested_at: new Date('2026-11-12T00:00:00Z'),
      })),
    },
    student_guardians: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ guardians: { user_id: 'guardian-user' } }),
    },
    payments: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

afterEach(() => jest.restoreAllMocks());

describe('FR-034 receipts follow authenticated settlement only', () => {
  it('is refused by the release profile before any domain read', async () => {
    const prisma = { $transaction: jest.fn() };
    const service = new RecordBoundaryStatementReceiptService(prisma as never);
    expect(await refusal(() => assertStatementReceiptProfileApproved())).toBe(
      ErrorCode.STATEMENT_RECEIPT_NOT_APPROVED,
    );
    expect(
      await refusal(() =>
        service.issue(STAFF, TENANT, leaf, {
          intent_id: INTENT,
          payment_id: PAYMENT,
        }),
      ),
    ).toBe(ErrorCode.STATEMENT_RECEIPT_NOT_APPROVED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each(['pending', 'accepted', 'processing', 'redirect_success'])(
    'a %s payment (redirect or accepted request) produces no receipt',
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
    },
  );

  it('a completed payment without approved settlement evidence produces no receipt', async () => {
    jest
      .spyOn(relationGuard, 'lockAndAssertPaymentRelations')
      .mockResolvedValue(undefined as never);
    const tx = mockTx();
    tx.payments.findFirst.mockResolvedValue(payment('completed'));
    expect(
      await refusal(
        lockAuthenticatedSettlement(
          tx as never,
          TENANT,
          PAYMENT,
          leaf,
          NO_APPROVED_SETTLEMENT_EVIDENCE,
        ),
      ),
    ).toBe(ErrorCode.STATEMENT_RECEIPT_SETTLEMENT_NOT_AUTHENTICATED);
  });

  it('a sibling-school payment is a non-disclosing 404', async () => {
    const tx = mockTx();
    tx.payments.findFirst.mockResolvedValue({
      ...payment('completed'),
      students: { organization_id: 'other' },
    });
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
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });

  it('an authenticated settlement yields one content-addressed, attributable receipt with an audit row', async () => {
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
    expect(view.version_no).toBe(1);
    expect(view.issued_by).toBe(STAFF);
    const data = tx.statement_receipts.create.mock.calls[0][0].data;
    expect(data.content_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      payment_id: PAYMENT,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'STATEMENT_RECEIPT_ISSUE',
    );
    expect(tx.payments.update).not.toHaveBeenCalled();
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('duplicate generation requests resolve to the same receipt', async () => {
    jest
      .spyOn(settlementHelper, 'lockAuthenticatedSettlement')
      .mockResolvedValue(settlement());
    const tx = mockTx();
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce(receiptRow()) // existing original
      .mockResolvedValueOnce(null); // superseded by?
    const view = await issueReceipt(
      tx as never,
      STAFF,
      TENANT,
      leaf,
      { intent_id: INTENT, payment_id: PAYMENT },
      evidence,
    );
    expect(view.id).toBe(RECEIPT);
    expect(tx.statement_receipts.create).not.toHaveBeenCalled();
  });

  it('content digests differ per version so a correction never collides with its original', () => {
    const v1 = receiptContent(settlement(), 1, null);
    const v2 = receiptContent(settlement(), 2, RECEIPT);
    expect(v1.digest).not.toBe(v2.digest);
    expect(receiptContent(settlement(), 1, null).digest).toBe(v1.digest);
  });

  it('a correction issues a linked version; an unchanged settlement is NO_CHANGE', async () => {
    const tx = mockTx();
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce(receiptRow()) // base
      .mockResolvedValueOnce(null) // base superseded?
      .mockResolvedValue(null);
    jest
      .spyOn(settlementHelper, 'lockAuthenticatedSettlement')
      .mockResolvedValue(settlement('1400.00'));
    const view = await correctReceipt(
      tx as never,
      STAFF,
      TENANT,
      leaf,
      RECEIPT,
      { intent_id: INTENT, reason: 'Amount keyed wrongly' },
      evidence,
    );
    expect(view.version_no).toBe(2);
    expect(view.supersedes_id).toBe(RECEIPT);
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

  it('a superseded version cannot be corrected or delivered', async () => {
    const tx = mockTx();
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(receiptRow())
      .mockResolvedValueOnce({ id: 'newer' });
    expect(
      await refusal(
        correctReceipt(
          tx as never,
          STAFF,
          TENANT,
          leaf,
          RECEIPT,
          { intent_id: INTENT, reason: 'x' },
          evidence,
        ),
      ),
    ).toBe(ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT);
    const d = mockTx();
    d.statement_receipts.findFirst
      .mockResolvedValueOnce(receiptRow())
      .mockResolvedValueOnce({ id: 'newer' });
    expect(
      await refusal(
        deliverReceipt(d as never, STAFF, TENANT, leaf, RECEIPT, {
          intent_id: INTENT,
          recipient_guardian_id: GUARDIAN,
          channel: 'portal',
        }),
      ),
    ).toBe(ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT);
  });

  it('delivery is a separate operation refused while no payer-recipient policy is approved', async () => {
    const tx = mockTx();
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(receiptRow())
      .mockResolvedValueOnce(null);
    expect(
      await refusal(
        deliverReceipt(tx as never, STAFF, TENANT, leaf, RECEIPT, {
          intent_id: INTENT,
          recipient_guardian_id: GUARDIAN,
          channel: 'portal',
        }),
      ),
    ).toBe(ErrorCode.STATEMENT_RECEIPT_RECIPIENT_NOT_AUTHORIZED);
    expect(tx.statement_receipt_deliveries.create).not.toHaveBeenCalled();
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('retrieval re-validates the recipient now: an unlinked guardian gets a non-disclosing 404', async () => {
    const tx = mockTx();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue({
      id: 'delivery-1',
      receipt_id: RECEIPT,
      recipient_guardian_id: GUARDIAN,
      channel: 'portal',
      state: 'QUEUED',
      request_digest: 'r'.repeat(64),
      requested_at: new Date(),
      organization_id: SCHOOL,
    });
    tx.statement_receipts.findFirst.mockResolvedValue(receiptRow());
    tx.student_guardians.findFirst.mockResolvedValue(null);
    expect(
      await refusal(
        retrieveDeliveredReceipt(
          tx as never,
          'guardian-user',
          TENANT,
          'delivery-1',
        ),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });
});
