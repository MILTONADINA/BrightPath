import { ErrorCode } from '../common/errors/error-codes';
import {
  markInvoicePaymentAttemptIndeterminate,
  PaymentAttemptReservation,
  releaseInvoicePaymentAttempt,
  stripeDuplicatePendingPaymentRef,
} from './pending-payment-idempotency.helper';
import { initiateReservedStripeIntent } from './stripe-intent-initiation.helper';
import { createStripePendingPayment } from './stripe-pending-payment.helper';
import { requestStripePaymentIntent } from './stripe-payment-intent-request.helper';

jest.mock('./pending-payment-idempotency.helper', () => ({
  markInvoicePaymentAttemptIndeterminate: jest.fn(),
  releaseInvoicePaymentAttempt: jest.fn(),
  stripeDuplicatePendingPaymentRef: jest.fn(),
}));
jest.mock('./stripe-pending-payment.helper', () => ({
  createStripePendingPayment: jest.fn(),
}));
jest.mock('./stripe-payment-intent-request.helper', () => ({
  requestStripePaymentIntent: jest.fn(),
}));

const markIndeterminate = jest.mocked(markInvoicePaymentAttemptIndeterminate);
const releaseAttempt = jest.mocked(releaseInvoicePaymentAttempt);
const duplicatePayment = jest.mocked(stripeDuplicatePendingPaymentRef);
const createPending = jest.mocked(createStripePendingPayment);
const requestIntent = jest.mocked(requestStripePaymentIntent);

const reservation: PaymentAttemptReservation = {
  key: 'attempt-key',
  token: 'attempt-token',
  tenantId: 'tenant-1',
  requestState: 'reserved',
};

const args = {
  reservation,
  secretKey: 'sk_test_exact',
  invoiceId: 'invoice-1',
  tenantId: 'tenant-1',
  studentId: 'student-1',
  organizationId: null,
  majorUnit: '12.34',
  minorUnit: 1234,
  currency: 'USD',
  livemode: false,
  nowMs: 1_000,
};

describe('Stripe intent durable handoff', () => {
  const logger = { error: jest.fn() };
  const prisma = {} as never;

  beforeEach(() => {
    jest.resetAllMocks();
    markIndeterminate.mockResolvedValue({
      ...reservation,
      requestState: 'indeterminate',
    });
    releaseAttempt.mockResolvedValue(undefined);
    duplicatePayment.mockResolvedValue(null);
    createPending.mockResolvedValue('payment-1');
  });

  it('releases the reservation after a definitive Stripe rejection', async () => {
    requestIntent.mockRejectedValue({
      type: 'StripeInvalidRequestError',
      message: 'invalid amount',
    });

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).resolves.toBeNull();
    expect(releaseAttempt).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ requestState: 'indeterminate' }),
      'stripe',
    );
  });

  it('retains the reservation when an unclassified provider failure is indeterminate', async () => {
    requestIntent.mockRejectedValue('connection closed');

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).resolves.toBeNull();
    expect(releaseAttempt).not.toHaveBeenCalled();
  });

  it('recognizes a nested definitive HTTP response without relying on a Stripe class', async () => {
    requestIntent.mockRejectedValue({ response: { status: 422 } });

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).resolves.toBeNull();
    expect(releaseAttempt).toHaveBeenCalledTimes(1);
  });

  it('fails closed when both the pending write and duplicate lookup are unavailable', async () => {
    requestIntent.mockResolvedValue({
      paymentIntentId: 'pi_exact_1',
      clientSecret: 'secret-1',
    });
    createPending.mockRejectedValue(new Error('write failed'));
    duplicatePayment.mockRejectedValue(new Error('lookup failed'));

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).rejects.toMatchObject({ code: ErrorCode.PAYMENT_GATEWAY_ERROR });
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('manual reconciliation is required'),
    );
  });

  it('adopts only the duplicate row carrying the same provider reference', async () => {
    requestIntent.mockResolvedValue({
      paymentIntentId: 'pi_exact_1',
      clientSecret: 'secret-1',
    });
    createPending.mockRejectedValue(new Error('write raced'));
    duplicatePayment.mockResolvedValue({
      paymentId: 'payment-existing',
      reference: 'pi_exact_1',
      status: 'pending',
      createdAt: new Date(0),
    });

    await expect(
      initiateReservedStripeIntent({ prisma, logger }, args),
    ).resolves.toEqual({
      paymentIntentId: 'pi_exact_1',
      clientSecret: 'secret-1',
      paymentId: 'payment-existing',
    });
  });
});
