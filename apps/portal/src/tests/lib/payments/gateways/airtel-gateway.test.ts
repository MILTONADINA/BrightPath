/**
 * Tests for src/lib/payments/gateways/airtel-gateway.ts
 * AirtelMoneyGateway — initiatePayment, checkStatus
 *
 * Initiation is routed entirely through the backend (`/payments/airtel/initiate`);
 * no Airtel Money credentials are read or used client-side.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPost = vi.fn();
const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

vi.stubGlobal('crypto', {
  randomUUID: vi.fn().mockReturnValue('airtel-uuid-001'),
});

describe('AirtelMoneyGateway', () => {
  let gateway: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    const { AirtelMoneyGateway } = await import('@/lib/payments/gateways/airtel-gateway');
    gateway = new AirtelMoneyGateway();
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
      ).rejects.toThrow('Phone number required for Airtel Money');
    });

    it('returns success response when payment initiates correctly', async () => {
      mockPost.mockResolvedValue({ data: { id: 'db-payment-001', transactionId: 'airtel-tx-001' } });

      const result = await gateway.initiatePayment({
        amount: 5000,
        currency: 'UGX',
        phoneNumber: '256712345678',
        reference: 'INV-001',
        description: 'School fee',
        metadata: { studentId: 'stu-1', invoiceId: 'inv-1' },
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe('pending');
      expect(result.requiresAction).toBe(true);
      expect(result.transactionId).toBe('db-payment-001');
      expect(result.providerReference).toBe('airtel-tx-001');
    });

    it('routes initiation through the backend endpoint with an idempotency key', async () => {
      mockPost.mockResolvedValue({ data: { id: 'db-002', transactionId: 'airtel-tx-002' } });

      await gateway.initiatePayment({
        amount: 2000,
        currency: 'UGX',
        phoneNumber: '256712000000',
        reference: 'INV-002',
        description: 'Tuition',
        metadata: { studentId: 's2', invoiceId: 'i2' },
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/payments/airtel/initiate',
        expect.objectContaining({
          reference: 'INV-002',
          phoneNumber: '256712000000',
          // INV-MONEY-002: AirtelInitiateDto.amount is @IsExactMoney.
          amount: '2000.00',
          currency: 'UGX',
          invoiceId: 'i2',
        }),
        expect.objectContaining({ headers: expect.objectContaining({ 'idempotency-key': expect.any(String) }) })
      );
    });

    it('returns failure response when the backend returns an error payload', async () => {
      mockPost.mockResolvedValue({ data: { error: 'Airtel not configured' } });

      const result = await gateway.initiatePayment({
        amount: 1000,
        currency: 'UGX',
        phoneNumber: '256712345678',
        reference: 'INV-003',
        description: 'Fee',
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.message).toBe('Airtel not configured');
    });

    it('returns failure response when the backend request throws', async () => {
      mockPost.mockRejectedValue(new Error('client failure'));

      const result = await gateway.initiatePayment({
        amount: 1000,
        currency: 'UGX',
        phoneNumber: '256712345678',
        reference: 'INV-003',
        description: 'Fee',
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.message).toBe('client failure');
    });
  });

  describe('checkStatus', () => {
    it('returns status from backendApi payment record', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'db-payment-001',
          status: 'completed',
          amount: 5000,
          payment_reference: 'AM-REF-001',
        },
      });

      const result = await gateway.checkStatus('db-payment-001');

      expect(result.transactionId).toBe('db-payment-001');
      expect(result.status).toBe('completed');
      expect(result.amount).toBe(5000);
      expect(result.providerReference).toBe('AM-REF-001');
    });

    it('sets currency to UGX', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p1',
          status: 'pending',
          amount: 3000,
          payment_reference: null,
        },
      });

      const result = await gateway.checkStatus('p1');
      expect(result.currency).toBe('UGX');
    });

    it('throws when payment not found', async () => {
      mockGet.mockResolvedValue({ data: null });

      await expect(gateway.checkStatus('unknown-id')).rejects.toThrow('Payment not found');
    });

    it('queries /finance/payments/:transactionId endpoint', async () => {
      mockGet.mockResolvedValue({
        data: { id: 'p2', status: 'pending', amount: 100, payment_reference: null },
      });

      await gateway.checkStatus('p2');

      expect(mockGet).toHaveBeenCalledWith('/finance/payments/p2');
    });
  });
});
