import Joi from 'joi';
import { ConfigModule } from '@nestjs/config';
import {
  BffConfigError,
  bffEnvConfig,
  loadBffConfig,
  resolveBffKeyVersions,
  validateBffEnv,
} from './bff-config.helper';
import { BffSessionCrypto } from './bff-session-crypto.helper';

type Env = Record<string, string>;

const k = (byte: number) => Buffer.alloc(32, byte).toString('base64url');
const HANDLE_SECRET = k(1);
const ENC_SECRET = k(2);
const OLD_HANDLE_SECRET = k(3);
const OLD_ENC_SECRET = k(4);

const full = (): Env => ({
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
const without = (name: string): Env => {
  const env = full();
  delete env[name];
  return env;
};
const SECRETS = [HANDLE_SECRET, ENC_SECRET, OLD_HANDLE_SECRET, OLD_ENC_SECRET];
const failure = (env: Env): BffConfigError => {
  try {
    loadBffConfig(env);
  } catch (error) {
    expect(error).toBeInstanceOf(BffConfigError);
    return error as BffConfigError;
  }
  throw new Error('expected loadBffConfig to throw');
};
const IDLE = 'BFF_IDLE_TIMEOUT_SECONDS';
const ABS = 'BFF_ABSOLUTE_TIMEOUT_SECONDS';
const OFF = {
  enabled: false,
  cookieAuthKilled: false,
  cookieAuthActive: false,
  lifetime: null,
  keys: null,
};

/** Versions with pairwise-distinct key material; the first id is active. */
const manyVersions = (ids: string[]): Env => {
  const env: Env = {
    ...full(),
    BFF_ACTIVE_KEY_VERSION: ids[0],
    BFF_KEY_VERSIONS: ids.join(','),
  };
  for (const key of Object.keys(env)) {
    if (/^BFF_(HANDLE|ENCRYPTION)_KEY_/.test(key)) delete env[key];
  }
  ids.forEach((id, i) => {
    env[`BFF_HANDLE_KEY_${id.toUpperCase()}`] = k(10 + i * 2);
    env[`BFF_ENCRYPTION_KEY_${id.toUpperCase()}`] = k(11 + i * 2);
  });
  return env;
};

describe('BFF activation config (INV-SEC-035, AUTH-WEB-AC-009)', () => {
  it('is OFF by default and reads no other BFF variable', () => {
    for (const env of [{}, { BFF_ENABLED: '' }, { BFF_ENABLED: 'false' }]) {
      expect(loadBffConfig(env)).toEqual(OFF);
    }
    // Garbage in dormant key/lifetime variables cannot break a disabled boot.
    expect(
      loadBffConfig({ [IDLE]: 'x', BFF_KEY_VERSIONS: '!!' }).cookieAuthActive,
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
    expect(
      loadBffConfig({ ...full(), BFF_COOKIE_AUTH_DISABLED: 'true' }),
    ).toEqual({ ...OFF, enabled: true, cookieAuthKilled: true });
    expect(
      loadBffConfig({ BFF_ENABLED: 'true', BFF_COOKIE_AUTH_DISABLED: 'true' }),
    ).toEqual({ ...OFF, enabled: true, cookieAuthKilled: true });
    expect(
      loadBffConfig({
        BFF_ENABLED: 'true',
        BFF_COOKIE_AUTH_DISABLED: 'true',
        [IDLE]: 'x',
      }).cookieAuthActive,
    ).toBe(false);
  });

  it.each([['true'], ['1'], ['TRUE'], ['yes'], [' ']])(
    'kill switch value %p contains instead of refusing boot',
    (value) => {
      const config = loadBffConfig({
        ...full(),
        BFF_COOKIE_AUTH_DISABLED: value,
      });
      expect(config.cookieAuthKilled).toBe(true);
      expect(config.cookieAuthActive).toBe(false);
    },
  );

  it.each([[undefined], [''], ['false']])(
    'kill switch value %p leaves cookie auth running',
    (value) => {
      const env: Record<string, string | undefined> = full();
      env.BFF_COOKIE_AUTH_DISABLED = value;
      const config = loadBffConfig(env);
      expect(config.cookieAuthKilled).toBe(false);
      expect(config.cookieAuthActive).toBe(true);
    },
  );

  it('enabled and not killed requires every key and lifetime', () => {
    const error = failure({ BFF_ENABLED: 'true' });
    expect(error.variables).toEqual([
      IDLE,
      ABS,
      'BFF_ACTIVE_KEY_VERSION',
      'BFF_KEY_VERSIONS',
    ]);
    expect(
      failure({ BFF_ENABLED: 'true', BFF_COOKIE_AUTH_DISABLED: 'false' })
        .variables,
    ).toEqual(error.variables);
  });

  it('exposes no Bearer-related switch: the kill switch is cookie-only', () => {
    expect(Object.keys(loadBffConfig(full())).join(',')).not.toMatch(/bearer/i);
    expect(Object.keys(bffEnvConfig).join(',')).not.toMatch(/bearer/i);
  });

  it.each([
    [IDLE],
    [ABS],
    ['BFF_ACTIVE_KEY_VERSION'],
    ['BFF_KEY_VERSIONS'],
    ['BFF_HANDLE_KEY_V2'],
    ['BFF_ENCRYPTION_KEY_V2'],
    ['BFF_HANDLE_KEY_V1'],
    ['BFF_ENCRYPTION_KEY_V1'],
  ])('fails closed when %s is missing while enabled', (name) => {
    expect(failure(without(name)).variables).toContain(name);
  });

  it.each<[string, Env, string[]]>([
    ['zero idle', { [IDLE]: '0' }, [IDLE]],
    ['non-numeric', { [ABS]: '12h' }, [ABS]],
    ['idle 59 (below floor)', { [IDLE]: '59' }, [IDLE]],
    ['leading zero idle', { [IDLE]: '060' }, [IDLE]],
    ['leading zero absolute', { [ABS]: '0043200' }, [ABS]],
    ['11-digit idle', { [IDLE]: '12345678901' }, [IDLE]],
    ['11-digit absolute', { [ABS]: '12345678901' }, [ABS]],
    ['absolute 2592001 (above 30 days)', { [ABS]: '2592001' }, [ABS]],
    ['idle above absolute', { [IDLE]: '43201' }, [IDLE, ABS]],
    [
      'active not listed',
      { BFF_ACTIVE_KEY_VERSION: 'v9' },
      ['BFF_KEY_VERSIONS', 'BFF_ACTIVE_KEY_VERSION'],
    ],
    [
      'duplicate ids differing by case',
      { BFF_KEY_VERSIONS: 'v2,V2' },
      ['BFF_KEY_VERSIONS'],
    ],
    ['bad key id', { BFF_KEY_VERSIONS: 'v2,v 1' }, ['BFF_KEY_VERSIONS']],
    ['underscore key id', { BFF_KEY_VERSIONS: 'v2,v_1' }, ['BFF_KEY_VERSIONS']],
    ['empty list entry', { BFF_KEY_VERSIONS: 'v2,,v1' }, ['BFF_KEY_VERSIONS']],
    ['trailing comma', { BFF_KEY_VERSIONS: 'v2,v1,' }, ['BFF_KEY_VERSIONS']],
    ['short key', { BFF_HANDLE_KEY_V2: 'AAAA' }, ['BFF_HANDLE_KEY_V2']],
    [
      'non-canonical key',
      { BFF_HANDLE_KEY_V2: `${k(1)}=` },
      ['BFF_HANDLE_KEY_V2'],
    ],
    [
      'handle equals encryption key',
      { BFF_ENCRYPTION_KEY_V2: HANDLE_SECRET },
      ['BFF_ENCRYPTION_KEY_V2'],
    ],
    [
      'V1 handle reuses V2 handle key',
      { BFF_HANDLE_KEY_V1: HANDLE_SECRET },
      ['BFF_HANDLE_KEY_V1'],
    ],
    [
      'V1 encryption reuses V2 handle key',
      { BFF_ENCRYPTION_KEY_V1: HANDLE_SECRET },
      ['BFF_ENCRYPTION_KEY_V1'],
    ],
    [
      'V1 handle reuses V2 encryption key',
      { BFF_HANDLE_KEY_V1: ENC_SECRET },
      ['BFF_HANDLE_KEY_V1'],
    ],
    ['unrecognised enable flag', { BFF_ENABLED: 'yes' }, ['BFF_ENABLED']],
    ['uppercase enable flag', { BFF_ENABLED: 'TRUE' }, ['BFF_ENABLED']],
  ])('fails closed on %s', (_label, patch, variables) => {
    expect(failure({ ...full(), ...patch }).variables).toEqual(variables);
  });

  it('an unrecognised enable flag refuses boot even with the kill switch on', () => {
    expect(
      failure({ BFF_ENABLED: '1', BFF_COOKIE_AUTH_DISABLED: 'true' }).variables,
    ).toEqual(['BFF_ENABLED']);
  });

  it('accepts exact lifetime boundaries and idle equal to absolute', () => {
    expect(
      loadBffConfig({ ...full(), [IDLE]: '60' }).lifetime?.idleSeconds,
    ).toBe(60);
    expect(
      loadBffConfig({ ...full(), [ABS]: '2592000' }).lifetime?.absoluteSeconds,
    ).toBe(2592000);
    expect(
      loadBffConfig({ ...full(), [IDLE]: '2592000', [ABS]: '2592000' })
        .lifetime,
    ).toEqual({ idleSeconds: 2592000, absoluteSeconds: 2592000 });
    expect(
      loadBffConfig({ ...full(), [IDLE]: '43200', [ABS]: '43200' }).lifetime,
    ).toEqual({ idleSeconds: 43200, absoluteSeconds: 43200 });
  });

  it('accepts 8 key versions and a 32-character id; rejects 9 and 33', () => {
    const eight = manyVersions(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    expect(loadBffConfig(eight).keys?.versions).toHaveLength(8);
    const nine = manyVersions(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
    expect(failure(nine).variables).toEqual(['BFF_KEY_VERSIONS']);
    const id32 = 'x'.repeat(32);
    expect(loadBffConfig(manyVersions([id32, 'b'])).keys?.activeKeyId).toBe(
      id32,
    );
    expect(failure(manyVersions(['x'.repeat(33), 'b'])).variables).toEqual([
      'BFF_KEY_VERSIONS',
    ]);
  });

  it('rejects a/A as one id (their key references would collide)', () => {
    const env = { ...manyVersions(['a', 'b']), BFF_KEY_VERSIONS: 'a,A' };
    expect(failure(env).variables).toEqual(['BFF_KEY_VERSIONS']);
  });

  it('config-accepted ids and keys are accepted by BffSessionCrypto', () => {
    const env = manyVersions([
      'a',
      'B2',
      'x'.repeat(32),
      'd',
      'e',
      'f',
      'g',
      'h',
    ]);
    const versions = resolveBffKeyVersions(loadBffConfig(env), env);
    expect(() => new BffSessionCrypto('a', versions)).not.toThrow();
  });

  it('has no lifetime default: missing lifetimes are not synthesised', () => {
    const env = without(IDLE);
    delete env[ABS];
    expect(failure(env).variables).toEqual([IDLE, ABS]);
  });

  describe('secrecy', () => {
    const spies: jest.SpyInstance[] = [];
    beforeEach(() => {
      spies.push(
        jest.spyOn(console, 'log'),
        jest.spyOn(console, 'warn'),
        jest.spyOn(console, 'error'),
        jest.spyOn(process.stdout, 'write'),
        jest.spyOn(process.stderr, 'write'),
      );
    });
    afterEach(() => {
      for (const spy of spies.splice(0)) spy.mockRestore();
    });

    it('puts no key value in errors, config, or logs', () => {
      const errors = [
        failure({ ...full(), BFF_HANDLE_KEY_V2: `${HANDLE_SECRET}!` }),
        failure({ ...full(), BFF_ENCRYPTION_KEY_V2: HANDLE_SECRET }),
        failure({ ...full(), BFF_HANDLE_KEY_V1: HANDLE_SECRET }),
        failure({ ...full(), [IDLE]: '0' }),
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
      expect(joiResult.error?.message).toContain('BFF_ENCRYPTION_KEY_V2');
      for (const spy of spies) {
        const logged = JSON.stringify(spy.mock.calls);
        for (const secret of SECRETS) expect(logged).not.toContain(secret);
      }
    });
  });

  it('resolves key material by reference name at call time only', () => {
    const env = full();
    const config = loadBffConfig(env);
    const versions = resolveBffKeyVersions(config, env);
    expect(versions.map((v) => v.id)).toEqual(['v2', 'v1']);
    expect(versions[0].handleKey.toString('base64url')).toBe(HANDLE_SECRET);
    expect(versions[0].encryptionKey.toString('base64url')).toBe(ENC_SECRET);
    expect(versions[1].handleKey.toString('base64url')).toBe(OLD_HANDLE_SECRET);
    expect(versions[1].encryptionKey.toString('base64url')).toBe(
      OLD_ENC_SECRET,
    );
    expect(resolveBffKeyVersions(loadBffConfig({}), {})).toEqual([]);
    delete env.BFF_ENCRYPTION_KEY_V1;
    const thrown = (() => {
      try {
        resolveBffKeyVersions(config, env);
      } catch (error) {
        return error as BffConfigError;
      }
      throw new Error('expected throw');
    })();
    expect(thrown).toBeInstanceOf(BffConfigError);
    expect(thrown.variables).toEqual([
      'BFF_HANDLE_KEY_V1',
      'BFF_ENCRYPTION_KEY_V1',
    ]);
  });

  it('validateBffEnv rethrows non-config errors unchanged', () => {
    const boom = new TypeError('boom');
    const hostile = new Proxy(
      {},
      {
        get: () => {
          throw boom;
        },
      },
    );
    // Joi reports a throwing custom validator with type any.custom and the
    // original error; a BffConfigError would instead surface as our message.
    const result = Joi.any().custom(validateBffEnv).validate(hostile);
    expect(result.error?.details[0].type).toBe('any.custom');
    expect(result.error?.details[0].context?.error).toBe(boom);
  });

  describe('real app.module ConfigModule schema', () => {
    const APP_ENV: Env = {
      DATABASE_URL: 'placeholder',
      SUPABASE_URL: 'https://placeholder.invalid',
      EVENT_FEED_CURSOR_SECRET: 'placeholder',
      SUPABASE_SERVICE_ROLE_KEY: 'placeholder',
      ENCRYPTION_KEY: 'placeholder',
      FRONTEND_URL: 'https://placeholder.invalid',
    };
    let schema: Joi.ObjectSchema;
    let options: Joi.ValidationOptions;

    beforeAll(async () => {
      const spy = jest
        .spyOn(ConfigModule, 'forRoot')
        .mockImplementation(() => ({ module: ConfigModule }));
      await import('../app.module');
      const captured = spy.mock.calls
        .map((call) => call[0])
        .find((o) => o?.validationSchema);
      spy.mockRestore();
      schema = captured?.validationSchema as Joi.ObjectSchema;
      options = captured?.validationOptions as Joi.ValidationOptions;
    });

    const run = (extra: Env) =>
      schema.validate({ ...APP_ENV, ...extra }, options);

    it('boots with no BFF variables and writes no BFF default', () => {
      const result = run({});
      expect(result.error).toBeUndefined();
      expect(
        Object.keys(result.value).filter((n) => n.startsWith('BFF_')),
      ).toEqual([]);
    });

    it.each([
      ['BFF_ENABLED'],
      ['BFF_COOKIE_AUTH_DISABLED'],
      ['BFF_ACTIVE_KEY_VERSION'],
      ['BFF_KEY_VERSIONS'],
      [IDLE],
      [ABS],
    ])('boots with a blank %s while BFF is off', (name) => {
      expect(run({ [name]: '' }).error).toBeUndefined();
    });

    it('boots with every BFF variable blank', () => {
      const blank: Env = {};
      for (const name of Object.keys(bffEnvConfig)) blank[name] = '';
      expect(run(blank).error).toBeUndefined();
    });

    it('boots killed with blank key and lifetime variables', () => {
      expect(
        run({
          BFF_ENABLED: 'true',
          BFF_COOKIE_AUTH_DISABLED: 'true',
          BFF_KEY_VERSIONS: '',
          [IDLE]: '',
        }).error,
      ).toBeUndefined();
      expect(
        run({ BFF_ENABLED: 'true', BFF_COOKIE_AUTH_DISABLED: '1' }).error,
      ).toBeUndefined();
    });

    it('refuses an enabled, not-killed boot without lifetimes, naming variables only', () => {
      const message = run(without(IDLE)).error?.message;
      expect(message).toContain(IDLE);
      for (const secret of SECRETS) expect(message).not.toContain(secret);
      expect(run({ ...full(), [ABS]: '' }).error?.message).toContain(ABS);
    });

    it('accepts complete enabled configuration', () => {
      expect(run(full()).error).toBeUndefined();
    });
  });
});
