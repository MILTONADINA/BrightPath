/**
 * Branch coverage for statement-receipt-delivery.helper.ts around the
 * payer-recipient gate: the policy-unapproved refusal keeps the delivery row
 * and the audit unwritten, a replayed intent short-circuits before the
 * receipt and the recipient read, a superseded receipt refuses before the
 * recipient authority is read, and retrieval stays a non-disclosing 404 that
 * never renders the receipt view. The queued-delivery success lines stay
 * behind the unapproved policy constant (isPayerRecipientPolicyApproved),
 * which no spec can flip: the helper calls it through its module-local
 * binding, so neither jest.mock factories nor spies reach it.
 */
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { RECORD_BOUNDARY_OPERATIONS as OPS } from '../../common/capabilities/record-boundaries.capabilities';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { asTx } from '../../common/testing/prisma-double.spec-helper';
import { recordIntentDigest } from '../record-boundary-common.helper';
import { receiptView } from './statement-receipt-write.helper';
import {
  deliverReceipt,
  retrieveDeliveredReceipt,
} from './statement-receipt-delivery.helper';
import type { RecordBoundaryReceiptDeliverDto } from './dto/statement-receipt.dto';

jest.mock('./statement-receipt-write.helper', () => ({
  ...jest.requireActual('./statement-receipt-write.helper'),
  receiptView: jest.fn(),
}));

const T = 't';
const O = 'org-1';
const scope: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [O],
};
const dto: RecordBoundaryReceiptDeliverDto = {
  recipient_guardian_id: 'g',
  channel: 'portal',
  intent_id: 'i3',
};

const receiptRow = (over: Record<string, unknown> = {}) => ({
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
  amount: '10',
  content: { a: 1 },
  correction_reason: null,
  request_digest: 'rd',
  issued_by: 'u',
  issued_at: new Date('2026-03-04T00:00:00Z'),
  ...over,
});

const deliveryRow = (over: Record<string, unknown> = {}) => ({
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

const mkTx = () => ({
  statement_receipts: { findFirst: jest.fn() },
  statement_receipt_deliveries: { findFirst: jest.fn(), create: jest.fn() },
  student_guardians: { findFirst: jest.fn() },
  audit_logs: { create: jest.fn() },
});

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return error as DomainException;
  }
  return null;
};

describe('statement-receipt-delivery branch proofs', () => {
  it('refuses a linked recipient while the payer-recipient policy is unapproved', async () => {
    const tx = mkTx();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(null);
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(receiptRow())
      .mockResolvedValue(null);
    tx.student_guardians.findFirst.mockResolvedValue({
      guardians: { user_id: 'guardian-user' },
    });
    const error = await refusal(
      deliverReceipt(asTx(tx), 'u', T, scope, 'r1', dto),
    );
    expect(error?.code).toBe(
      ErrorCode.STATEMENT_RECEIPT_RECIPIENT_NOT_AUTHORIZED,
    );
    expect(error?.getStatus()).toBe(403);
    expect(error?.getResponse()).toMatchObject({
      message: 'This person cannot receive receipts for this learner.',
    });
    expect(tx.student_guardians.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          student_id: 's',
          guardian_id: 'g',
          guardians: { is: { tenant_id: T, user_id: { not: null } } },
        },
      }),
    );
    expect(tx.statement_receipt_deliveries.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('short-circuits a replayed delivery intent before the receipt and the recipient', async () => {
    const digest = recordIntentDigest(OPS.STATEMENT_RECEIPT_DELIVER, dto, {
      receiptId: 'r1',
    });
    const tx = mkTx();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(
      deliveryRow({ request_digest: digest }),
    );
    const out = await deliverReceipt(asTx(tx), 'u', T, scope, 'r1', dto);
    expect(out).toMatchObject({
      id: 'd1',
      receipt_id: 'r1',
      recipient_guardian_id: 'g',
      channel: 'email',
      state: 'QUEUED',
      requested_at: '2026-03-04T00:00:00.000Z',
    });
    expect(tx.statement_receipts.findFirst).not.toHaveBeenCalled();
    expect(tx.student_guardians.findFirst).not.toHaveBeenCalled();
    expect(tx.statement_receipt_deliveries.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses a superseded receipt before the recipient authority is read', async () => {
    const tx = mkTx();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(null);
    tx.statement_receipts.findFirst
      .mockResolvedValueOnce(receiptRow())
      .mockResolvedValue({ id: 'newer' });
    const error = await refusal(
      deliverReceipt(asTx(tx), 'u', T, scope, 'r1', dto),
    );
    expect(error?.code).toBe(ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT);
    expect(error?.getStatus()).toBe(409);
    expect(error?.getResponse()).toMatchObject({
      message:
        'A newer version of this receipt exists. Deliver the latest version.',
    });
    expect(tx.student_guardians.findFirst).not.toHaveBeenCalled();
    expect(tx.statement_receipt_deliveries.create).not.toHaveBeenCalled();
  });

  it('answers the non-disclosing 404 for a recipient whose account is not the actor', async () => {
    const tx = mkTx();
    tx.statement_receipt_deliveries.findFirst.mockResolvedValue(deliveryRow());
    tx.statement_receipts.findFirst.mockResolvedValue(receiptRow());
    tx.student_guardians.findFirst.mockResolvedValue({
      guardians: { user_id: 'other-user' },
    });
    const error = await refusal(
      retrieveDeliveredReceipt(asTx(tx), 'u', T, 'd1'),
    );
    expect(error?.code).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    expect(error?.getStatus()).toBe(404);
    expect(error?.getResponse()).toMatchObject({ message: 'Not found' });
    expect(receiptView).not.toHaveBeenCalled();
  });
});
