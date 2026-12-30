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

describe('validateAppEnv AUTH_JWKS_VALIDATION boot check (F4 / AUTH-006)', () => {
  const REFUSAL =
    'AUTH_JWKS_VALIDATION must be enforce (or unset) in a release-restricted runtime';
  let savedEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    savedEnv = { ...process.env };
  });

  afterEach(() => {
    process.env = savedEnv;
  });

  it('refuses dual with NODE_ENV=production', () => {
    expect(() =>
      validateAppEnv({
        ...BASE,
        NODE_ENV: 'production',
        AUTH_JWKS_VALIDATION: 'dual',
      }),
    ).toThrow(REFUSAL);
  });

  it('accepts enforce with NODE_ENV=production (control)', () => {
    expect(
      validateAppEnv({
        ...BASE,
        NODE_ENV: 'production',
        AUTH_JWKS_VALIDATION: 'enforce',
      }).AUTH_JWKS_VALIDATION,
    ).toBe('enforce');
  });

  it('refuses dual on Vercel even with NODE_ENV=development', () => {
    expect(() =>
      validateAppEnv({
        ...BASE,
        VERCEL: '1',
        NODE_ENV: 'development',
        AUTH_JWKS_VALIDATION: 'dual',
      }),
    ).toThrow(REFUSAL);
  });

  it('accepts dual with NODE_ENV=test outside Vercel', () => {
    const env: Record<string, string> = {
      ...BASE,
      NODE_ENV: 'test',
      AUTH_JWKS_VALIDATION: 'dual',
    };
    expect(validateAppEnv(env).AUTH_JWKS_VALIDATION).toBe('dual');
  });

  it('refuses an unknown AUTH_JWKS_VALIDATION value', () => {
    expect(() =>
      validateAppEnv({
        ...BASE,
        NODE_ENV: 'test',
        AUTH_JWKS_VALIDATION: 'permissive',
      }),
    ).toThrow('AUTH_JWKS_VALIDATION');
  });
});
