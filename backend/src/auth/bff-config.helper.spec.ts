import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Joi from 'joi';
import {
  BffConfigError,
  bffEnvConfig,
  loadBffConfig,
  resolveBffKeyVersions,
  validateBffEnv,
} from './bff-config.helper';

const k = (byte: number) => Buffer.alloc(32, byte).toString('base64url');
const HANDLE_SECRET = k(1);
const ENC_SECRET = k(2);
const OLD_HANDLE_SECRET = k(3);
const OLD_ENC_SECRET = k(4);

const full = (): Record<string, string> => ({
  BFF_ENABLED: 'true',
  BFF_ACTIVE_KEY_VERSION: 'v2',
  BFF_KEY_VERSIONS: 'v2,v1',
  BFF_HANDLE_KEY_V2: HANDLE_SECRET,
  BFF_ENCRYPTION_KEY_V2: ENC_SECRET,
  BFF_HANDLE_KEY_V1: OLD_HANDLE_SECRET,
  BFF_ENCRYPTION_KEY_V1: OLD_ENC_SECRET,
  BFF_IDLE_TIMEOUT_SECONDS: '1800',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
});
const without = (name: string) => {
  const env = full();
  delete env[name];
  return env;
};
const SECRETS = [HANDLE_SECRET, ENC_SECRET, OLD_HANDLE_SECRET, OLD_ENC_SECRET];
const failure = (env: Record<string, string>): BffConfigError => {
  try {
    loadBffConfig(env);
  } catch (error) {
    return error as BffConfigError;
  }
  throw new Error('expected loadBffConfig to throw');
};

