/**
 * Tests for src/lib/payments/gateways/mpesa-gateway.ts
 * MpesaGateway — initiatePayment, checkStatus
 *
 * Initiation is routed entirely through the backend (`/payments/mpesa/initiate`);
 * no M-Pesa credentials are read or used client-side.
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
  randomUUID: vi.fn().mockReturnValue('mpesa-uuid-001'),
});

describe('MpesaGateway', () => {
  let gateway: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    const { MpesaGateway } = await import('@/lib/payments/gateways/mpesa-gateway');
    gateway = new MpesaGateway();
  });

  describe('initiatePayment', () => {
    it('throws when phoneNumber is missing', async () => {
      await expect(
        gateway.initiatePayment({
          amount: 1000,
          currency: 'KES',
          reference: 'INV-001',
          description: 'Fee',
        })
      ).rejects.toThrow('Phone number is required for M-Pesa payments');
    });

    it('returns success with pending status', async () => {
      mockPost.mockResolvedValue({
        data: { id: 'payment-db-001', CheckoutRequestID: 'ws_CO_0001', CustomerMessage: 'Please enter your M-Pesa PIN' },
      });

      const result = await gateway.initiatePayment({
        amount: 2500,
        currency: 'KES',
        phoneNumber: '+254712345678',
        reference: 'INV-004',
        description: 'School fees',
        metadata: { studentId: 'stu-1', tenantId: 'tenant-1', invoiceId: 'inv-1' },
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe('pending');
      expect(result.requiresAction).toBe(true);
      expect(result.transactionId).toBe('payment-db-001');
      expect(result.providerReference).toBe('ws_CO_0001');
    });

    it('routes initiation through the backend endpoint with an idempotency key', async () => {
      mockPost.mockResolvedValue({ data: { id: 'payment-002', CheckoutRequestID: 'ws_CO_002' } });

      await gateway.initiatePayment({
        amount: 1500,
        currency: 'KES',
        phoneNumber: '254700000001',
        reference: 'INV-005',
        description: 'Tuition',
        metadata: { studentId: 's2', tenantId: 't2', invoiceId: 'i2' },
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/finance/mpesa/initiate',
        expect.objectContaining({
          reference: 'INV-005',
          phone_number: '254700000001',
          amount: 1500,
          invoice_id: 'i2',
        }),
        expect.objectContaining({ headers: expect.objectContaining({ 'idempotency-key': expect.any(String) }) })
      );
    });

    it('returns failure when the backend returns an error payload', async () => {
      mockPost.mockResolvedValue({ data: { error: 'M-Pesa not configured' } });

      const result = await gateway.initiatePayment({
        amount: 100,
        currency: 'KES',
        phoneNumber: '254700000002',
        reference: 'INV-006',
        description: 'Fee',
        metadata: { studentId: 's3', tenantId: 't3' },
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.message).toBe('M-Pesa not configured');
    });

    it('returns failure when the backend request throws', async () => {
      mockPost.mockRejectedValue(new Error('STK push failed'));

      const result = await gateway.initiatePayment({
        amount: 100,
        currency: 'KES',
        phoneNumber: '254700000002',
        reference: 'INV-006',
        description: 'Fee',
        metadata: { studentId: 's3', tenantId: 't3' },
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.message).toBe('STK push failed');
    });
  });

  describe('checkStatus', () => {
    it('returns status from DB for non-pending payment', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p1',
          status: 'completed',
          amount: 2500,
          payment_reference: 'ws_CO_001',
          updated_at: '2026-01-01T10:00:00Z',
        },
      });

      const result = await gateway.checkStatus('p1');

      expect(result.transactionId).toBe('p1');
      expect(result.status).toBe('completed');
      expect(result.amount).toBe(2500);
      expect(result.currency).toBe('KES');
    });

    it('sets paidAt when status is completed', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p2',
          status: 'completed',
          amount: 1000,
          payment_reference: 'ref-1',
          updated_at: '2026-01-02T08:00:00Z',
        },
      });

      const result = await gateway.checkStatus('p2');
      expect(result.paidAt).toBeInstanceOf(Date);
    });

    it('returns pending status from the backend record', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p3',
          status: 'pending',
          amount: 500,
          payment_reference: 'ws_CO_PENDING',
          updated_at: '2026-01-01T09:00:00Z',
        },
      });

      const result = await gateway.checkStatus('p3');

      expect(mockGet).toHaveBeenCalledWith('/finance/payments/p3');
      expect(result.status).toBe('pending');
      expect(result.paidAt).toBeUndefined();
    });

    it('throws when payment not found', async () => {
      mockGet.mockResolvedValue({ data: null });

      await expect(gateway.checkStatus('nonexistent')).rejects.toThrow('Payment not found');
    });
  });
});
