import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isBffWebSessionMode } from '@/lib/bff/bff-mode';
import { featureFlags } from '@/lib/featureFlags';
import { backendApi } from '@/lib/api/backendApi';
import {
  isPayrollPaymentInitiateEnabled,
  isPayrollPortalEnabled,
  isPayrollReconcileEnabled,
} from '@/pages/staff/payroll/payrollGate';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), patch: vi.fn(), request: vi.fn() } }));
vi.mock('@/hooks/useFeatureFlag', () => ({ useFeatureFlag: vi.fn() }));

const flagInputs: Array<[Parameters<typeof featureFlags.isEnabled>[0], string]> = [
  ['per_schema_isolation', 'VITE_FF_PER_SCHEMA_ISOLATION'],
  ['entitlements_v1', 'VITE_FF_ENTITLEMENTS_V1'],
  ['otp_signup', 'VITE_FF_OTP_SIGNUP'],
  ['platform_console', 'VITE_FF_PLATFORM_CONSOLE'],
  ['networks_flow', 'VITE_FF_NETWORKS_FLOW'],
  ['payments_skeleton', 'VITE_FF_PAYMENTS_SKELETON'],
  ['consents_enforcement', 'VITE_FF_CONSENTS_ENFORCEMENT'],
  ['payments_webhooks', 'VITE_FF_PAYMENTS_WEBHOOKS'],
  ['offline_packs', 'VITE_FF_OFFLINE_PACKS'],
  ['analytics_kpis', 'VITE_FF_ANALYTICS_KPIS'],
  ['multilingual_packs', 'VITE_FF_MULTILINGUAL_PACKS'],
  ['realtime-messaging', 'VITE_FF_REALTIME_MESSAGING'],
  ['advanced-analytics', 'VITE_FF_ADVANCED_ANALYTICS'],
  ['bulk-sms', 'VITE_FF_BULK_SMS'],
  ['mobile-money-payments', 'VITE_FF_MOBILE_MONEY_PAYMENTS'],
  ['parent-portal', 'VITE_FF_PARENT_PORTAL'],
  ['cohort-exports', 'VITE_FF_COHORT_EXPORTS'],
];

beforeEach(() => {
  vi.clearAllMocks();
  featureFlags.clearCache();
});
afterEach(() => vi.unstubAllEnvs());

describe('SEC-072 property-only environment projection preserves approved inputs', () => {
  it.each(flagInputs)('%s retains its original build override and precedence', async (flag, name) => {
    for (const value of ['true', 'false', 'TRUE', '1']) {
      vi.stubEnv(name, value);
      await expect(featureFlags.isEnabled(flag)).resolves.toBe(value === 'true');
    }
    expect(backendApi.get).not.toHaveBeenCalled();
    expect(backendApi.request).not.toHaveBeenCalled();
    vi.stubEnv(name, undefined);
    vi.mocked(backendApi.request).mockResolvedValueOnce({ data: [] });
    await expect(featureFlags.isEnabled(flag)).resolves.toBe(false);
    // The read goes out as the published operation.
    expect(backendApi.request).toHaveBeenCalledWith({ method: 'GET', url: '/feature-flags' });
  });

  it('BFF mode still requires the exact true string and reads its default at call time', () => {
    for (const value of [undefined, '', 'false', 'TRUE', '1', 'true']) {
      vi.stubEnv('VITE_BFF_WEB_SESSION', value);
      expect(isBffWebSessionMode()).toBe(value === 'true');
    }
    expect(isBffWebSessionMode({ VITE_BFF_WEB_SESSION: 'true' })).toBe(true);
  });

  it('payroll presentation flags remain independent and deny dependent steps without the portal', () => {
    vi.stubEnv('VITE_FF_PAYROLL_PORTAL', undefined);
    vi.stubEnv('VITE_FF_PAYROLL_PAYMENT_INITIATE', 'true');
    vi.stubEnv('VITE_FF_PAYROLL_RECONCILE', 'true');
    expect(isPayrollPortalEnabled()).toBe(false);
    expect(isPayrollPaymentInitiateEnabled()).toBe(false);
    expect(isPayrollReconcileEnabled()).toBe(false);

    vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
    expect(isPayrollPortalEnabled()).toBe(true);
    expect(isPayrollPaymentInitiateEnabled()).toBe(true);
    expect(isPayrollReconcileEnabled()).toBe(true);

    vi.stubEnv('VITE_FF_PAYROLL_PAYMENT_INITIATE', 'false');
    expect(isPayrollPaymentInitiateEnabled()).toBe(false);
    expect(isPayrollReconcileEnabled()).toBe(true);
    vi.stubEnv('VITE_FF_PAYROLL_RECONCILE', 'TRUE');
    expect(isPayrollReconcileEnabled()).toBe(false);
  });
});
