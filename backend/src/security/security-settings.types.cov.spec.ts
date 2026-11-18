import { buildEnforcement, DEFAULT_SETTINGS } from './security-settings.types';

describe('security settings types', () => {
  it('re-exports the enforcement builder and the default view', () => {
    const enforcement = buildEnforcement();
    expect(enforcement.require_mfa).toBe(true);
    expect(enforcement.password_policy).toBe(false);
    expect(DEFAULT_SETTINGS.password_min_length).toBe(8);
  });
});
