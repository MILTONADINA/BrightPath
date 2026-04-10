/**
 * Tests for M-Pesa type definitions
 */

import { describe, it, expect } from 'vitest';
import {
  type MpesaConfig,
  type MpesaSTKPushRequest,
  type MpesaSTKPushResponse,
  type MpesaCallbackMetadata,
  type MpesaCallback,
  type MpesaQueryRequest,
  type MpesaQueryResponse,
  type MpesaAuthResponse,
  type PaymentStatus,
} from '@/lib/payments/processors/mpesa-types';

describe('MpesaConfig type shape', () => {
  it('accepts a valid sandbox config', () => {
    const config: MpesaConfig = {
      consumerKey: 'test-key',
      consumerSecret: 'test-secret',
      passkey: 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919',
      shortcode: '174379',
      environment: 'sandbox',
      callbackUrl: 'https://example.com/mpesa/callback',
    };
    expect(config.environment).toBe('sandbox');
    expect(config.shortcode).toBe('174379');
  });

  it('accepts a production config', () => {
    const config: MpesaConfig = {
      consumerKey: 'prod-key',
      consumerSecret: 'prod-secret',
      passkey: 'prodpasskey',
      shortcode: '600000',
      environment: 'production',
      callbackUrl: 'https://school.example.com/mpesa/callback',
    };
    expect(config.environment).toBe('production');
  });
});

describe('MpesaSTKPushRequest type shape', () => {
  it('accepts a valid STK push request', () => {
    const request: MpesaSTKPushRequest = {
      phoneNumber: '254700000001',
      amount: 1000,
      accountReference: 'INV-2024-001',
      transactionDesc: 'School Fees Payment',
    };
    expect(request.amount).toBe(1000);
    expect(request.phoneNumber).toMatch(/^254/);
  });
});

describe('MpesaSTKPushResponse type shape', () => {
  it('accepts a valid success response', () => {
    const response: MpesaSTKPushResponse = {
      MerchantRequestID: '29115-34620561-1',
      CheckoutRequestID: 'ws_CO_191220191020363925',
      ResponseCode: '0',
      ResponseDescription: 'Success. Request accepted for processing',
      CustomerMessage: 'Success. Request accepted for processing',
    };
    expect(response.ResponseCode).toBe('0');
    expect(response.CheckoutRequestID).toBeTruthy();
  });

  it('represents an error response', () => {
    const response: MpesaSTKPushResponse = {
      MerchantRequestID: '29115-34620561-2',
      CheckoutRequestID: 'ws_CO_fail',
      ResponseCode: '1',
      ResponseDescription: 'The initiator information is invalid.',
      CustomerMessage: 'The initiator information is invalid.',
    };
    expect(response.ResponseCode).not.toBe('0');
  });
});

describe('MpesaCallbackMetadata type shape', () => {
  it('accepts metadata with mixed value types', () => {
    const metadata: MpesaCallbackMetadata = {
      Item: [
        { Name: 'Amount', Value: 1000 },
        { Name: 'MpesaReceiptNumber', Value: 'LK451H35OP' },
        { Name: 'Balance', Value: '' },
        { Name: 'TransactionDate', Value: 20191219102115 },
        { Name: 'PhoneNumber', Value: 254700000001 },
      ],
    };
    expect(metadata.Item).toHaveLength(5);
    expect(metadata.Item[0].Name).toBe('Amount');
    expect(metadata.Item[0].Value).toBe(1000);
    expect(metadata.Item[1].Value).toBe('LK451H35OP');
  });
});

describe('MpesaCallback type shape', () => {
  it('accepts a successful callback', () => {
    const callback: MpesaCallback = {
      Body: {
        stkCallback: {
          MerchantRequestID: '29115-34620561-1',
          CheckoutRequestID: 'ws_CO_191220191020363925',
          ResultCode: 0,
          ResultDesc: 'The service request is processed successfully.',
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: 1000 },
              { Name: 'MpesaReceiptNumber', Value: 'LK451H35OP' },
            ],
          },
        },
      },
    };
    expect(callback.Body.stkCallback.ResultCode).toBe(0);
    expect(callback.Body.stkCallback.CallbackMetadata?.Item).toHaveLength(2);
  });

  it('accepts a failed callback (no metadata)', () => {
    const callback: MpesaCallback = {
      Body: {
        stkCallback: {
          MerchantRequestID: '29115-34620561-3',
          CheckoutRequestID: 'ws_CO_fail',
          ResultCode: 1032,
          ResultDesc: 'Request cancelled by user.',
        },
      },
    };
    expect(callback.Body.stkCallback.ResultCode).toBe(1032);
    expect(callback.Body.stkCallback.CallbackMetadata).toBeUndefined();
  });
});

describe('MpesaQueryRequest type shape', () => {
  it('accepts a valid query request', () => {
    const request: MpesaQueryRequest = {
      BusinessShortCode: '174379',
      Password: 'base64encodedpassword',
      Timestamp: '20191219102115',
      CheckoutRequestID: 'ws_CO_191220191020363925',
    };
    expect(request.BusinessShortCode).toBe('174379');
    expect(request.Timestamp).toMatch(/^\d{14}$/);
  });
});

describe('MpesaQueryResponse type shape', () => {
  it('accepts a processed response', () => {
    const response: MpesaQueryResponse = {
      ResponseCode: '0',
      ResponseDescription: 'The service request has been accepted successsfully',
      MerchantRequestID: '22205-34066-1',
      CheckoutRequestID: 'ws_CO_013012019635721',
      ResultCode: '0',
      ResultDesc: 'The service request is processed successfully.',
    };
    expect(response.ResultCode).toBe('0');
  });
});

describe('MpesaAuthResponse type shape', () => {
  it('accepts a valid auth token response', () => {
    const auth: MpesaAuthResponse = {
      access_token: 'ZXYZ...',
      expires_in: '3599',
    };
    expect(auth.access_token).toBeTruthy();
    expect(auth.expires_in).toBe('3599');
  });
});

describe('PaymentStatus type shape', () => {
  it('accepts a pending status', () => {
    const status: PaymentStatus = {
      status: 'pending',
      transactionId: 'txn-001',
      amount: 500,
      phoneNumber: '254700000001',
    };
    expect(status.status).toBe('pending');
  });

  it('accepts a completed status with all optional fields', () => {
    const status: PaymentStatus = {
      status: 'completed',
      transactionId: 'txn-002',
      amount: 1000,
      phoneNumber: '254700000001',
      resultCode: 0,
      resultDesc: 'Success',
      mpesaReceiptNumber: 'LK451H35OP',
    };
    expect(status.status).toBe('completed');
    expect(status.mpesaReceiptNumber).toBe('LK451H35OP');
  });

  it('accepts a failed status', () => {
    const status: PaymentStatus = {
      status: 'failed',
      resultCode: 1032,
      resultDesc: 'Request cancelled by user',
    };
    expect(status.status).toBe('failed');
  });

  it('accepts a cancelled status', () => {
    const status: PaymentStatus = { status: 'cancelled' };
    expect(status.status).toBe('cancelled');
  });
});
