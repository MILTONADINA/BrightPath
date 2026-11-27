import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { RECORD_BOUNDARY_OPERATIONS as OPS } from '../../common/capabilities/record-boundaries.capabilities';
import { recordIntentDigest } from '../record-boundary-common.helper';
import {
  NO_APPROVED_SETTLEMENT_EVIDENCE,
  assertStatementReceiptProfileApproved,
  isStatementReceiptProfileApproved,
  lockAuthenticatedSettlement,
  receiptContent,
} from './statement-receipt-settlement.helper';
import {
  correctReceipt,
  issueReceipt,
  scopedReceipt,
} from './statement-receipt-write.helper';
import {
  deliverReceipt,
  recipientHasCurrentAuthority,
  retrieveDeliveredReceipt,
} from './statement-receipt-delivery.helper';

jest.mock('../../finance/finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../finance/finance-organization-scope.helper', () => ({
  paymentOrganizationWhere: jest.fn().mockReturnValue({}),
}));

const T = 't';
const O = 'org-1';
const scope = { tenantWide: false, organizationIds: [O] } as never;
const evidenceOk = {
  read: jest
    .fn()
    .mockResolvedValue({ evidenceRef: 'ev1', authenticatedAt: new Date() }),
};
const evidenceNone = { read: jest.fn().mockResolvedValue(null) };

const payment = (over: Record<string, unknown> = {}) => ({
  id: 'pay',
  tenant_id: T,
  student_id: 's',
  invoice_id: null,
  receipt_number: 'R1',
  amount: new Prisma.Decimal('10'),
  currency: 'KES',
  payment_date: new Date('2026-03-04T00:00:00Z'),
  status: 'completed',
  students: { organization_id: O },
  ...over,
});
const receipt = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  tenant_id: T,
  organization_id: O,
  payment_id: 'pay',
  student_id: 's',
  version_no: 1,
  supersedes_id: null,
  content_digest: 'cd',
  source_version: 'sv',
  currency: 'KES',
  amount: new Prisma.Decimal('10'),
  content: { a: 1 },
  correction_reason: null,
  request_digest: 'rd',
  issued_by: 'u',
  issued_at: new Date('2026-03-04T00:00:00Z'),
  ...over,
});
const mkTx = () => ({
  payments: { findFirst: jest.fn() },
  statement_receipts: { findFirst: jest.fn(), create: jest.fn() },
  statement_receipt_deliveries: { findFirst: jest.fn(), create: jest.fn() },
  student_guardians: { findFirst: jest.fn() },
  audit_logs: { create: jest.fn() },
});
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as DomainException).getResponse() as { code: string };
  }
  return null;
};

describe('lockAuthenticatedSettlement', () => {
  it('locks a settled payment and returns its content-addressed body', async () => {
    const tx = mkTx();
    tx.payments.findFirst.mockResolvedValue(payment({ invoice_id: 'inv' }));
    const s = await lockAuthenticatedSettlement(
      tx as never,
      T,
      'pay',
      scope,
      evidenceOk,
    );
    expect(s).toMatchObject({
      paymentId: 'pay',
      organizationId: O,
      currency: 'KES',
      amount: '10.00',
    });
    expect(s.body).toMatchObject({
      invoice_id: 'inv',
      payment_date: '2026-03-04',
      settlement_evidence_ref: 'ev1',
    });
    const { content, digest } = receiptContent(s, 2, 'prev');
    expect(content).toMatchObject({
      version_no: 2,
      supersedes_id: 'prev',
      source_version: s.sourceVersion,
    });
    expect(digest).toHaveLength(64);
  });

  it('hides an invisible payment or one that moved school after the lock', async () => {
    const tx = mkTx();
    tx.payments.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(
        lockAuthenticatedSettlement(tx as never, T, 'pay', scope, evidenceOk),
      ),
    ).not.toBeNull();
    tx.payments.findFirst.mockReset();
    tx.payments.findFirst
      .mockResolvedValueOnce(payment())
      .mockResolvedValueOnce(
        payment({ students: { organization_id: 'other' } }),
      );
    expect(
      await codeOf(
        lockAuthenticatedSettlement(tx as never, T, 'pay', scope, evidenceOk),
      ),
    ).not.toBeNull();
    tx.payments.findFirst.mockReset();
    tx.payments.findFirst
      .mockResolvedValueOnce(payment())
      .mockResolvedValueOnce(null);
    expect(
      await codeOf(
        lockAuthenticatedSettlement(tx as never, T, 'pay', scope, evidenceOk),
      ),
    ).not.toBeNull();
  });

  it('refuses a non-settled status or missing evidence as not authenticated', async () => {
    const tx = mkTx();
    tx.payments.findFirst.mockResolvedValue(payment({ status: 'pending' }));
    expect(
      await codeOf(
        lockAuthenticatedSettlement(tx as never, T, 'pay', scope, evidenceOk),
      ),
    ).toMatchObject({
      code: ErrorCode.STATEMENT_RECEIPT_SETTLEMENT_NOT_AUTHENTICATED,
    });
    tx.payments.findFirst.mockResolvedValue(payment());
    expect(
      await codeOf(
        lockAuthenticatedSettlement(tx as never, T, 'pay', scope, evidenceNone),
      ),
    ).toMatchObject({
      code: ErrorCode.STATEMENT_RECEIPT_SETTLEMENT_NOT_AUTHENTICATED,
    });
  });
});

