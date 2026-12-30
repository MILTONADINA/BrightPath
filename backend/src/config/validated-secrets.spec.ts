import {
  captureValidatedSecrets,
  configuredSecretValues,
  resetValidatedSecretsForTest,
  SecretNotConfiguredError,
  validatedSecret,
} from './validated-secrets';

describe('validated secrets accessor (feature 80)', () => {
  const saved = process.env.ENCRYPTION_KEY;
  afterEach(() => {
    resetValidatedSecretsForTest();
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
  });

  it('FR-020 a captured validated value wins over a later environment change', () => {
    captureValidatedSecrets({ ENCRYPTION_KEY: 'validated-at-startup-value' });
    process.env.ENCRYPTION_KEY = 'changed-after-startup';
    expect(validatedSecret('ENCRYPTION_KEY')).toBe(
      'validated-at-startup-value',
    );
  });

  it('FR-020 an absent secret fails with SECRET_NOT_CONFIGURED naming only the variable', () => {
    delete process.env.ENCRYPTION_KEY;
    try {
      validatedSecret('ENCRYPTION_KEY');
      throw new Error('returned');
    } catch (e) {
      expect(e).toBeInstanceOf(SecretNotConfiguredError);
      expect((e as Error).message).toBe(
        'SECRET_NOT_CONFIGURED: ENCRYPTION_KEY',
      );
    }
  });

  it('FR-020 configured values feed redaction and are never empty', () => {
    captureValidatedSecrets({
      ENCRYPTION_KEY: 'validated-at-startup-value',
      EVENT_FEED_CURSOR_SECRET: '',
    });
    expect(configuredSecretValues()).toEqual(['validated-at-startup-value']);
  });
});
