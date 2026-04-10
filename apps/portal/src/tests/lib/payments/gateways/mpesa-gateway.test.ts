/**
 * Tests for src/lib/payments/gateways/mpesa-gateway.ts
 * MpesaGateway — initiatePayment, checkStatus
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

const mockInitiateSTKPush = vi.fn();
const mockQuerySTKPush = vi.fn();
const mockParsePaymentStatus = vi.fn();

vi.mock('@/lib/payments/processors/mpesa', () => ({
  mpesaClient: {
    initiateSTKPush: (...args: unknown[]) => mockInitiateSTKPush(...args),
    querySTKPush: (...args: unknown[]) => mockQuerySTKPush(...args),
    parsePaymentStatus: (...args: unknown[]) => mockParsePaymentStatus(...args),
  },
}));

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

    it('throws when studentId is missing in metadata', async () => {
      mockInitiateSTKPush.mockResolvedValue({ CheckoutRequestID: 'ws_CO_001', CustomerMessage: 'Enter PIN' });

      const result = await gateway.initiatePayment({
        amount: 1000,
        currency: 'KES',
        phoneNumber: '+254712345678',
        reference: 'INV-002',
        description: 'Fee',
        metadata: { tenantId: 'tenant-1' }, // missing studentId
      });

      // Returns failure object (caught internally)
      expect(result.success).toBe(false);
    });

    it('throws when tenantId is missing in metadata', async () => {
      mockInitiateSTKPush.mockResolvedValue({ CheckoutRequestID: 'ws_CO_002', CustomerMessage: 'Enter PIN' });

      const result = await gateway.initiatePayment({
        amount: 1000,
        currency: 'KES',
        phoneNumber: '+254712345678',
        reference: 'INV-003',
        description: 'Fee',
        metadata: { studentId: 'stu-1' }, // missing tenantId
      });

      expect(result.success).toBe(false);
    });

    it('returns success with pending status', async () => {
      mockInitiateSTKPush.mockResolvedValue({
        CheckoutRequestID: 'ws_CO_0001',
        CustomerMessage: 'Please enter your M-Pesa PIN',
      });
      mockPost.mockResolvedValue({ data: { id: 'payment-db-001' } });

      const result = await gateway.initiatePayment({
        amount: 2500,
        currency: 'KES',
        phoneNumber: '+254712345678',
        reference: 'INV-004',
        description: 'School fees',
        metadata: { studentId: 'stu-1', tenantId: 'tenant-1' },
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe('pending');
      expect(result.requiresAction).toBe(true);
      expect(result.transactionId).toBe('payment-db-001');
      expect(result.providerReference).toBe('ws_CO_0001');
    });

    it('creates payment record with correct method', async () => {
      mockInitiateSTKPush.mockResolvedValue({ CheckoutRequestID: 'ws_CO_002', CustomerMessage: 'PIN' });
      mockPost.mockResolvedValue({ data: { id: 'payment-002' } });

      await gateway.initiatePayment({
        amount: 1500,
        currency: 'KES',
        phoneNumber: '254700000001',
        reference: 'INV-005',
        description: 'Tuition',
        metadata: { studentId: 's2', tenantId: 't2' },
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/payments',
        expect.objectContaining({
          payment_method: 'mpesa',
          status: 'pending',
          amount: 1500,
        })
      );
    });

    it('returns failure when STK push fails', async () => {
      mockInitiateSTKPush.mockRejectedValue(new Error('STK push failed'));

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

    it('queries M-Pesa API when payment is still pending', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p3',
          status: 'pending',
          amount: 500,
          payment_reference: 'ws_CO_PENDING',
          updated_at: '2026-01-01T09:00:00Z',
        },
      });

      mockQuerySTKPush.mockResolvedValue({ ResultCode: 0 });
      mockParsePaymentStatus.mockReturnValue('completed');

      const result = await gateway.checkStatus('p3');

      expect(mockQuerySTKPush).toHaveBeenCalledWith('ws_CO_PENDING');
      expect(mockParsePaymentStatus).toHaveBeenCalledWith(0);
    });

    it('updates payment status when M-Pesa confirms completion', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p4',
          status: 'pending',
          amount: 750,
          payment_reference: 'ws_CO_004',
          updated_at: '2026-01-01T09:00:00Z',
        },
      });

      mockQuerySTKPush.mockResolvedValue({ ResultCode: 0 });
      mockParsePaymentStatus.mockReturnValue('completed');

      await gateway.checkStatus('p4');

      expect(mockPatch).toHaveBeenCalledWith('/payments/p4', { status: 'completed' });
    });

    it('falls back to DB status if M-Pesa API query fails', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p5',
          status: 'pending',
          amount: 300,
          payment_reference: 'ws_CO_005',
          updated_at: '2026-01-01T09:00:00Z',
        },
      });

      mockQuerySTKPush.mockRejectedValue(new Error('M-Pesa API unavailable'));

      const result = await gateway.checkStatus('p5');

      expect(result.status).toBe('pending');
      expect(mockPatch).not.toHaveBeenCalled();
    });

    it('throws when payment not found', async () => {
      mockGet.mockResolvedValue({ data: null });

      await expect(gateway.checkStatus('nonexistent')).rejects.toThrow('Payment not found');
    });
  });
});
