import axios from 'axios';
import { raiseMomoAndRecordOutcome } from './momo-initiation-outcome.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from './finance-relation-integrity-preflight.helper';
import { releaseInvoicePaymentAttempt } from './pending-payment-idempotency.helper';

jest.mock('axios');
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn(),
}));
jest.mock('./pending-payment-idempotency.helper', () => ({
  releaseInvoicePaymentAttempt: jest.fn(),
}));

const guard = lockAndAssertPaymentRelations as jest.Mock;
const release = releaseInvoicePaymentAttempt as jest.Mock;
const mockedAxios = axios as jest.Mocked<typeof axios>;

function harness() {
  const payments = {
    findFirst: jest.fn().mockResolvedValue({
      id: 'payment-1',
      metadata: { provider_outcome: 'not_sent' },
    }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const tx = { payments };
  const prisma = {
    ...tx,
    $transaction: jest.fn((work: (client: typeof tx) => Promise<unknown>) =>
      work(tx),
    ),
  };
  return { payments, prisma, tx };
}

const args = {
  tenantId: 'tenant-1',
  invoiceId: 'invoice-1',
  paymentId: 'payment-1',
  gateway: 'mtn' as const,
  reference: 'provider-reference-1',
  currency: 'UGX',
  config: {
    collection_url: 'https://provider.example/collect',
    api_key: 'secret',
  },
  request: { amount: '50.00', phone: '+256700000000' },
  reservation: {
    tenantId: 'tenant-1',
    invoiceId: 'invoice-1',
    gateway: 'mtn',
    token: 'reservation-1',
  },
};

describe('MoMo rejected-initiation relation boundary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAxios.post.mockRejectedValue(new Error('definitive rejection'));
    mockedAxios.isAxiosError.mockReturnValue(false);
    guard.mockResolvedValue(undefined);
    release.mockResolvedValue(undefined);
  });

  it('proves and rereads the payment in one transaction before retiring it', async () => {
    const { payments, prisma, tx } = harness();

    await expect(
      raiseMomoAndRecordOutcome(prisma as never, { error: jest.fn() }, args),
    ).resolves.toBe(false);

    expect(guard).toHaveBeenCalledWith(tx, expect.any(Object));
    expect(guard.mock.invocationCallOrder[0]).toBeLessThan(
      payments.findFirst.mock.invocationCallOrder[0],
    );
    expect(payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'failed' } }),
    );
    expect(release).toHaveBeenCalled();
  });

  it('records definitive provider failure while flagging relation poison', async () => {
    const { payments, prisma } = harness();
    guard.mockRejectedValue(
      new FinanceRelationIntegrityException('Rejected MoMo payment'),
    );

    await expect(
      raiseMomoAndRecordOutcome(prisma as never, { error: jest.fn() }, args),
    ).resolves.toBe(false);

    expect(payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: 'failed',
          metadata: expect.objectContaining({
            needs_review: true,
            review_reason: 'relation_integrity_failure',
          }),
        },
      }),
    );
  });
});
