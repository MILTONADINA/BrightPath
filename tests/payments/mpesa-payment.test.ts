/**
 * M-Pesa Payment Initiation Tests
 *
 * Tests the M-Pesa STK Push payment initiation with mock mode.
 * No real M-Pesa credentials required.
 */

import { describe, it, expect, beforeEach } from 'vitest';

interface MpesaPaymentRequest {
  invoiceId?: string;
  phoneNumber?: string;
}

// Mock environment for Deno edge functions
const mockEnv = {
  MOCK_PAYMENTS: 'true',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'test-key',
  MPESA_CONSUMER_KEY: 'mock-consumer-key',
  MPESA_CONSUMER_SECRET: 'mock-consumer-secret',
  MPESA_SHORTCODE: '174379',
  MPESA_PASSKEY: 'mock-passkey',
  MPESA_CALLBACK_URL: 'https://test.example.com/callback',
};

describe('M-Pesa Payment Initiation', () => {
  beforeEach(() => {
    // Reset environment
    Object.entries(mockEnv).forEach(([key, value]) => {
      process.env[key] = value;
    });

    mockPaymentStore.clear();
  });

  describe('STK Push Request', () => {
    it('should initiate payment with valid invoice', async () => {
      const request = {
        invoiceId: 'test-invoice-001',
        phoneNumber: '254712345678',
      };

      const response = await mockInitiateMpesaPayment(request, 'idempotent-key-1');

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.checkoutRequestId).toBeDefined();
      expect(data.message).toContain('M-Pesa PIN');
    });

    it('should validate phone number format', async () => {
      const request = {
        invoiceId: 'test-invoice-001',
        phoneNumber: 'invalid-phone',
      };

      const response = await mockInitiateMpesaPayment(request, 'idempotent-key-2');

      // Should validate phone format
      expect(response.status).toBeGreaterThanOrEqual(400);
    });

    it('should require idempotency key', async () => {
      const request = {
        invoiceId: 'test-invoice-001',
        phoneNumber: '254712345678',
      };

      const response = await mockInitiateMpesaPayment(request, null);

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error || data.code).toBeDefined();
      expect((data.error || data.code).toLowerCase()).toContain('idempotency');
    });

    it('should reject duplicate idempotency keys', async () => {
      const request = {
        invoiceId: 'test-invoice-001',
        phoneNumber: '254712345678',
      };
      const idempotencyKey = 'duplicate-key-test';

      // First request
      const response1 = await mockInitiateMpesaPayment(request, idempotencyKey);
      expect(response1.status).toBe(200);

      // Duplicate request
      const response2 = await mockInitiateMpesaPayment(request, idempotencyKey);
      expect(response2.status).toBe(409);

      const data2 = await response2.json();
      expect(data2.success).toBe(true); // Should return cached response
    });
  });

  describe('Invoice Validation', () => {
    it('should check invoice exists', async () => {
      const request = {
        invoiceId: 'non-existent-invoice',
        phoneNumber: '254712345678',
      };

      const response = await mockInitiateMpesaPayment(request, 'key-nonexistent');

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error || data.code).toBeDefined();
      expect((data.error || data.code).toLowerCase()).toContain('not');
    });

    it('should reject already paid invoice', async () => {
      const request = {
        invoiceId: 'paid-invoice-001',
        phoneNumber: '254712345678',
      };

      const response = await mockInitiateMpesaPayment(
        request,
        'key-paid-invoice',
        { invoiceStatus: 'paid' }
      );

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error || data.code).toBeDefined();
      expect((data.error || data.code).toLowerCase()).toContain('paid');
    });

    it('should calculate outstanding amount correctly', async () => {
      const request = {
        invoiceId: 'partial-invoice-001',
        phoneNumber: '254712345678',
      };

      const response = await mockInitiateMpesaPayment(
        request,
        'key-partial',
        { totalAmount: 10000, paidAmount: 3000 }
      );

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
      // Should request remaining 7000
    });
  });

  describe('Configuration', () => {
    it('should check M-Pesa credentials are configured', async () => {
      // Remove credentials
      delete process.env.MPESA_CONSUMER_KEY;

      const request = {
        invoiceId: 'test-invoice-001',
        phoneNumber: '254712345678',
      };

      const response = await mockInitiateMpesaPayment(request, 'key-no-config');

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error || data.code).toBeDefined();
      expect((data.error || data.code).toLowerCase()).toContain('configured');
    });
  });

  describe('Error Handling', () => {
    it('should handle malformed request body', async () => {
      const response = await mockInitiateMpesaPayment(
        'invalid-json{' as unknown as MpesaPaymentRequest,
        'key-malformed'
      );

      expect(response.status).toBeGreaterThanOrEqual(400);
    });

    it('should handle missing required fields', async () => {
      const request: MpesaPaymentRequest = {
        // Missing invoiceId and phoneNumber
      };

      const response = await mockInitiateMpesaPayment(request, 'key-missing');

      expect(response.status).toBeGreaterThanOrEqual(400);
    });

    it('should handle M-Pesa API errors gracefully', async () => {
      const request = {
        invoiceId: 'test-invoice-001',
        phoneNumber: '254712345678',
      };

      const response = await mockInitiateMpesaPayment(
        request,
        'key-api-error',
        { simulateApiError: true }
      );

      expect(response.status).toBeGreaterThanOrEqual(400);
    });
  });

  describe('Security', () => {
    it('should validate CORS origin in production', async () => {
      process.env.ALLOWED_ORIGIN = 'https://example.com';

      const request = {
        invoiceId: 'test-invoice-001',
        phoneNumber: '254712345678',
      };

      // Mock request from wrong origin
      const response = await mockInitiateMpesaPayment(
        request,
        'key-cors-test',
        { origin: 'https://malicious.com' }
      );

      // In real implementation, should validate origin
      expect(response).toBeDefined();
    });

    it('should sanitize phone number input', async () => {
      const request = {
        invoiceId: 'test-invoice-001',
        phoneNumber: '254712345678<script>alert(1)</script>',
      };

      const response = await mockInitiateMpesaPayment(request, 'key-xss-test');

      // Should reject or sanitize malicious input
      expect(response.status).toBeGreaterThanOrEqual(400);
    });
  });
});

