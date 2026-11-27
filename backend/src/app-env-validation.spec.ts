import { validateAppEnv } from './app-env-validation';

const BASE: Record<string, string> = {
  DATABASE_URL: 'placeholder',
  SUPABASE_URL: 'https://placeholder.invalid',
  EVENT_FEED_CURSOR_SECRET: 'placeholder',
  SUPABASE_SERVICE_ROLE_KEY: 'placeholder',
  ENCRYPTION_KEY: 'placeholder',
  FRONTEND_URL: 'https://placeholder.invalid',
};

describe('validateAppEnv base schema', () => {
  it('leaves an unset NODE_ENV unset so dev-only behaviour stays off (INV-SEC-057)', () => {
    expect(validateAppEnv(BASE).NODE_ENV).toBeUndefined();
  });

  it.each(['development', 'production', 'test'])(
    'accepts NODE_ENV=%s',
    (value) => {
      expect(validateAppEnv({ ...BASE, NODE_ENV: value }).NODE_ENV).toBe(value);
    },
  );

  it('refuses NODE_ENV=staging', () => {
    expect(() => validateAppEnv({ ...BASE, NODE_ENV: 'staging' })).toThrow(
      'NODE_ENV',
    );
  });

  it.each([
    'DATABASE_URL',
    'FRONTEND_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'ENCRYPTION_KEY',
  ])('refuses a missing %s', (name) => {
    const env = { ...BASE };
    delete env[name];
    expect(() => validateAppEnv(env)).toThrow(name);
  });
});
