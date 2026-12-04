import {
  admittedLegacyHs256Secret,
  jwksValidationEnvConfig,
  jwksValidationMode,
} from './jwks-validation-flag.helper';

describe('auth.jwks_validation flag (feature 80)', () => {
  it('FR-009 enforce mode admits no shared HS256 secret even when one is configured', () => {
    expect(
      admittedLegacyHs256Secret('legacy-shared-secret', 'enforce'),
    ).toBeUndefined();
  });

  it('FR-009 dual mode (rollback window) admits the configured legacy secret only', () => {
    expect(admittedLegacyHs256Secret('legacy-shared-secret', 'dual')).toBe(
      'legacy-shared-secret',
    );
    expect(admittedLegacyHs256Secret(undefined, 'dual')).toBeUndefined();
    expect(admittedLegacyHs256Secret('', 'dual')).toBeUndefined();
  });

  it('FR-009 unset defaults to enforce (F4); an unknown value fails instead of choosing a mode', () => {
    expect(jwksValidationMode(undefined)).toBe('enforce');
    expect(jwksValidationMode('dual')).toBe('dual');
    expect(jwksValidationMode('enforce')).toBe('enforce');
    expect(() => jwksValidationMode('off')).toThrow('AUTH_JWKS_VALIDATION');
    expect(
      jwksValidationEnvConfig.AUTH_JWKS_VALIDATION.validate('off').error,
    ).toBeDefined();
    expect(
      jwksValidationEnvConfig.AUTH_JWKS_VALIDATION.validate('enforce').error,
    ).toBeUndefined();
  });
});
