import { beforeEach, describe, expect, it, vi } from 'vitest';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: transport }));
import { fetchCommCapabilities } from '@/lib/api/comm-safety';
import { fetchDepartmentMeanScores } from '@/lib/api/hod/analytics';
import { getCurrentTransition } from '@/pages/employment/employmentApi';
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

  it('J082 reads the published route and keeps "none" apart from a failed read', async () => {
    transport.get.mockResolvedValueOnce({ data: { current: null } });
    await expect(getCurrentTransition('staff-1')).resolves.toBeNull();
    expect(transport.get).toHaveBeenCalledWith('/staff/staff-1/employment-transitions/current');
    transport.get.mockRejectedValueOnce(new Error('down'));
    await expect(getCurrentTransition('staff-1')).rejects.toThrow('down');
  });

  const providers = [
    new AirtelMoneyProvider({ clientId: 'client-1', clientSecret: 'secret-1' }),
    new MPesaProvider({ consumerKey: 'key-1', consumerSecret: 'secret-1', shortcode: '123', passkey: 'key-2' }),
    new MTNMoMoProvider({ apiKey: 'key-1', apiUser: 'user-1', subscriptionKey: 'key-2' }),
  ];
  for (const provider of providers) {
    it(`J076 ${provider.name} reads the stored status by the initiation identity`, async () => {
      transport.get.mockResolvedValueOnce({ data: { status: 'pending' } });
      await expect(provider.getStatus('ref-1')).resolves.toEqual({ status: 'pending', transactionId: 'ref-1' });
      expect(transport.get).toHaveBeenCalledWith('/payments/status/ref-1');
      expect(transport.post).not.toHaveBeenCalled();
    });

    it(`J076 ${provider.name} leaves a failed or unrecognised read unknown, never failed or paid`, async () => {
      const unknown = {
        name: 'VerificationError', provider: provider.name, code: 'PAYMENT_STATUS_NOT_AVAILABLE',
        message: expect.stringContaining('outcome is unknown; do not initiate another charge'),
      };
      transport.get.mockRejectedValueOnce(new Error('down'));
      await expect(provider.getStatus('ref-1')).rejects.toMatchObject(unknown);
      transport.get.mockResolvedValueOnce({ data: { status: 'refunded' } });
      await expect(provider.getStatus('ref-1')).rejects.toMatchObject(unknown);
      expect(transport.post).not.toHaveBeenCalled();
    });
  }
});
