/**
 * Tests for src/lib/payments/gateways/mtn-gateway.ts
 * MtnMomoGateway — initiatePayment, checkStatus
 *
 * Initiation is routed entirely through the backend (`/payments/mtn/initiate`);
 * no MTN MoMo credentials are read or used client-side.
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
  randomUUID: vi.fn().mockReturnValue('mtn-uuid-001'),
});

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
      mockPost.mockResolvedValue({ data: { id: 'payment-mtn-001', referenceId: 'mtn-ref-001' } });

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

    it('routes initiation through the backend endpoint with an idempotency key', async () => {
      mockPost.mockResolvedValue({ data: { id: 'p1', referenceId: 'ref-1' } });

      await gateway.initiatePayment({
        amount: 5000,
        currency: 'UGX',
        phoneNumber: '256771234567',
        reference: 'INV-003',
        description: 'Fee',
        metadata: { invoiceId: 'i3' },
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/finance/payments/mtn/initiate',
        expect.objectContaining({
          reference: 'INV-003',
          phoneNumber: '256771234567',
          // INV-MONEY-002: MobileMoneyInitiateDto.amount is @IsExactMoney.
          amount: '5000.00',
          currency: 'UGX',
          invoiceId: 'i3',
        }),
        expect.objectContaining({ headers: expect.objectContaining({ 'idempotency-key': expect.any(String) }) })
      );
    });

    it('returns failure when the backend returns an error payload', async () => {
      mockPost.mockResolvedValue({ data: { error: 'MTN not configured' } });

      const result = await gateway.initiatePayment({
        amount: 1000,
        currency: 'UGX',
        phoneNumber: '256771111111',
        reference: 'INV-005',
        description: 'Fee',
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.message).toBe('MTN not configured');
    });

    it('returns failure when the backend request throws', async () => {
      mockPost.mockRejectedValue(new Error('MTN API down'));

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

    it('returns pending status from the backend record', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p2',
          status: 'pending',
          amount: 3000,
          payment_reference: 'mtn-pending-ref',
        },
      });

      const result = await gateway.checkStatus('p2');

      expect(mockGet).toHaveBeenCalledWith('/finance/payments/p2');
      expect(result.status).toBe('pending');
    });

    it('throws when payment not found', async () => {
      mockGet.mockResolvedValue({ data: null });

      await expect(gateway.checkStatus('nonexistent')).rejects.toThrow('Payment not found');
    });

    it('returns provider reference from the backend record', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p5',
          status: 'pending',
          amount: 4000,
          payment_reference: 'mtn-ref-005',
        },
      });

      const result = await gateway.checkStatus('p5');

      expect(result.providerReference).toBe('mtn-ref-005');
    });
  });
});
