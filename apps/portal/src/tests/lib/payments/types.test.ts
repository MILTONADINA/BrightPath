/**
 * Tests for payment provider types
 */

import { describe, it, expect, vi } from 'vitest';
import {
  type PaymentInitiateRequest,
  type PaymentInitiateResponse,
  type PaymentStatusResponse,
  type WebhookPayload,
  type PaymentProvider,
} from '@/lib/payments/types';

describe('PaymentInitiateRequest type shape', () => {
  it('accepts a minimal valid request (mobile money)', () => {
    const request: PaymentInitiateRequest = {
      amount: 1000,
      currency: 'KES',
      reference: 'INV-2024-001',
      phoneNumber: '254700000001',
    };
    expect(request.amount).toBe(1000);
    expect(request.currency).toBe('KES');
  });

  it('accepts a card/email-based request', () => {
    const request: PaymentInitiateRequest = {
      amount: 50,
      currency: 'USD',
      reference: 'INV-2024-002',
      email: 'parent@school.edu',
      description: 'Tuition payment',
    };
    expect(request.email).toBe('parent@school.edu');
    expect(request.description).toBe('Tuition payment');
  });

  it('accepts metadata', () => {
    const request: PaymentInitiateRequest = {
      amount: 2500,
      currency: 'NGN',
      reference: 'INV-2024-003',
      metadata: { studentId: 'stu-001', termId: 'term-002', schoolId: 'sch-003' },
    };
    expect(request.metadata?.['studentId']).toBe('stu-001');
  });

  it('accepts all optional fields together', () => {
    const request: PaymentInitiateRequest = {
      amount: 5000,
      currency: 'GHS',
      reference: 'INV-2024-004',
      description: 'Annual fees',
      phoneNumber: '233244000001',
      email: 'guardian@example.com',
      metadata: { source: 'portal' },
    };
    expect(request.phoneNumber).toBeTruthy();
    expect(request.email).toBeTruthy();
  });
});

describe('PaymentInitiateResponse type shape', () => {
  it('represents a successful initiation', () => {
    const response: PaymentInitiateResponse = {
      success: true,
      transactionId: 'txn-abc-123',
      checkoutUrl: 'https://pay.example.com/checkout/abc',
      provider: 'mpesa',
    };
    expect(response.success).toBe(true);
    expect(response.provider).toBe('mpesa');
  });

  it('represents a failed initiation', () => {
    const response: PaymentInitiateResponse = {
      success: false,
      provider: 'stripe',
      error: 'Card declined',
    };
    expect(response.success).toBe(false);
    expect(response.error).toBe('Card declined');
  });

  it('may omit optional fields on success (mobile money pending)', () => {
    const response: PaymentInitiateResponse = {
      success: true,
      provider: 'airtel_money',
    };
    expect(response.transactionId).toBeUndefined();
    expect(response.checkoutUrl).toBeUndefined();
  });
});

describe('PaymentStatusResponse type shape', () => {
  it('represents a pending status', () => {
    const status: PaymentStatusResponse = {
      status: 'pending',
      transactionId: 'txn-001',
    };
    expect(status.status).toBe('pending');
    expect(status.amount).toBeUndefined();
  });

  it('represents a successful payment', () => {
    const status: PaymentStatusResponse = {
      status: 'success',
      transactionId: 'txn-002',
      amount: 1000,
      paidAt: '2024-03-15T10:30:00Z',
    };
    expect(status.status).toBe('success');
    expect(status.amount).toBe(1000);
  });

  it('represents a failed payment', () => {
    const status: PaymentStatusResponse = {
      status: 'failed',
      transactionId: 'txn-003',
      error: 'Insufficient funds',
    };
    expect(status.status).toBe('failed');
    expect(status.error).toBe('Insufficient funds');
  });

  it('represents a cancelled payment', () => {
    const status: PaymentStatusResponse = {
      status: 'cancelled',
      transactionId: 'txn-004',
    };
    expect(status.status).toBe('cancelled');
  });
});

describe('WebhookPayload type shape', () => {
  it('accepts a valid webhook payload', () => {
    const payload: WebhookPayload = {
      provider: 'mpesa',
      transactionId: 'txn-001',
      status: 'completed',
      amount: 1000,
      currency: 'KES',
      reference: 'INV-2024-001',
      timestamp: '2024-03-15T10:30:00Z',
      raw: {
        MerchantRequestID: '29115-34620561-1',
        ResultCode: 0,
      },
    };
    expect(payload.provider).toBe('mpesa');
    expect(payload.raw).toBeDefined();
    expect(payload.raw['ResultCode']).toBe(0);
  });

  it('accepts payloads from different providers', () => {
    const payload: WebhookPayload = {
      provider: 'mtn_momo',
      transactionId: 'ref-uuid-xyz',
      status: 'SUCCESSFUL',
      amount: 5000,
      currency: 'GHS',
      reference: 'INV-2024-002',
      timestamp: '2024-03-16T08:00:00Z',
      raw: { referenceId: 'ref-uuid-xyz', financialTransactionId: 'FTX-789' },
    };
    expect(payload.provider).toBe('mtn_momo');
    expect(payload.currency).toBe('GHS');
  });
});

describe('PaymentProvider interface contract', () => {
  it('can be implemented as a mock object', () => {
    const mockProvider: PaymentProvider = {
      name: 'mock-provider',
      initiate: vi.fn().mockResolvedValue({
        success: true,
        provider: 'mock-provider',
        transactionId: 'txn-mock-001',
      }),
      getStatus: vi.fn().mockResolvedValue({
        status: 'success',
        transactionId: 'txn-mock-001',
        amount: 100,
      }),
      verifyWebhook: vi.fn().mockResolvedValue(null),
    };

    expect(mockProvider.name).toBe('mock-provider');
    expect(typeof mockProvider.initiate).toBe('function');
    expect(typeof mockProvider.getStatus).toBe('function');
    expect(typeof mockProvider.verifyWebhook).toBe('function');
  });

  it('initiate resolves with a PaymentInitiateResponse', async () => {
    const mockProvider: PaymentProvider = {
      name: 'test',
      initiate: vi.fn().mockResolvedValue({ success: true, provider: 'test' }),
      getStatus: vi.fn(),
      verifyWebhook: vi.fn(),
    };

    const result = await mockProvider.initiate({ amount: 100, currency: 'KES', reference: 'ref' });
    expect(result.success).toBe(true);
  });
});
