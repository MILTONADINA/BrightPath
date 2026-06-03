/**
 * Tests for Airtel Money type definitions and constants
 */

import { describe, it, expect } from 'vitest';
import {
  AIRTEL_ENDPOINTS,
  type AirtelMoneyConfig,
  type AirtelAuthResponse,
  type AirtelPaymentRequest,
  type AirtelPaymentResponse,
  type AirtelCallback,
} from '@/lib/payments/processors/airtel-money-types';

describe('AIRTEL_ENDPOINTS', () => {
  it('has sandbox and production environments', () => {
    expect(AIRTEL_ENDPOINTS).toHaveProperty('sandbox');
    expect(AIRTEL_ENDPOINTS).toHaveProperty('production');
  });

  it('sandbox endpoints contain required URLs', () => {
    const { sandbox } = AIRTEL_ENDPOINTS;
    expect(sandbox.auth).toContain('airtel.africa');
    expect(sandbox.payment).toContain('airtel.africa');
    expect(sandbox.collection).toContain('airtel.africa');
  });

  it('production endpoints contain required URLs', () => {
    const { production } = AIRTEL_ENDPOINTS;
    expect(production.auth).toContain('airtel.africa');
    expect(production.payment).toContain('airtel.africa');
    expect(production.collection).toContain('airtel.africa');
  });

  it('auth endpoint uses oauth2 token path', () => {
    expect(AIRTEL_ENDPOINTS.sandbox.auth).toContain('oauth2/token');
    expect(AIRTEL_ENDPOINTS.production.auth).toContain('oauth2/token');
  });

  it('collection endpoint uses merchant/v1/payments path', () => {
    expect(AIRTEL_ENDPOINTS.sandbox.collection).toContain('/merchant/v1/payments');
  });

  it('payment endpoint uses standard/v1/disbursements path', () => {
    expect(AIRTEL_ENDPOINTS.sandbox.payment).toContain('/standard/v1/disbursements');
  });
});

describe('AirtelMoneyConfig type shape', () => {
  it('accepts a valid config object', () => {
    const config: AirtelMoneyConfig = {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      environment: 'sandbox',
      callbackUrl: 'https://example.com/callback',
    };
    expect(config.clientId).toBe('test-client-id');
    expect(config.environment).toBe('sandbox');
  });

  it('accepts production environment', () => {
    const config: AirtelMoneyConfig = {
      clientId: 'prod-id',
      clientSecret: 'prod-secret',
      environment: 'production',
      callbackUrl: 'https://prod.example.com/callback',
    };
    expect(config.environment).toBe('production');
  });
});

describe('AirtelAuthResponse type shape', () => {
  it('accepts a valid auth response', () => {
    const authResponse: AirtelAuthResponse = {
      access_token: 'eyJhbGciOiJSUzI1NiJ9.test',
      expires_in: 3600,
      token_type: 'Bearer',
    };
    expect(authResponse.access_token).toBeTruthy();
    expect(authResponse.expires_in).toBeGreaterThan(0);
    expect(authResponse.token_type).toBe('Bearer');
  });
});

describe('AirtelPaymentRequest type shape', () => {
  it('accepts a valid payment request', () => {
    const request: AirtelPaymentRequest = {
      phoneNumber: '0700000001',
      amount: 1000,
      reference: 'INV-001',
      transactionId: 'txn-abc-123',
    };
    expect(request.amount).toBe(1000);
    expect(request.reference).toBe('INV-001');
  });
});

describe('AirtelPaymentResponse type shape', () => {
  it('accepts a valid payment response', () => {
    const response: AirtelPaymentResponse = {
      data: {
        transaction: {
          airtel_money_id: 'AM123456',
          id: 'txn-001',
          status: 'TS',
        },
      },
      status: {
        code: '200',
        message: 'SUCCESS',
        result_code: 'ESB000010',
        response_code: 'DP00800001001',
        success: true,
      },
    };
    expect(response.status.success).toBe(true);
    expect(response.data.transaction.status).toBe('TS');
  });

  it('represents a failed response', () => {
    const response: AirtelPaymentResponse = {
      data: {
        transaction: {
          airtel_money_id: '',
          id: 'txn-002',
          status: 'TF',
        },
      },
      status: {
        code: '400',
        message: 'FAILED',
        result_code: 'ESB000010',
        response_code: 'DP00800001001',
        success: false,
      },
    };
    expect(response.status.success).toBe(false);
  });
});

describe('AirtelCallback type shape', () => {
  it('accepts a valid callback payload', () => {
    const callback: AirtelCallback = {
      transaction: {
        id: 'txn-001',
        status_code: 'TS',
        airtel_money_id: 'AM123456',
        message: 'Transaction successful',
      },
    };
    expect(callback.transaction.status_code).toBe('TS');
    expect(callback.transaction.id).toBe('txn-001');
  });
});
