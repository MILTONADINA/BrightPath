/**
 * Tests for MTN MoMo type definitions and constants
 */

import { describe, it, expect } from 'vitest';
import {
  MTN_ENDPOINTS,
  type MtnMomoConfig,
  type MtnAuthResponse,
  type MtnPaymentRequest,
  type MtnPaymentResponse,
  type MtnPaymentStatus,
} from '@/lib/payments/processors/mtn-momo-types';

describe('MTN_ENDPOINTS', () => {
  it('has sandbox and production environments', () => {
    expect(MTN_ENDPOINTS).toHaveProperty('sandbox');
    expect(MTN_ENDPOINTS).toHaveProperty('production');
  });

  it('sandbox base URL points to sandbox developer portal', () => {
    expect(MTN_ENDPOINTS.sandbox.base).toContain('sandbox.momodeveloper.mtn.com');
  });

  it('production base URL points to proxy API', () => {
    expect(MTN_ENDPOINTS.production.base).toContain('proxy.momoapi.mtn.com');
  });

  it('both environments have collection endpoint', () => {
    expect(MTN_ENDPOINTS.sandbox.collection).toBe('/collection/v1_0');
    expect(MTN_ENDPOINTS.production.collection).toBe('/collection/v1_0');
  });

  it('sandbox and production use different base URLs', () => {
    expect(MTN_ENDPOINTS.sandbox.base).not.toBe(MTN_ENDPOINTS.production.base);
  });
});

describe('MtnMomoConfig type shape', () => {
  it('accepts a valid sandbox config', () => {
    const config: MtnMomoConfig = {
      subscriptionKey: 'sub-key-abc',
      apiUser: 'api-user-uuid',
      apiKey: 'api-key-secret',
      environment: 'sandbox',
      callbackUrl: 'https://example.com/mtn/callback',
      targetEnvironment: 'sandbox',
    };
    expect(config.environment).toBe('sandbox');
    expect(config.targetEnvironment).toBe('sandbox');
  });

  it('accepts a production config with country target', () => {
    const config: MtnMomoConfig = {
      subscriptionKey: 'prod-sub-key',
      apiUser: 'prod-user-uuid',
      apiKey: 'prod-api-key',
      environment: 'production',
      callbackUrl: 'https://prod.example.com/callback',
      targetEnvironment: 'mtnghana',
    };
    expect(config.environment).toBe('production');
    expect(config.targetEnvironment).toBe('mtnghana');
  });
});

describe('MtnAuthResponse type shape', () => {
  it('accepts a valid token response', () => {
    const auth: MtnAuthResponse = {
      access_token: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.test',
      token_type: 'access_token',
      expires_in: 3600,
    };
    expect(auth.access_token).toBeTruthy();
    expect(auth.token_type).toBe('access_token');
    expect(auth.expires_in).toBe(3600);
  });
});

describe('MtnPaymentRequest type shape', () => {
  it('accepts a valid payment request', () => {
    const request: MtnPaymentRequest = {
      amount: '500',
      currency: 'EUR',
      externalId: 'ext-inv-001',
      payer: {
        partyIdType: 'MSISDN',
        partyId: '256700000001',
      },
      payerMessage: 'School fees payment',
      payeeNote: 'Term 1 2024 fees',
    };
    expect(request.payer.partyIdType).toBe('MSISDN');
    expect(request.currency).toBe('EUR');
  });

  it('payer partyIdType is always MSISDN', () => {
    const request: MtnPaymentRequest = {
      amount: '100',
      currency: 'EUR',
      externalId: 'ext-002',
      payer: { partyIdType: 'MSISDN', partyId: '233244000001' },
      payerMessage: 'msg',
      payeeNote: 'note',
    };
    expect(request.payer.partyIdType).toBe('MSISDN');
  });
});

describe('MtnPaymentResponse type shape', () => {
  it('accepts a valid payment response (reference ID)', () => {
    const response: MtnPaymentResponse = {
      referenceId: 'f43be0e4-b3f5-4df6-8ad3-e8b0f2fc4c10',
    };
    expect(response.referenceId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
  });
});

describe('MtnPaymentStatus type shape', () => {
  it('accepts a SUCCESSFUL status with all fields', () => {
    const status: MtnPaymentStatus = {
      amount: '500',
      currency: 'EUR',
      financialTransactionId: 'FTX-123456',
      externalId: 'ext-inv-001',
      payer: {
        partyIdType: 'MSISDN',
        partyId: '256700000001',
      },
      status: 'SUCCESSFUL',
    };
    expect(status.status).toBe('SUCCESSFUL');
    expect(status.financialTransactionId).toBe('FTX-123456');
  });

  it('accepts a PENDING status', () => {
    const status: MtnPaymentStatus = {
      amount: '500',
      currency: 'EUR',
      financialTransactionId: '',
      externalId: 'ext-inv-002',
      payer: { partyIdType: 'MSISDN', partyId: '256700000002' },
      status: 'PENDING',
    };
    expect(status.status).toBe('PENDING');
  });

  it('accepts a FAILED status with reason', () => {
    const status: MtnPaymentStatus = {
      amount: '500',
      currency: 'EUR',
      financialTransactionId: '',
      externalId: 'ext-inv-003',
      payer: { partyIdType: 'MSISDN', partyId: '256700000003' },
      status: 'FAILED',
      reason: 'APPROVAL_REJECTED',
    };
    expect(status.status).toBe('FAILED');
    expect(status.reason).toBe('APPROVAL_REJECTED');
  });
});
