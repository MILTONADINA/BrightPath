import { promises as dns } from 'node:dns';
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

describe('MoMo initiation outcome branches', () => {
  // INV-SEC-081: collection_url egress resolves DNS first; answer with a
  // public address so these specs exercise the provider contract offline.
  beforeEach(() => {
    jest
      .spyOn(dns, 'lookup')
      .mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockedAxios.post.mockRejectedValue(new Error('definitive rejection'));
    mockedAxios.isAxiosError.mockReturnValue(false);
    guard.mockResolvedValue(undefined);
    release.mockResolvedValue(undefined);
  });

  it('returns true without touching the database when the provider accepts', async () => {
    const { prisma, payments } = harness();
    mockedAxios.post.mockResolvedValue({ data: { transactionId: 't1' } });
    await expect(
      raiseMomoAndRecordOutcome(prisma as never, { error: jest.fn() }, args),
    ).resolves.toBe(true);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(payments.updateMany).not.toHaveBeenCalled();
  });

  it('rethrows non-integrity relation guard errors', async () => {
    const { prisma, payments } = harness();
    guard.mockRejectedValue(new Error('db down'));
    await expect(
      raiseMomoAndRecordOutcome(prisma as never, { error: jest.fn() }, args),
    ).rejects.toThrow('db down');
    expect(payments.updateMany).not.toHaveBeenCalled();
  });

  it('fails closed when no live pending payment is found', async () => {
    const { prisma, payments } = harness();
    payments.findFirst.mockResolvedValue(null);
    await expect(
      raiseMomoAndRecordOutcome(prisma as never, { error: jest.fn() }, args),
    ).rejects.toMatchObject({ response: expect.anything() });
    expect(payments.updateMany).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
  });

  it('tolerates non-object metadata when poisoning a relation', async () => {
    const { prisma, payments } = harness();
    payments.findFirst.mockResolvedValue({ id: 'payment-1', metadata: ['x'] });
    guard.mockRejectedValue(new FinanceRelationIntegrityException('bad'));
    await expect(
      raiseMomoAndRecordOutcome(prisma as never, { error: jest.fn() }, args),
    ).resolves.toBe(false);
    expect(payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        data: {
          status: 'failed',
          metadata: {
            needs_review: true,
            review_reason: 'relation_integrity_failure',
          },
        },
      }),
    );
  });
});
