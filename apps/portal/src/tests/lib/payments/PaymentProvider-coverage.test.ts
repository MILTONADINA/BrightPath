/**
 * Additional PaymentProvider coverage tests
 *
 * Extends PaymentProvider.test.ts with tests for previously uncovered branches:
 * - AirtelMoneyProvider (all methods)
 * - All webhook verification branches across providers
 * - All getStatus branches (null, error, status mapping)
 * - PaymentManager.getStatus and verifyWebhook
 * - BankProvider initiate edge cases
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  MPesaProvider,
  MTNMoMoProvider,
  AirtelMoneyProvider,
  CardProvider,
  BankProvider,
  PaymentManager,
} from '@/lib/payments/PaymentProvider';

const mockPost = vi.fn();
const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

describe('Payment Providers - Additional Coverage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: {}, status: 200 });
    mockGet.mockResolvedValue({ data: null, status: 200 });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ========== MPesaProvider - additional branches ==========

  describe('MPesaProvider - additional branches', () => {
    const provider = new MPesaProvider({
      consumerKey: 'test_key',
      consumerSecret: 'test_secret',
      shortcode: '123456',
      passkey: 'test_passkey',
      isSandbox: true,
    });

    describe('initiate - network error', () => {
      it('should handle thrown exceptions', async () => {
        mockPost.mockRejectedValue(new Error('Network error'));

        const result = await provider.initiate({
          amount: '1000.00',
          currency: 'KES',
          reference: 'INV-001',
          description: 'Test',
        });

        expect(result.success).toBe(false);
        expect(result.error).toBe('Network error');
      });
    });

    describe('getStatus - all branches', () => {
      it('should return pending status', async () => {
        mockGet.mockResolvedValue({ data: { status: 'pending' } });
        const result = await provider.getStatus('txn-1');
        expect(result.status).toBe('pending');
      });

      it('should return failed status', async () => {
        mockGet.mockResolvedValue({ data: { status: 'failed' } });
        const result = await provider.getStatus('txn-1');
        expect(result.status).toBe('failed');
      });

      it('should return cancelled status', async () => {
        mockGet.mockResolvedValue({ data: { status: 'cancelled' } });
        const result = await provider.getStatus('txn-1');
        expect(result.status).toBe('cancelled');
      });

      it('should return pending for unknown status', async () => {
        mockGet.mockResolvedValue({ data: { status: 'processing' } });
        const result = await provider.getStatus('txn-1');
        expect(result.status).toBe('pending');
      });

      it('should handle null payment (VerificationError)', async () => {
        mockGet.mockResolvedValue({ data: null });
        const result = await provider.getStatus('txn-1');
        expect(result.status).toBe('failed');
      });

      it('should handle network error with Error instance', async () => {
        mockGet.mockRejectedValue(new Error('Timeout'));
        const result = await provider.getStatus('txn-1');
        expect(result.status).toBe('failed');
        expect(result.error).toBe('Timeout');
      });

      it('should handle non-Error exception', async () => {
        mockGet.mockRejectedValue('string error');
        const result = await provider.getStatus('txn-1');
        expect(result.status).toBe('failed');
        expect(result.error).toBe('Unknown error');
      });
    });

    describe('verifyWebhook - all branches', () => {
      it('should verify successful webhook with callback metadata', async () => {
        const payload = {
          Body: {
            stkCallback: {
              CheckoutRequestID: 'crid-123',
              ResultCode: 0,
              CallbackMetadata: {
                Item: [
                  { Name: 'Amount', Value: 1000 },
                  { Name: 'MpesaReceiptNumber', Value: 'REC123' },
                  { Name: 'PhoneNumber', Value: '254712345678' },
                  { Name: 'TransactionDate', Value: '20260101120000' },
                ],
              },
            },
          },
        };

        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result).not.toBeNull();
        expect(result!.status).toBe('success');
        expect(result!.amount).toBe('1000.00');
        expect(result!.currency).toBe('KES');
      });

      it('should return null for failed ResultCode', async () => {
        const payload = {
          Body: {
            stkCallback: { CheckoutRequestID: 'crid-123', ResultCode: 1 },
          },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result).toBeNull();
      });

      it('should return null for invalid payload (no stkCallback)', async () => {
        const result = await provider.verifyWebhook({ Body: {} }, 'sig');
        expect(result).toBeNull();
      });

      it('should handle missing CallbackMetadata', async () => {
        const payload = {
          Body: {
            stkCallback: { CheckoutRequestID: 'crid-123', ResultCode: 0 },
          },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result).not.toBeNull();
        expect(result!.amount).toBe('0.00');
      });
    });
  });

  // ========== AirtelMoneyProvider - full coverage ==========

  describe('AirtelMoneyProvider', () => {
    const provider = new AirtelMoneyProvider({
      clientId: 'cid',
      clientSecret: 'csecret',
    });

    describe('initiate', () => {
      it('should initiate payment successfully', async () => {
        mockPost.mockResolvedValue({ data: { transactionId: 'air-123' } });

        const result = await provider.initiate({
          amount: '3000.00',
          currency: 'UGX',
          phoneNumber: '256750000000',
          reference: 'INV-003',
          description: 'Test',
        });

        expect(result.success).toBe(true);
        expect(result.transactionId).toBe('air-123');
        expect(result.provider).toBe('airtel_money');
      });

      it('should fail when phone number is missing', async () => {
        const result = await provider.initiate({
          amount: '3000.00',
          currency: 'UGX',
          reference: 'INV-003',
          description: 'Test',
        });

        expect(result.success).toBe(false);
      });

      it('should handle API error response', async () => {
        mockPost.mockResolvedValue({ data: { error: 'Invalid number' } });

        const result = await provider.initiate({
          amount: '3000.00',
          currency: 'UGX',
          phoneNumber: '256750000000',
          reference: 'INV-003',
          description: 'Test',
        });

        expect(result.success).toBe(false);
      });

      it('should handle network error', async () => {
        mockPost.mockRejectedValue(new Error('Network error'));

        const result = await provider.initiate({
          amount: '3000.00',
          currency: 'UGX',
          phoneNumber: '256750000000',
          reference: 'INV-003',
          description: 'Test',
        });

        expect(result.success).toBe(false);
      });
    });

    describe('getStatus', () => {
      it('should return success for completed', async () => {
        mockGet.mockResolvedValue({ data: { status: 'completed' } });
        const result = await provider.getStatus('txn-3');
        expect(result.status).toBe('success');
      });

      it('should handle null payment', async () => {
        mockGet.mockResolvedValue({ data: null });
        const result = await provider.getStatus('txn-3');
        expect(result.status).toBe('failed');
      });

      it('should handle Error exception', async () => {
        mockGet.mockRejectedValue(new Error('Error'));
        const result = await provider.getStatus('txn-3');
        expect(result.status).toBe('failed');
        expect(result.error).toBe('Error');
      });

      it('should handle non-Error exception', async () => {
        mockGet.mockRejectedValue('plain error');
        const result = await provider.getStatus('txn-3');
        expect(result.error).toBe('Unknown error');
      });
    });

    describe('verifyWebhook', () => {
      it('should verify SUCCESS webhook', async () => {
        const payload = {
          transaction: {
            id: 'air-123',
            status: 'SUCCESS',
            amount: '3000',
            currency: 'UGX',
            airtel_money_id: 'am-123',
          },
        };

        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result).not.toBeNull();
        expect(result!.status).toBe('success');
        expect(result!.amount).toBe('3000.00');
      });

      it('should map COMPLETED to success', async () => {
        const payload = {
          transaction: { id: 'air-123', status: 'COMPLETED' },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('success');
      });

      it('should map FAILED status', async () => {
        const payload = {
          transaction: { id: 'air-123', status: 'FAILED' },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('failed');
      });

      it('should map REJECTED to failed', async () => {
        const payload = {
          transaction: { id: 'air-123', status: 'REJECTED' },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('failed');
      });

      it('should map unknown status to pending', async () => {
        const payload = {
          transaction: { id: 'air-123', status: 'PROCESSING' },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('pending');
      });

      it('should return null for empty payload', async () => {
        const result = await provider.verifyWebhook({}, 'sig');
        expect(result).toBeNull();
      });

      it('should return null for missing transaction id', async () => {
        const result = await provider.verifyWebhook({ transaction: { status: 'SUCCESS' } }, 'sig');
        expect(result).toBeNull();
      });
    });
  });

  // ========== MTNMoMoProvider - additional branches ==========

  describe('MTNMoMoProvider - additional branches', () => {
    const provider = new MTNMoMoProvider({
      apiKey: 'key',
      apiUser: 'user',
      subscriptionKey: 'sub',
    });

    describe('initiate - API error', () => {
      it('should handle API error response', async () => {
        mockPost.mockResolvedValue({ data: { error: 'Service unavailable' } });

        const result = await provider.initiate({
          amount: '5000.00',
          currency: 'UGX',
          phoneNumber: '256700000000',
          reference: 'INV-002',
        });

        expect(result.success).toBe(false);
      });

      it('should handle network error', async () => {
        mockPost.mockRejectedValue(new Error('Connection refused'));

        const result = await provider.initiate({
          amount: '5000.00',
          currency: 'UGX',
          phoneNumber: '256700000000',
          reference: 'INV-002',
        });

        expect(result.success).toBe(false);
      });
    });

    describe('processPayment', () => {
      it('should succeed for all supported currencies', async () => {
        for (const currency of ['UGX', 'GHS', 'XOF', 'XAF', 'RWF', 'ZMW']) {
          const result = await provider.processPayment({ currency });
          expect(result.success).toBe(true);
        }
      });

      it('should fail for EUR', async () => {
        const result = await provider.processPayment({ currency: 'EUR' });
        expect(result.success).toBe(false);
      });
    });

    describe('getStatus', () => {
      it('should handle null payment', async () => {
        mockGet.mockResolvedValue({ data: null });
        const result = await provider.getStatus('txn-2');
        expect(result.status).toBe('failed');
      });

      it('should handle errors', async () => {
        mockGet.mockRejectedValue(new Error('Timeout'));
        const result = await provider.getStatus('txn-2');
        expect(result.status).toBe('failed');
      });
    });

    describe('verifyWebhook - all status branches', () => {
      it('should map SUCCESS status', async () => {
        const payload = { referenceId: 'ref-123', status: 'SUCCESS', amount: '5000' };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('success');
      });

      it('should map REJECTED status to failed', async () => {
        const payload = { referenceId: 'ref-123', status: 'REJECTED' };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('failed');
      });

      it('should map unknown status to pending', async () => {
        const payload = { referenceId: 'ref-123', status: 'PROCESSING' };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('pending');
      });

      it('should return null for missing referenceId', async () => {
        const result = await provider.verifyWebhook({ status: 'SUCCESSFUL' }, 'sig');
        expect(result).toBeNull();
      });
    });
  });

  // ========== CardProvider - additional branches ==========

  describe('CardProvider - additional branches', () => {
    const provider = new CardProvider();

    describe('initiate', () => {
      it('should handle API error', async () => {
        mockPost.mockResolvedValue({ data: { error: 'Card declined' } });

        const result = await provider.initiate({
          amount: '5000.00',
          currency: 'USD',
          reference: 'INV-004',
          description: 'Test',
        });

        expect(result.success).toBe(false);
      });

      it('should handle network error', async () => {
        mockPost.mockRejectedValue(new Error('Network error'));

        const result = await provider.initiate({
          amount: '5000.00',
          currency: 'USD',
          reference: 'INV-004',
          description: 'Test',
        });

        expect(result.success).toBe(false);
      });
    });

    describe('getStatus', () => {
      it('should handle null payment', async () => {
        mockGet.mockResolvedValue({ data: null });
        const result = await provider.getStatus('txn-4');
        expect(result.status).toBe('failed');
      });

      it('should handle error', async () => {
        mockGet.mockRejectedValue(new Error('Error'));
        const result = await provider.getStatus('txn-4');
        expect(result.status).toBe('failed');
      });
    });

    describe('verifyWebhook - all status branches', () => {
      it('should map canceled status', async () => {
        const payload = {
          type: 'payment_intent.canceled',
          data: { object: { id: 'pi-123', status: 'canceled', amount: 0, currency: 'usd' } },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('cancelled');
      });

      it('should map failed status', async () => {
        const payload = {
          type: 'payment_intent.failed',
          data: { object: { id: 'pi-123', status: 'failed', amount: 0, currency: 'usd' } },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('failed');
      });

      it('should map unknown status to pending', async () => {
        const payload = {
          type: 'payment_intent.processing',
          data: { object: { id: 'pi-123', status: 'processing', amount: 0, currency: 'usd' } },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('pending');
      });

      it('should return null for missing data.object', async () => {
        const result = await provider.verifyWebhook({ type: 'test' }, 'sig');
        expect(result).toBeNull();
      });

      it('should handle missing metadata - fallback to id', async () => {
        const payload = {
          type: 'payment_intent.succeeded',
          data: { object: { id: 'pi-123', status: 'succeeded', amount: 100, currency: 'usd' } },
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.reference).toBe('pi-123');
      });

      it('should return null for completely invalid payload', async () => {
        const result = await provider.verifyWebhook({}, 'sig');
        expect(result).toBeNull();
      });
    });
  });

  // ========== BankProvider - additional branches ==========

  describe('BankProvider - additional branches', () => {
    const provider = new BankProvider();

    describe('initiate', () => {
      it('should fail when metadata is undefined', async () => {
        const result = await provider.initiate({
          amount: '10000.00',
          currency: 'KES',
          reference: 'INV-005',
          description: 'Test',
        });
        expect(result.success).toBe(false);
      });

      it('should fail when tenant_id is missing from metadata', async () => {
        const result = await provider.initiate({
          amount: '10000.00',
          currency: 'KES',
          reference: 'INV-005',
          description: 'Test',
          metadata: {},
        });
        expect(result.success).toBe(false);
      });

      it('should handle API error', async () => {
        mockPost.mockRejectedValue(new Error('Server error'));

        const result = await provider.initiate({
          amount: '10000.00',
          currency: 'KES',
          reference: 'INV-005',
          description: 'Test',
          metadata: { tenant_id: 'tenant1' },
        });
        expect(result.success).toBe(false);
      });
    });

    describe('getStatus', () => {
      it('should return success for verified status', async () => {
        mockGet.mockResolvedValue({ data: { status: 'verified' } });
        const result = await provider.getStatus('txn-5');
        expect(result.status).toBe('success');
      });

      it('should return failed for rejected status', async () => {
        mockGet.mockResolvedValue({ data: { status: 'rejected' } });
        const result = await provider.getStatus('txn-5');
        expect(result.status).toBe('failed');
      });

      it('should return pending for unknown status', async () => {
        mockGet.mockResolvedValue({ data: { status: 'processing' } });
        const result = await provider.getStatus('txn-5');
        expect(result.status).toBe('pending');
      });

      it('should handle null payment (returns pending due to bank catch block)', async () => {
        mockGet.mockResolvedValue({ data: null });
        const result = await provider.getStatus('txn-5');
        expect(result.status).toBe('pending');
      });

      it('should return pending on error (unlike other providers)', async () => {
        mockGet.mockRejectedValue(new Error('Error'));
        const result = await provider.getStatus('txn-5');
        expect(result.status).toBe('pending');
      });
    });

    describe('verifyWebhook - all branches', () => {
      it('should verify SUCCESS webhook', async () => {
        const payload = {
          transactionId: 'bt-123',
          reference: 'INV-005',
          status: 'COMPLETED',
          amount: '10000.00',
          currency: 'KES',
          timestamp: '2026-01-01T12:00:00Z',
        };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result).not.toBeNull();
        expect(result!.status).toBe('success');
      });

      it('should map VERIFIED to success', async () => {
        const payload = { transactionId: 'bt-123', status: 'VERIFIED' };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('success');
      });

      it('should map FAILED status', async () => {
        const payload = { transactionId: 'bt-123', status: 'FAILED' };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('failed');
      });

      it('should map REJECTED to failed', async () => {
        const payload = { transactionId: 'bt-123', status: 'REJECTED' };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('failed');
      });

      it('should map unknown status to pending', async () => {
        const payload = { transactionId: 'bt-123', status: 'PROCESSING' };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.status).toBe('pending');
      });

      it('should use defaults for missing fields', async () => {
        const payload = { transactionId: 'bt-123', status: 'COMPLETED' };
        const result = await provider.verifyWebhook(payload, 'sig');
        expect(result!.amount).toBe('0.00');
        expect(result!.currency).toBe('USD');
        expect(result!.reference).toBe('bt-123');
      });

      it('should return null for missing transactionId', async () => {
        const result = await provider.verifyWebhook({ status: 'COMPLETED' }, 'sig');
        expect(result).toBeNull();
      });

      it('should return null for empty payload', async () => {
        const result = await provider.verifyWebhook({}, 'sig');
        expect(result).toBeNull();
      });
    });
  });

  // ========== PaymentManager - additional branches ==========

  describe('PaymentManager - additional branches', () => {
    let manager: PaymentManager;

    beforeEach(() => {
      manager = new PaymentManager();
    });

    describe('getStatus', () => {
      it('should route to correct provider', async () => {
        const mpesa = new MPesaProvider({
          consumerKey: 'k',
          consumerSecret: 's',
          shortcode: '123',
          passkey: 'p',
        });
        manager.registerProvider(mpesa);
        mockGet.mockResolvedValue({ data: { status: 'completed' } });

        const result = await manager.getStatus('mpesa', 'txn-1');
        expect(result.status).toBe('success');
      });

      it('should return error for unregistered provider', async () => {
        const result = await manager.getStatus('nonexistent', 'txn-1');
        expect(result.status).toBe('failed');
        expect(result.error).toContain('not found');
      });
    });

    describe('verifyWebhook', () => {
      it('should route to correct provider', async () => {
        const bank = new BankProvider();
        manager.registerProvider(bank);

        const payload = { transactionId: 'bt-123', status: 'COMPLETED', amount: '1000.00' };
        const result = await manager.verifyWebhook('bank', payload, 'sig');
        expect(result).not.toBeNull();
        expect(result!.status).toBe('success');
      });

      it('should return null for unregistered provider', async () => {
        const result = await manager.verifyWebhook('nonexistent', {}, 'sig');
        expect(result).toBeNull();
      });
    });
  });
});