describe('statement receipt write', () => {
  const issueDto = { payment_id: 'pay', intent_id: 'i1' } as never;

  it('scopedReceipt is non-disclosing', async () => {
    const tx = mkTx();
    tx.statement_receipts.findFirst.mockResolvedValue(
      receipt({ organization_id: 'other' }),
    );
    expect(
      await codeOf(scopedReceipt(tx as never, T, scope, { id: 'r1' })),
    ).not.toBeNull();
    expect(tx.statement_receipts.findFirst.mock.calls[0][0].where).toEqual({
      id: 'r1',
      tenant_id: T,
    });
  });

  it('issue replays a prior intent, hides other schools and rejects a changed one', async () => {
    const digest = recordIntentDigest(OPS.STATEMENT_RECEIPT_ISSUE, issueDto);
    const tx = mkTx();
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(receipt({ request_digest: digest }))
      .mockResolvedValueOnce({ id: 'next' });
    const res = await issueReceipt(
      tx as never,
      'u',
      T,
      scope,
      issueDto,
      evidenceOk,
    );
    expect(res).toMatchObject({ id: 'r1', superseded_by_id: 'next' });
    tx.statement_receipts.findFirst.mockReset();
    tx.statement_receipts.findFirst.mockResolvedValueOnce(
      receipt({ organization_id: 'other' }),
    );
    expect(
      await codeOf(
        issueReceipt(tx as never, 'u', T, scope, issueDto, evidenceOk),
      ),
    ).not.toBeNull();
    tx.statement_receipts.findFirst.mockResolvedValueOnce(
      receipt({ request_digest: 'zz' }),
    );
    expect(
      await codeOf(
        issueReceipt(tx as never, 'u', T, scope, issueDto, evidenceOk),
      ),
    ).toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('issue creates version 1, audits, and handles an existing original', async () => {
    const tx = mkTx();
    tx.payments.findFirst.mockResolvedValue(payment());
    tx.statement_receipts.findFirst.mockResolvedValue(null);
    tx.statement_receipts.create.mockResolvedValue(receipt());
    const res = await issueReceipt(
      tx as never,
      'u',
      T,
      scope,
      issueDto,
      evidenceOk,
    );
    expect(res.id).toBe('r1');
    expect(tx.statement_receipts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      organization_id: O,
      payment_id: 'pay',
      version_no: 1,
      supersedes_id: null,
      issued_by: 'u',
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'STATEMENT_RECEIPT_ISSUE',
      school_id: O,
    });

    // existing original: same source version -> returned; otherwise correction needed
    const settled = await lockAuthenticatedSettlement(
      tx as never,
      T,
      'pay',
      scope,
      evidenceOk,
    );
    const tx2 = mkTx();
    tx2.payments.findFirst.mockResolvedValue(payment());
    tx2.statement_receipts.findFirst
      .mockResolvedValueOnce(null) // replay
      .mockResolvedValueOnce(receipt({ source_version: settled.sourceVersion })) // original
      .mockResolvedValueOnce(null); // superseded lookup in view
    expect(
      (await issueReceipt(tx2 as never, 'u', T, scope, issueDto, evidenceOk))
        .id,
    ).toBe('r1');
    const tx3 = mkTx();
    tx3.payments.findFirst.mockResolvedValue(payment());
    tx3.statement_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(receipt({ source_version: 'stale' }));
    expect(
      await codeOf(
        issueReceipt(tx3 as never, 'u', T, scope, issueDto, evidenceOk),
      ),
    ).toMatchObject({
      code: ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT,
    });
  });

  it('maps unique violations and rethrows other create errors', async () => {
    const mk = (err: unknown) => {
      const tx = mkTx();
      tx.payments.findFirst.mockResolvedValue(payment());
      tx.statement_receipts.findFirst.mockResolvedValue(null);
      tx.statement_receipts.create.mockRejectedValue(err);
      return tx;
    };
    const dup = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    expect(
      await codeOf(
        issueReceipt(mk(dup) as never, 'u', T, scope, issueDto, evidenceOk),
      ),
    ).toMatchObject({
      code: ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT,
    });
    const boom = new Error('boom');
    await expect(
      issueReceipt(mk(boom) as never, 'u', T, scope, issueDto, evidenceOk),
    ).rejects.toBe(boom);
  });

  it('correct refuses stale base, unchanged settlement, and creates a linked version', async () => {
    const dto = { intent_id: 'i2', reason: 'typo' } as never;
    const tx = mkTx();
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(receipt())
      .mockResolvedValueOnce({ id: 'newer' });
    expect(
      await codeOf(
        correctReceipt(tx as never, 'u', T, scope, 'r1', dto, evidenceOk),
      ),
    ).toMatchObject({
      code: ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT,
    });

    const settled = await lockAuthenticatedSettlement(
      (() => {
        const t = mkTx();
        t.payments.findFirst.mockResolvedValue(payment());
        return t;
      })() as never,
      T,
      'pay',
      scope,
      evidenceOk,
    );
    const tx2 = mkTx();
    tx2.payments.findFirst.mockResolvedValue(payment());
    tx2.statement_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(receipt({ source_version: settled.sourceVersion }))
      .mockResolvedValueOnce(null);
    expect(
      await codeOf(
        correctReceipt(tx2 as never, 'u', T, scope, 'r1', dto, evidenceOk),
      ),
    ).toMatchObject({
      code: ErrorCode.STATEMENT_RECEIPT_NO_CHANGE,
    });

    const tx3 = mkTx();
    tx3.payments.findFirst.mockResolvedValue(
      payment({ amount: new Prisma.Decimal('12') }),
    );
    tx3.statement_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(receipt())
      .mockResolvedValueOnce(null);
    tx3.statement_receipts.create.mockResolvedValue(
      receipt({ id: 'r2', version_no: 2, supersedes_id: 'r1' }),
    );
    const res = await correctReceipt(
      tx3 as never,
      'u',
      T,
      scope,
      'r1',
      dto,
      evidenceOk,
    );
    expect(res.id).toBe('r2');
    expect(tx3.statement_receipts.create.mock.calls[0][0].data).toMatchObject({
      version_no: 2,
      supersedes_id: 'r1',
      correction_reason: 'typo',
    });
    expect(tx3.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'STATEMENT_RECEIPT_CORRECT',
    );
  });
});

describe('statement receipt delivery', () => {
  const dto = {
    recipient_guardian_id: 'g',
    channel: 'email',
    intent_id: 'i3',
  } as never;
  const delivery = (over: Record<string, unknown> = {}) => ({
    id: 'd1',
    receipt_id: 'r1',
    recipient_guardian_id: 'g',
    channel: 'email',
    state: 'QUEUED',
    request_digest: 'x',
    requested_at: new Date('2026-03-04T00:00:00Z'),
    organization_id: O,
    ...over,
  });

  it('recipient authority is false while the policy is unapproved', async () => {
    const tx = mkTx();
    tx.student_guardians.findFirst.mockResolvedValue({
      guardians: { user_id: 'u9' },
    });
    expect(
      await recipientHasCurrentAuthority(tx as never, T, 's', 'g'),
    ).toEqual({ authorized: false, userId: 'u9' });
    tx.student_guardians.findFirst.mockResolvedValue(null);
    expect(
      await recipientHasCurrentAuthority(tx as never, T, 's', 'g'),
    ).toEqual({ authorized: false, userId: null });
    expect(tx.student_guardians.findFirst.mock.calls[0][0].where).toMatchObject(
      { tenant_id: T, student_id: 's', guardian_id: 'g' },
    );
  });

  it('replays a prior delivery intent within scope only', async () => {
    const digest = recordIntentDigest(OPS.STATEMENT_RECEIPT_DELIVER, dto, {
      receiptId: 'r1',
    });
    const tx = mkTx();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(
      delivery({ request_digest: digest }),
    );
    expect(
      await deliverReceipt(tx as never, 'u', T, scope, 'r1', dto),
    ).toMatchObject({
      id: 'd1',
      state: 'QUEUED',
      requested_at: '2026-03-04T00:00:00.000Z',
    });
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(
      delivery({ organization_id: 'other' }),
    );
    expect(
      await codeOf(deliverReceipt(tx as never, 'u', T, scope, 'r1', dto)),
    ).not.toBeNull();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(delivery());
    expect(
      await codeOf(deliverReceipt(tx as never, 'u', T, scope, 'r1', dto)),
    ).toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('refuses a superseded receipt and an unauthorised recipient', async () => {
    const tx = mkTx();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(null);
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(receipt())
      .mockResolvedValueOnce({ id: 'newer' });
    expect(
      await codeOf(deliverReceipt(tx as never, 'u', T, scope, 'r1', dto)),
    ).toMatchObject({
      code: ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT,
    });
    tx.statement_receipts.findFirst.mockReset();
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(receipt())
      .mockResolvedValueOnce(null);
    tx.student_guardians.findFirst.mockResolvedValue({
      guardians: { user_id: 'u' },
    });
    expect(
      await codeOf(deliverReceipt(tx as never, 'u', T, scope, 'r1', dto)),
    ).toMatchObject({
      code: ErrorCode.STATEMENT_RECEIPT_RECIPIENT_NOT_AUTHORIZED,
    });
    expect(tx.statement_receipt_deliveries.create).not.toHaveBeenCalled();
  });

  it('retrieval is a non-disclosing 404 for missing delivery, missing receipt, or no authority', async () => {
    const tx = mkTx();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(retrieveDeliveredReceipt(tx as never, 'u', T, 'd1')),
    ).not.toBeNull();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(delivery());
    tx.statement_receipts.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(retrieveDeliveredReceipt(tx as never, 'u', T, 'd1')),
    ).not.toBeNull();
    expect(
      tx.statement_receipts.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: T, organization_id: O });
    tx.statement_receipts.findFirst.mockResolvedValue(receipt());
    tx.student_guardians.findFirst.mockResolvedValue({
      guardians: { user_id: 'u' },
    });
    expect(
      await codeOf(retrieveDeliveredReceipt(tx as never, 'u', T, 'd1')),
    ).not.toBeNull();
  });
});

describe('statement receipt profile and replay', () => {
  it('the profile is not approved and no settlement evidence is read', async () => {
    expect(isStatementReceiptProfileApproved()).toBe(false);
    expect(() => assertStatementReceiptProfileApproved()).toThrow(
      DomainException,
    );
    expect(
      await NO_APPROVED_SETTLEMENT_EVIDENCE.read({} as never, T, 'pay'),
    ).toBeNull();
  });

  it('correct replays a prior intent without creating a version', async () => {
    const dto = { intent_id: 'i2', reason: 'typo' } as never;
    const digest = recordIntentDigest(OPS.STATEMENT_RECEIPT_CORRECT, dto, {
      receiptId: 'r1',
    });
    const tx = mkTx();
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(receipt({ request_digest: digest }))
      .mockResolvedValueOnce(null);
    expect(
      (await correctReceipt(tx as never, 'u', T, scope, 'r1', dto, evidenceOk))
        .id,
    ).toBe('r1');
    expect(tx.statement_receipts.create).not.toHaveBeenCalled();
  });
});
