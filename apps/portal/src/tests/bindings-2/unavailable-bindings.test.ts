import { beforeEach, describe, expect, it, vi } from 'vitest';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: transport }));
import { fetchCommCapabilities } from '@/lib/api/comm-safety';
import { fetchDepartmentMeanScores } from '@/lib/api/hod/analytics';
import { listFiles } from '@/lib/api/storage';
import { getCurrentTransition } from '@/pages/employment/employmentApi';
import { generateInvoice } from '@/lib/pdf/pdf-generator/invoice';
import { AirtelMoneyProvider } from '@/lib/payments/PaymentProvider/airtel-money-provider';
import { MPesaProvider } from '@/lib/payments/PaymentProvider/mpesa-provider';
import { MTNMoMoProvider } from '@/lib/payments/PaymentProvider/mtn-momo-provider';

describe('bindings-2 truthful unavailable contracts', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    transport.get.mockResolvedValue({ data: [] });
  });

  it('J063 already refuses domain grants without a speculative capability request', async () => {
    expect(await fetchCommCapabilities('school-1')).toEqual(new Set());
    expect(await fetchCommCapabilities(null)).toEqual(new Set());
    expect(transport.get).not.toHaveBeenCalled();
  });

  it('J066 refuses a deferred mean-score producer instead of inventing an empty cohort', async () => {
    await expect(fetchDepartmentMeanScores('department-1')).rejects.toThrow('Department mean scores are not available.');
    expect(transport.get).not.toHaveBeenCalled();
  });

  it('J070 refuses generic bucket discovery without sending bucket or path', async () => {
    await expect(listFiles('documents', 'private/')).rejects.toThrow('Storage listing is not available.');
    expect(transport.get).not.toHaveBeenCalled();
  });

  it('J080 refuses the unapproved invoice PDF and never requests data or returns bytes', async () => {
    await expect(generateInvoice('invoice-1')).rejects.toThrow('Invoice PDF is not available.');
    expect(transport.get).not.toHaveBeenCalled();
  });

  it('J082 refuses current employment reads, not a false no-transition answer', async () => {
    await expect(getCurrentTransition('staff-1')).rejects.toThrow('Current employment transition is not available.');
    expect(transport.get).not.toHaveBeenCalled();
  });

  const providers = [
    new AirtelMoneyProvider({ clientId: 'client-1', clientSecret: 'secret-1' }),
    new MPesaProvider({ consumerKey: 'key-1', consumerSecret: 'secret-1', shortcode: '123', passkey: 'key-2' }),
    new MTNMoMoProvider({ apiKey: 'key-1', apiUser: 'user-1', subscriptionKey: 'key-2' }),
  ];
  for (const provider of providers) {
    it(`J076 ${provider.name} leaves status unknown with no guessed lookup or failed payment`, async () => {
      await expect(provider.getStatus('transaction-1')).rejects.toMatchObject({
        name: 'VerificationError', provider: provider.name, code: 'PAYMENT_STATUS_NOT_AVAILABLE',
        message: expect.stringContaining('outcome is unknown; do not initiate another charge'),
      });
      expect(transport.get).not.toHaveBeenCalled();
      expect(transport.post).not.toHaveBeenCalled();
    });
  }
});