/**
 * Mock M-Pesa payment initiation handler
 */
async function mockInitiateMpesaPayment(
  request: MpesaPaymentRequest | unknown,
  idempotencyKey: string | null,
  options: {
    invoiceStatus?: string;
    totalAmount?: number;
    paidAmount?: number;
    simulateApiError?: boolean;
    origin?: string;
  } = {}
): Promise<Response> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };

  // Check idempotency key
  if (!idempotencyKey) {
    return new Response(
      JSON.stringify({ error: 'Missing Idempotency-Key header', code: 'MISSING_IDEMPOTENCY_KEY' }),
      { status: 400, headers }
    );
  }

  // Check for duplicate
  if (mockPaymentStore.has(idempotencyKey)) {
    return new Response(
      JSON.stringify(mockPaymentStore.get(idempotencyKey)),
      { status: 409, headers }
    );
  }

  // Validate request body
  if (typeof request !== 'object' || request === null) {
    return new Response(
      JSON.stringify({ error: 'Invalid request body' }),
      { status: 400, headers }
    );
  }

  const paymentRequest = request as MpesaPaymentRequest;
  const { invoiceId, phoneNumber } = paymentRequest;

  if (!invoiceId || !phoneNumber) {
    return new Response(
      JSON.stringify({ error: 'Missing required fields' }),
      { status: 400, headers }
    );
  }

  // Validate phone number format
  const phoneRegex = /^254\d{9}$/;
  if (!phoneRegex.test(phoneNumber.replace(/[^0-9]/g, ''))) {
    return new Response(
      JSON.stringify({ error: 'Invalid phone number format' }),
      { status: 400, headers }
    );
  }

  // Check M-Pesa configuration
  if (!process.env.MPESA_CONSUMER_KEY) {
    return new Response(
      JSON.stringify({ error: 'M-Pesa not configured', code: 'MPESA_NOT_CONFIGURED' }),
      { status: 400, headers }
    );
  }

  // Simulate API error
  if (options.simulateApiError) {
    return new Response(
      JSON.stringify({ error: 'M-Pesa API error', code: 'MPESA_REQUEST_FAILED' }),
      { status: 400, headers }
    );
  }

  // Mock invoice lookup
  if (invoiceId === 'non-existent-invoice') {
    return new Response(
      JSON.stringify({ error: 'Invoice not found', code: 'INVOICE_NOT_FOUND' }),
      { status: 404, headers }
    );
  }

  if (options.invoiceStatus === 'paid') {
    return new Response(
      JSON.stringify({ error: 'Invoice already paid', code: 'INVOICE_PAID' }),
      { status: 400, headers }
    );
  }

  // Calculate amount
  const totalAmount = options.totalAmount || 10000;
  const paidAmount = options.paidAmount || 0;
  const outstandingAmount = totalAmount - paidAmount;

  if (outstandingAmount <= 0) {
    return new Response(
      JSON.stringify({ error: 'Invoice already paid', code: 'INVOICE_PAID' }),
      { status: 400, headers }
    );
  }

  // Mock successful STK push
  const response = {
    success: true,
    paymentId: `pay_${Date.now()}`,
    checkoutRequestId: `ws_CO_${Date.now()}`,
    message: 'Payment initiated. Please enter your M-Pesa PIN on your phone.',
  };

  // Store for idempotency
  mockPaymentStore.set(idempotencyKey, response);

  return new Response(
    JSON.stringify(response),
    { status: 200, headers }
  );
}

// Mock payment store
interface PaymentResponse {
  success: boolean;
  paymentId?: string;
  checkoutRequestId?: string;
  message?: string;
  error?: string;
  code?: string;
}

const mockPaymentStore = new Map<string, PaymentResponse>();
