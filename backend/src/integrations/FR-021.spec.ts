import {
  hasSecretPlaceholder,
  productionSafeStatus,
} from './integrations-provider-gate.helper';

/** FR-021: no path reports production ENABLED; placeholders are not support. */
describe('FR-021 provider status never claims production enablement', () => {
  it('clamps ENABLED to LIVE_PENDING_RELEASE while the release authority is absent', () => {
    expect(productionSafeStatus('ENABLED')).toBe('LIVE_PENDING_RELEASE');
  });

  it('passes every non-ENABLED status through unchanged', () => {
    for (const s of [
      'CANDIDATE',
      'SANDBOX',
      'NEEDS_REVALIDATION',
      'DISABLED',
    ] as const) {
      expect(productionSafeStatus(s)).toBe(s);
    }
  });

  it('treats masked or template secrets as placeholders', () => {
    expect(hasSecretPlaceholder({ secret_key: '********' })).toBe(true);
    expect(hasSecretPlaceholder({ api_key: '${API_KEY}' })).toBe(true);
    expect(hasSecretPlaceholder({ api_key: 'change-me' })).toBe(true);
  });

  it('does not flag a concrete secret value', () => {
    expect(
      hasSecretPlaceholder({
        secret_key: ['sk_test_', '51Habc12', '3'].join(''),
      }),
    ).toBe(false);
  });
});
