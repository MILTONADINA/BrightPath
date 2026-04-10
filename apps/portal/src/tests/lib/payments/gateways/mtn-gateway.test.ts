/**
 * Tests for src/lib/payments/gateways/mtn-gateway.ts
 * MtnMomoGateway — initiatePayment, checkStatus
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const mockPost = vi.fn();
const mockGet = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

const mockRequestToPay = vi.fn();
const mockGetPaymentStatus = vi.fn();
const mockParseStatus = vi.fn();

vi.mock('@/lib/payments/processors/mtn-momo', () => ({
  mtnMomoClient: {
    requestToPay: (...args: unknown[]) => mockRequestToPay(...args),
    getPaymentStatus: (...args: unknown[]) => mockGetPaymentStatus(...args),
    parseStatus: (...args: unknown[]) => mockParseStatus(...args),
  },
}));

describe('MtnMomoGateway', () => {
  let gateway: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    const { MtnMomoGateway } = await import('@/lib/payments/gateways/mtn-gateway');
    gateway = new MtnMomoGateway();
  });

  describe('initiatePayment', () => {
    it('throws when phoneNumber is missing', async () => {
      await expect(
        gateway.initiatePayment({
          amount: 5000,
          currency: 'UGX',
          reference: 'INV-001',
          description: 'Fee',
        })
      ).rejects.toThrow('Phone number required for MTN MoMo');
    });

    it('returns success with pending status', async () => {
      mockRequestToPay.mockResolvedValue({ referenceId: 'mtn-ref-001' });
      mockPost.mockResolvedValue({ data: { id: 'payment-mtn-001' } });

      const result = await gateway.initiatePayment({
        amount: 10000,
        currency: 'UGX',
        phoneNumber: '256771234567',
        reference: 'INV-002',
        description: 'School fee',
        metadata: { studentId: 'stu-1', invoiceId: 'inv-1' },
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe('pending');
      expect(result.requiresAction).toBe(true);
      expect(result.transactionId).toBe('payment-mtn-001');
      expect(result.providerReference).toBe('mtn-ref-001');
    });

    it('calls requestToPay with correct payload shape', async () => {
      mockRequestToPay.mockResolvedValue({ referenceId: 'ref-1' });
      mockPost.mockResolvedValue({ data: { id: 'p1' } });

      await gateway.initiatePayment({
        amount: 5000,
        currency: 'UGX',
        phoneNumber: '256771234567',
        reference: 'INV-003',
        description: 'Fee',
      });

      expect(mockRequestToPay).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: '5000',
          currency: 'UGX',
          externalId: 'INV-003',
          payer: { partyIdType: 'MSISDN', partyId: '256771234567' },
          payerMessage: 'Fee',
        })
      );
    });

    it('creates payment record via backendApi.post', async () => {
      mockRequestToPay.mockResolvedValue({ referenceId: 'ref-2' });
      mockPost.mockResolvedValue({ data: { id: 'p2' } });

      await gateway.initiatePayment({
        amount: 3000,
        currency: 'UGX',
        phoneNumber: '256771234568',
        reference: 'INV-004',
        description: 'Tuition',
        metadata: { studentId: 's2', invoiceId: 'i2' },
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/payments',
        expect.objectContaining({
          amount: 3000,
          payment_method: 'mtn_momo',
          payment_reference: 'ref-2',
          status: 'pending',
        })
      );
    });

    it('returns failure when requestToPay throws', async () => {
      mockRequestToPay.mockRejectedValue(new Error('MTN API down'));

      const result = await gateway.initiatePayment({
        amount: 1000,
        currency: 'UGX',
        phoneNumber: '256771111111',
        reference: 'INV-005',
        description: 'Fee',
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.message).toBe('MTN API down');
    });

    it('passes payeeNote with reference', async () => {
      mockRequestToPay.mockResolvedValue({ referenceId: 'ref-3' });
      mockPost.mockResolvedValue({ data: { id: 'p3' } });

      await gateway.initiatePayment({
        amount: 2000,
        currency: 'GHS',
        phoneNumber: '233201234567',
        reference: 'INV-006',
        description: 'desc',
      });

      expect(mockRequestToPay).toHaveBeenCalledWith(
        expect.objectContaining({ payeeNote: 'Payment for INV-006' })
      );
    });
  });

  describe('checkStatus', () => {
    it('returns DB status for non-pending payment', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p1',
          status: 'completed',
          amount: 5000,
          payment_reference: 'mtn-ref-001',
        },
      });

      const result = await gateway.checkStatus('p1');

      expect(result.transactionId).toBe('p1');
      expect(result.status).toBe('completed');
      expect(result.currency).toBe('NGN');
    });

    it('queries MTN MoMo API for pending payments', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p2',
          status: 'pending',
          amount: 3000,
          payment_reference: 'mtn-pending-ref',
        },
      });

      mockGetPaymentStatus.mockResolvedValue({
        status: 'SUCCESSFUL',
        amount: '3000',
        currency: 'UGX',
        financialTransactionId: 'fin-001',
      });
      mockParseStatus.mockReturnValue('completed');

      await gateway.checkStatus('p2');

      expect(mockGetPaymentStatus).toHaveBeenCalledWith('mtn-pending-ref');
    });

    it('updates status when MTN confirms different status', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p3',
          status: 'pending',
          amount: 1500,
          payment_reference: 'mtn-ref-003',
        },
      });

      mockGetPaymentStatus.mockResolvedValue({
        status: 'SUCCESSFUL',
        amount: '1500',
        currency: 'UGX',
        financialTransactionId: 'fin-002',
      });
      mockParseStatus.mockReturnValue('completed');

      await gateway.checkStatus('p3');

      expect(mockPatch).toHaveBeenCalledWith('/payments/p3', { status: 'completed' });
    });

    it('falls back to DB status if MTN API query fails', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p4',
          status: 'pending',
          amount: 2000,
          payment_reference: 'mtn-ref-004',
        },
      });

      mockGetPaymentStatus.mockRejectedValue(new Error('MTN unavailable'));

      const result = await gateway.checkStatus('p4');

      expect(result.status).toBe('pending');
      expect(mockPatch).not.toHaveBeenCalled();
    });

    it('throws when payment not found', async () => {
      mockGet.mockResolvedValue({ data: null });

      await expect(gateway.checkStatus('nonexistent')).rejects.toThrow('Payment not found');
    });

    it('returns provider reference from MTN status', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p5',
          status: 'pending',
          amount: 4000,
          payment_reference: 'mtn-ref-005',
        },
      });

      mockGetPaymentStatus.mockResolvedValue({
        status: 'SUCCESSFUL',
        amount: '4000',
        currency: 'UGX',
        financialTransactionId: 'fin-trans-005',
      });
      mockParseStatus.mockReturnValue('completed');

      const result = await gateway.checkStatus('p5');

      expect(result.providerReference).toBe('fin-trans-005');
    });
  });
});