describe('BFF activation config (INV-SEC-035, AUTH-WEB-AC-009)', () => {
  it('is OFF by default and reads no other BFF variable', () => {
    for (const env of [{}, { BFF_ENABLED: '' }, { BFF_ENABLED: 'false' }]) {
      expect(loadBffConfig(env)).toEqual({
        enabled: false,
        cookieAuthKilled: false,
        cookieAuthActive: false,
        lifetime: null,
        keys: null,
      });
    }
    // Garbage in dormant key/lifetime variables cannot break a disabled boot.
    expect(
      loadBffConfig({ BFF_IDLE_TIMEOUT_SECONDS: 'x', BFF_KEY_VERSIONS: '!!' })
        .cookieAuthActive,
    ).toBe(false);
  });

  it('activates only with BFF_ENABLED=true and complete material', () => {
    const config = loadBffConfig(full());
    expect(config.cookieAuthActive).toBe(true);
    expect(config.lifetime).toEqual({
      idleSeconds: 1800,
      absoluteSeconds: 43200,
    });
    expect(config.keys?.activeKeyId).toBe('v2');
    expect(config.keys?.versions).toEqual([
      {
        id: 'v2',
        handleKeyRef: 'BFF_HANDLE_KEY_V2',
        encryptionKeyRef: 'BFF_ENCRYPTION_KEY_V2',
      },
      {
        id: 'v1',
        handleKeyRef: 'BFF_HANDLE_KEY_V1',
        encryptionKeyRef: 'BFF_ENCRYPTION_KEY_V1',
      },
    ]);
  });

  it('kill switch disables cookie auth even with bad or absent material', () => {
    const killed = loadBffConfig({
      ...full(),
      BFF_COOKIE_AUTH_DISABLED: 'true',
    });
    expect(killed).toMatchObject({
      enabled: true,
      cookieAuthKilled: true,
      cookieAuthActive: false,
      lifetime: null,
      keys: null,
    });
    expect(
      loadBffConfig({ BFF_ENABLED: 'true', BFF_COOKIE_AUTH_DISABLED: 'true' })
        .cookieAuthActive,
    ).toBe(false);
    expect(
      loadBffConfig({ ...full(), BFF_COOKIE_AUTH_DISABLED: 'false' })
        .cookieAuthActive,
    ).toBe(true);
  });

  it('exposes no Bearer-related switch: the kill switch is cookie-only', () => {
    const keysOfConfig = Object.keys(loadBffConfig(full())).join(',');
    expect(keysOfConfig).not.toMatch(/bearer/i);
    expect(Object.keys(bffEnvConfig).join(',')).not.toMatch(/bearer/i);
  });

  it.each([
    ['BFF_IDLE_TIMEOUT_SECONDS'],
    ['BFF_ABSOLUTE_TIMEOUT_SECONDS'],
    ['BFF_ACTIVE_KEY_VERSION'],
    ['BFF_KEY_VERSIONS'],
    ['BFF_HANDLE_KEY_V2'],
    ['BFF_ENCRYPTION_KEY_V2'],
    ['BFF_HANDLE_KEY_V1'],
    ['BFF_ENCRYPTION_KEY_V1'],
  ])('fails closed when %s is missing while enabled', (name) => {
    const error = failure(without(name));
    expect(error).toBeInstanceOf(BffConfigError);
    expect(error.variables).toContain(name);
  });

  it.each([
    ['zero idle', { BFF_IDLE_TIMEOUT_SECONDS: '0' }],
    ['non-numeric', { BFF_ABSOLUTE_TIMEOUT_SECONDS: '12h' }],
    ['idle below floor', { BFF_IDLE_TIMEOUT_SECONDS: '30' }],
    ['idle above absolute', { BFF_IDLE_TIMEOUT_SECONDS: '50000' }],
    ['absolute above 30 days', { BFF_ABSOLUTE_TIMEOUT_SECONDS: '9999999' }],
    ['active not listed', { BFF_ACTIVE_KEY_VERSION: 'v9' }],
    ['duplicate ids differing by case', { BFF_KEY_VERSIONS: 'v2,V2' }],
    ['bad key id', { BFF_KEY_VERSIONS: 'v2,v 1' }],
    ['short key', { BFF_HANDLE_KEY_V2: 'AAAA' }],
    ['non-canonical key', { BFF_HANDLE_KEY_V2: `${k(1)}=` }],
    ['handle equals encryption key', { BFF_ENCRYPTION_KEY_V2: HANDLE_SECRET }],
    ['unrecognised enable flag', { BFF_ENABLED: 'yes' }],
    ['unrecognised kill flag', { BFF_COOKIE_AUTH_DISABLED: '1' }],
  ])('fails closed on %s', (_label, patch) => {
    expect(() => loadBffConfig({ ...full(), ...patch })).toThrow(
      BffConfigError,
    );
  });

  it('has no lifetime default: missing lifetimes are not synthesised', () => {
    const env = without('BFF_IDLE_TIMEOUT_SECONDS');
    delete env.BFF_ABSOLUTE_TIMEOUT_SECONDS;
    expect(failure(env).variables).toEqual([
      'BFF_IDLE_TIMEOUT_SECONDS',
      'BFF_ABSOLUTE_TIMEOUT_SECONDS',
    ]);
  });

  it('puts no key value in errors, config, or logs', () => {
    const sinks = [
      jest.spyOn(console, 'log'),
      jest.spyOn(console, 'warn'),
      jest.spyOn(console, 'error'),
      jest.spyOn(process.stdout, 'write'),
      jest.spyOn(process.stderr, 'write'),
    ];
    const errors = [
      failure({ ...full(), BFF_HANDLE_KEY_V2: `${HANDLE_SECRET}!` }),
      failure({ ...full(), BFF_ENCRYPTION_KEY_V2: HANDLE_SECRET }),
      failure({ ...full(), BFF_IDLE_TIMEOUT_SECONDS: '0' }),
      failure(without('BFF_HANDLE_KEY_V1')),
    ];
    const joiResult = Joi.object({ ...bffEnvConfig })
      .unknown(true)
      .custom(validateBffEnv)
      .validate({ ...full(), BFF_ENCRYPTION_KEY_V2: HANDLE_SECRET });
    const rendered = [
      ...errors.map((e) => `${e.message}${e.stack}${JSON.stringify(e)}`),
      JSON.stringify(loadBffConfig(full())),
      String(joiResult.error?.message),
    ].join('\n');
    for (const secret of SECRETS) expect(rendered).not.toContain(secret);
    expect(joiResult.error?.message).toContain('BFF_HANDLE_KEY_V2');
    for (const sink of sinks) {
      const logged = JSON.stringify(sink.mock.calls);
      for (const secret of SECRETS) expect(logged).not.toContain(secret);
      sink.mockRestore();
    }
  });

  it('resolves key material by reference name at call time only', () => {
    const env = full();
    const versions = resolveBffKeyVersions(loadBffConfig(env), env);
    expect(versions.map((v) => v.id)).toEqual(['v2', 'v1']);
    expect(versions[0].handleKey.toString('base64url')).toBe(HANDLE_SECRET);
    expect(resolveBffKeyVersions(loadBffConfig({}), {})).toEqual([]);
    const config = loadBffConfig(env);
    delete env.BFF_HANDLE_KEY_V2;
    expect(() => resolveBffKeyVersions(config, env)).toThrow(BffConfigError);
  });

  it('wires into the Joi startup validation with BFF off by default', () => {
    const schema = Joi.object({ ...bffEnvConfig })
      .unknown(true)
      .custom(validateBffEnv);
    expect(schema.validate({}).value.BFF_ENABLED).toBe('false');
    expect(schema.validate({}).error).toBeUndefined();
    expect(schema.validate(full()).error).toBeUndefined();
    expect(
      schema.validate(without('BFF_IDLE_TIMEOUT_SECONDS')).error?.message,
    ).toContain('BFF_IDLE_TIMEOUT_SECONDS');
    expect(schema.validate({ BFF_ENABLED: 'yes' }).error).toBeDefined();
  });

  it('is attached to the real ConfigModule validation schema', () => {
    const source = readFileSync(join(__dirname, '../app.module.ts'), 'utf8');
    expect(source).toContain('...bffEnvConfig,');
    expect(source).toContain('}).custom(validateBffEnv),');
  });
});
