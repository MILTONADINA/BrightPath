import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Joi from 'joi';
import { ConfigModule } from '@nestjs/config';
import {
  BffConfigError,
  bffEnvConfig,
  loadBffConfig,
  resolveBffKeyVersions,
  validateBffEnv,
} from './bff-config.helper';
import { sign } from 'jsonwebtoken';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { verifyRequestBearer } from './supabase-token-verification.helper';

type Env = Record<string, string>;

const k = (byte: number) => Buffer.alloc(32, byte).toString('base64url');
const HANDLE_SECRET = k(1);
const ENC_SECRET = k(2);
const OLD_HANDLE_SECRET = k(3);
const OLD_ENC_SECRET = k(4);

const full = (): Env => ({
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_SESSION_ACTIVE_KEY_ID: 'v2',
  BFF_SESSION_KEYS: 'v2,v1',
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
    BFF_SESSION_ACTIVE_KEY_ID: ids[0],
    BFF_SESSION_KEYS: ids.join(','),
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
    for (const env of [
      {},
      { BFF_WEB_SESSION_ENABLED: '' },
      { BFF_WEB_SESSION_ENABLED: 'false' },
    ]) {
      expect(loadBffConfig(env)).toEqual(OFF);
    }
    // Garbage in dormant key/lifetime variables cannot break a disabled boot.
    expect(
      loadBffConfig({ [IDLE]: 'x', BFF_SESSION_KEYS: '!!' }).cookieAuthActive,
    ).toBe(false);
  });

  it('activates only with BFF_WEB_SESSION_ENABLED=true and complete material', () => {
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
      loadBffConfig({
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_COOKIE_AUTH_DISABLED: 'true',
      }),
    ).toEqual({ ...OFF, enabled: true, cookieAuthKilled: true });
    expect(
      loadBffConfig({
        BFF_WEB_SESSION_ENABLED: 'true',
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
    const error = failure({ BFF_WEB_SESSION_ENABLED: 'true' });
    expect(error.variables).toEqual([
      IDLE,
      ABS,
      'BFF_SESSION_ACTIVE_KEY_ID',
      'BFF_SESSION_KEYS',
    ]);
    expect(
      failure({
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_COOKIE_AUTH_DISABLED: 'false',
      }).variables,
    ).toEqual(error.variables);
  });

  it('kill switch alone engages containment while BFF is not enabled', () => {
    for (const enabled of [undefined, '', 'false']) {
      const env: Record<string, string | undefined> = {
        BFF_COOKIE_AUTH_DISABLED: 'true',
        BFF_WEB_SESSION_ENABLED: enabled,
      };
      expect(loadBffConfig(env)).toEqual({ ...OFF, cookieAuthKilled: true });
    }
  });

  it('this module has no path to Bearer validation: it imports only joi and the custody constants', () => {
    // Bearer behaviour is exercised by the supabase strategy specs; the config
    // module cannot touch it unless it imports an auth strategy or guard.
    const source = readFileSync(
      join(__dirname, 'bff-config.helper.ts'),
      'utf8',
    );
    const imports = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    expect(imports.sort()).toEqual(['./bff-session-crypto.helper', 'joi']);
  });

  describe('Bearer validation with the kill switch engaged', () => {
    const previous = { ...process.env };
    afterEach(() => {
      process.env = { ...previous };
    });
    it.each([['true'], ['1']])(
      'still verifies a valid Bearer and refuses a forged one (kill=%p)',
      async (kill) => {
        process.env.SUPABASE_URL = 'https://unit.supabase.co';
        process.env.SUPABASE_JWT_SECRET = 'unit-test-legacy-secret';
        process.env.BFF_WEB_SESSION_ENABLED = 'true';
        process.env.BFF_COOKIE_AUTH_DISABLED = kill;
        expect(loadBffConfig(process.env).cookieAuthActive).toBe(false);
        const claims = { sub: 'u1', role: 'authenticated' };
        const options = {
          audience: 'authenticated',
          issuer: 'https://unit.supabase.co/auth/v1',
          expiresIn: 300,
        };
        const good = sign(claims, 'unit-test-legacy-secret', options);
        const forged = sign(claims, 'some-other-secret', options);
        const request = (token: string) => ({
          headers: { authorization: `Bearer ${token}` },
        });
        const goodOutcome = await verifyRequestBearer(request(good));
        expect(goodOutcome.status).toBe('verified');
        await expect(verifyRequestBearer(request(forged))).resolves.toEqual({
          status: 'unverifiable',
        });
      },
    );
  });

  it('the kill switch is cookie-only: the config surface is a closed set with no Bearer control', () => {
    expect(Object.keys(loadBffConfig(full())).sort()).toEqual([
      'cookieAuthActive',
      'cookieAuthKilled',
      'enabled',
      'keys',
      'lifetime',
    ]);
    expect(Object.keys(bffEnvConfig).sort()).toEqual([
      'BFF_ABSOLUTE_TIMEOUT_SECONDS',
      'BFF_COOKIE_AUTH_DISABLED',
      'BFF_IDLE_TIMEOUT_SECONDS',
      'BFF_SESSION_ACTIVE_KEY_ID',
      'BFF_SESSION_KEYS',
      'BFF_WEB_SESSION_ENABLED',
    ]);
  });

  it.each<[string, string[]]>([
    [IDLE, [IDLE]],
    [ABS, [ABS]],
    ['BFF_SESSION_ACTIVE_KEY_ID', ['BFF_SESSION_ACTIVE_KEY_ID']],
    ['BFF_SESSION_KEYS', ['BFF_SESSION_KEYS', 'BFF_SESSION_ACTIVE_KEY_ID']],
    ['BFF_HANDLE_KEY_V2', ['BFF_HANDLE_KEY_V2']],
    ['BFF_ENCRYPTION_KEY_V2', ['BFF_ENCRYPTION_KEY_V2']],
    ['BFF_HANDLE_KEY_V1', ['BFF_HANDLE_KEY_V1']],
    ['BFF_ENCRYPTION_KEY_V1', ['BFF_ENCRYPTION_KEY_V1']],
  ])('fails closed when %s is missing while enabled', (name, variables) => {
    // Exactly the missing variable (and its dependants): no collateral names.
    expect(failure(without(name)).variables).toEqual(variables);
  });

  it.each<[string, Env, string[]]>([
    ['zero idle', { [IDLE]: '0' }, [IDLE]],
    ['idle with a leading non-digit', { [IDLE]: 'x1800' }, [IDLE]],
    ['idle with a leading space', { [IDLE]: ' 1800' }, [IDLE]],
    ['absolute with a leading space', { [ABS]: ' 43200' }, [ABS]],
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
      { BFF_SESSION_ACTIVE_KEY_ID: 'v9' },
      ['BFF_SESSION_KEYS', 'BFF_SESSION_ACTIVE_KEY_ID'],
    ],
    [
      'duplicate ids differing by case',
      { BFF_SESSION_KEYS: 'v2,V2' },
      ['BFF_SESSION_KEYS'],
    ],
    ['bad key id', { BFF_SESSION_KEYS: 'v2,v 1' }, ['BFF_SESSION_KEYS']],
    ['underscore key id', { BFF_SESSION_KEYS: 'v2,v_1' }, ['BFF_SESSION_KEYS']],
    ['empty list entry', { BFF_SESSION_KEYS: 'v2,,v1' }, ['BFF_SESSION_KEYS']],
    ['trailing comma', { BFF_SESSION_KEYS: 'v2,v1,' }, ['BFF_SESSION_KEYS']],
    ['short key', { BFF_HANDLE_KEY_V2: 'AAAA' }, ['BFF_HANDLE_KEY_V2']],
    [
      'padded key (rejected by the alphabet)',
      { BFF_HANDLE_KEY_V2: `${k(1)}=` },
      ['BFF_HANDLE_KEY_V2'],
    ],
    [
      'non-canonical key: right alphabet, right byte length, wrong trailing bits',
      { BFF_HANDLE_KEY_V2: `${k(1).slice(0, -1)}F` },
      ['BFF_HANDLE_KEY_V2'],
    ],
    [
      'over-long key (33 bytes)',
      { BFF_HANDLE_KEY_V2: Buffer.alloc(33, 1).toString('base64url') },
      ['BFF_HANDLE_KEY_V2'],
    ],
    [
      'repeated problem is reported once (idle below floor and above absolute)',
      { [IDLE]: '59', [ABS]: '30' },
      [IDLE, ABS],
    ],
    [
      'active key differing only by case (exact match required)',
      { BFF_SESSION_ACTIVE_KEY_ID: 'V2' },
      ['BFF_SESSION_KEYS', 'BFF_SESSION_ACTIVE_KEY_ID'],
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
      'V1 encryption reuses V2 encryption key',
      { BFF_ENCRYPTION_KEY_V1: ENC_SECRET },
      ['BFF_ENCRYPTION_KEY_V1'],
    ],
    [
      'V1 handle reuses V2 encryption key',
      { BFF_HANDLE_KEY_V1: ENC_SECRET },
      ['BFF_HANDLE_KEY_V1'],
    ],
    [
      'unrecognised enable flag',
      { BFF_WEB_SESSION_ENABLED: 'yes' },
      ['BFF_WEB_SESSION_ENABLED'],
    ],
    [
      'uppercase enable flag',
      { BFF_WEB_SESSION_ENABLED: 'TRUE' },
      ['BFF_WEB_SESSION_ENABLED'],
    ],
    [
      'whitespace enable flag',
      { BFF_WEB_SESSION_ENABLED: ' ' },
      ['BFF_WEB_SESSION_ENABLED'],
    ],
  ])('fails closed on %s', (_label, patch, variables) => {
    expect(failure({ ...full(), ...patch }).variables).toEqual(variables);
  });

  it.each([['1'], ['yes'], ['TRUE'], [' ']])(
    'an unrecognised enable flag %p refuses boot even with the kill switch on',
    (value) => {
      // Pinned (INV-SEC-035): the enable value is validated before, and
      // independently of, the kill switch. Containment is the kill value,
      // not a mistyped enable value.
      expect(
        failure({
          BFF_WEB_SESSION_ENABLED: value,
          BFF_COOKIE_AUTH_DISABLED: 'true',
        }).variables,
      ).toEqual(['BFF_WEB_SESSION_ENABLED']);
    },
  );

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
    expect(failure(nine).variables).toEqual(['BFF_SESSION_KEYS']);
    const id32 = 'x'.repeat(32);
    expect(loadBffConfig(manyVersions([id32, 'b'])).keys?.activeKeyId).toBe(
      id32,
    );
    expect(failure(manyVersions(['x'.repeat(33), 'b'])).variables).toEqual([
      'BFF_SESSION_KEYS',
    ]);
  });

  it('rejects a/A as one id (their key references would collide)', () => {
    const env = { ...manyVersions(['a', 'b']), BFF_SESSION_KEYS: 'a,A' };
    expect(failure(env).variables).toEqual(['BFF_SESSION_KEYS']);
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

  it('env names match the owner-decision record', () => {
    const record = readFileSync(
      join(
        __dirname,
        '../../../docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md',
      ),
      'utf8',
    );
    for (const name of [
      'BFF_WEB_SESSION_ENABLED',
      'BFF_SESSION_KEYS',
      'BFF_SESSION_ACTIVE_KEY_ID',
    ]) {
      expect(record).toContain(name);
      expect(Object.keys(bffEnvConfig)).toContain(name);
    }
  });

  it('accepts keys whose base64url contains - and _ and rejects 31 bytes', () => {
    const dash = Buffer.alloc(32, 0xfb).toString('base64url');
    const under = Buffer.alloc(32, 0xff).toString('base64url');
    expect(dash).toContain('-');
    expect(under).toContain('_');
    const env = {
      ...full(),
      BFF_HANDLE_KEY_V2: dash,
      BFF_ENCRYPTION_KEY_V2: under,
    };
    const config = loadBffConfig(env);
    expect(config.cookieAuthActive).toBe(true);
    const resolved = resolveBffKeyVersions(config, env);
    expect(resolved[0].handleKey.equals(Buffer.alloc(32, 0xfb))).toBe(true);
    expect(resolved[0].encryptionKey.equals(Buffer.alloc(32, 0xff))).toBe(true);
  });

  it.each([
    'BFF_HANDLE_KEY_V2',
    'BFF_ENCRYPTION_KEY_V2',
    'BFF_HANDLE_KEY_V1',
    'BFF_ENCRYPTION_KEY_V1',
  ])('rejects 31-byte and 33-byte keys in slot %s', (slot) => {
    for (const size of [31, 33]) {
      const key = Buffer.alloc(size, 7).toString('base64url');
      expect(failure({ ...full(), [slot]: key }).variables).toEqual([slot]);
    }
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
        // Joi's ValidationError echoes the whole input in _original and
        // details[].context.value (Joi-inherent, cannot be removed here), so
        // assert on every projection that can leave the process: @nestjs/config
        // throws `Config validation error: ${error.message}` only
        // (node_modules/@nestjs/config/dist/config.module.js:96).
        `Config validation error: ${joiResult.error?.message}`,
        JSON.stringify(joiResult.error?.details.map((d) => d.message)),
        JSON.stringify(joiResult.error?.details.map((d) => d.type)),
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
    for (const inactive of [
      {},
      { ...full(), BFF_COOKIE_AUTH_DISABLED: 'true' },
    ]) {
      let inactiveError: unknown;
      try {
        resolveBffKeyVersions(loadBffConfig(inactive), inactive);
      } catch (error) {
        inactiveError = error;
      }
      expect(inactiveError).toBeInstanceOf(BffConfigError);
      expect((inactiveError as BffConfigError).variables).toEqual([
        'BFF_WEB_SESSION_ENABLED',
        'BFF_COOKIE_AUTH_DISABLED',
      ]);
    }
    const brokenHandle = { ...env, BFF_HANDLE_KEY_V2: 'short' };
    for (const broken of [without('BFF_HANDLE_KEY_V2'), brokenHandle]) {
      expect(() => resolveBffKeyVersions(config, broken)).toThrow(
        'Invalid BFF configuration: BFF_HANDLE_KEY_V2, BFF_ENCRYPTION_KEY_V2',
      );
    }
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

  it('an unlisted active key reports only the list variables, not key refs', () => {
    const env = {
      ...without('BFF_HANDLE_KEY_V1'),
      BFF_SESSION_ACTIVE_KEY_ID: 'v9',
    };
    expect(failure(env).variables).toEqual([
      'BFF_SESSION_KEYS',
      'BFF_SESSION_ACTIVE_KEY_ID',
    ]);
  });

  it('validateBffEnv returns the very environment it was given', () => {
    const env = { ...full(), UNRELATED: 'kept' };
    const result = Joi.any().custom(validateBffEnv).validate(env);
    expect(result.error).toBeUndefined();
    expect(result.value).toBe(env);
    expect(result.value.UNRELATED).toBe('kept');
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
      let captured: Parameters<typeof ConfigModule.forRoot>[0];
      try {
        await import('../app.module');
        captured = spy.mock.calls
          .map((call) => call[0])
          .find((o) => o?.validationSchema);
      } finally {
        spy.mockRestore();
      }
      schema = captured?.validationSchema as Joi.ObjectSchema;
      options = captured?.validationOptions as Joi.ValidationOptions;
    });

    const run = (extra: Env) =>
      schema.validate({ ...APP_ENV, ...extra }, options);

    it('registers the six BFF variables in the app schema', () => {
      expect(
        Object.keys(schema.describe().keys)
          .filter((n) => n.startsWith('BFF_'))
          .sort(),
      ).toEqual(Object.keys(bffEnvConfig).sort());
      expect(Object.keys(bffEnvConfig)).toHaveLength(6);
    });

    it('boots with no BFF variables and writes no BFF default', () => {
      const result = run({});
      expect(result.error).toBeUndefined();
      expect(
        Object.keys(result.value).filter((n) => n.startsWith('BFF_')),
      ).toEqual([]);
    });

    it.each([
      ['BFF_WEB_SESSION_ENABLED'],
      ['BFF_COOKIE_AUTH_DISABLED'],
      ['BFF_SESSION_ACTIVE_KEY_ID'],
      ['BFF_SESSION_KEYS'],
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
          BFF_WEB_SESSION_ENABLED: 'true',
          BFF_COOKIE_AUTH_DISABLED: 'true',
          BFF_SESSION_KEYS: '',
          [IDLE]: '',
        }).error,
      ).toBeUndefined();
      expect(
        run({ BFF_WEB_SESSION_ENABLED: 'true', BFF_COOKIE_AUTH_DISABLED: '1' })
          .error,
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
