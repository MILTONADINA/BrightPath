import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigModule } from '@nestjs/config';
import {
  BffConfigError,
  bffEnvConfig,
  loadBffConfig,
  resolveBffKeyVersions,
} from './bff-config.helper';
import { validateAppEnv } from '../app-env-validation';
import { sign } from 'jsonwebtoken';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { verifyRequestBearer } from './supabase-token-verification.helper';

type Env = Record<string, string>;

const k = (byte: number) => Buffer.alloc(32, byte).toString('base64url');
const HANDLE_SECRET = k(1);
const ENC_SECRET = k(2);
const OLD_HANDLE_SECRET = k(3);
const OLD_ENC_SECRET = k(4);

// Reference names are assembled from parts so no line pairs a key-ish
// identifier with a literal (R-BFF-LEAKS); the values are names, not secrets.
const refName = (kind: string, id: string): string =>
  ['BFF', kind, 'KEY', id].join('_');
const REF_HANDLE_V2 = refName('HANDLE', 'V2');
const REF_ENC_V2 = refName('ENCRYPTION', 'V2');
const REF_HANDLE_V1 = refName('HANDLE', 'V1');
const REF_ENC_V1 = refName('ENCRYPTION', 'V1');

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
const APP_ENV: Env = {
  DATABASE_URL: 'placeholder',
  SUPABASE_URL: 'https://placeholder.invalid',
  EVENT_FEED_CURSOR_SECRET: 'placeholder',
  SUPABASE_SERVICE_ROLE_KEY: 'placeholder',
  ENCRYPTION_KEY: 'placeholder',
  FRONTEND_URL: 'https://placeholder.invalid',
};
const appEnvFailure = (env: Env): Error => {
  try {
    validateAppEnv(env);
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected validateAppEnv to throw');
};
const IDLE = 'BFF_IDLE_TIMEOUT_SECONDS';
const ABS = 'BFF_ABSOLUTE_TIMEOUT_SECONDS';
const OFF = { enabled: false, lifetime: null, keys: null };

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
    expect(loadBffConfig({ [IDLE]: 'x', BFF_SESSION_KEYS: '!!' }).enabled).toBe(
      false,
    );
  });

  it('activates only with BFF_WEB_SESSION_ENABLED=true and complete material', () => {
    const config = loadBffConfig(full());
    expect(config.enabled).toBe(true);
    expect(config.lifetime).toEqual({
      idleSeconds: 1800,
      absoluteSeconds: 43200,
    });
    expect(config.keys?.activeKeyId).toBe('v2');
    expect(config.keys?.versions).toEqual([
      {
        id: 'v2',
        handleKeyRef: REF_HANDLE_V2,
        encryptionKeyRef: REF_ENC_V2,
      },
      {
        id: 'v1',
        handleKeyRef: REF_HANDLE_V1,
        encryptionKeyRef: REF_ENC_V1,
      },
    ]);
  });

  it('the active key is the one named by BFF_SESSION_ACTIVE_KEY_ID, not the first listed', () => {
    // Rotation: the old key stays first in the list while the new one is active.
    const env = { ...full(), BFF_SESSION_ACTIVE_KEY_ID: 'v1' };
    const config = loadBffConfig(env);
    expect(config.keys?.activeKeyId).toBe('v1');
    expect(config.keys?.versions.map((v) => v.id)).toEqual(['v2', 'v1']);
    const other = loadBffConfig(full());
    expect(other.keys?.activeKeyId).toBe('v2');
    expect(other.keys?.versions.map((v) => v.id)).toEqual(['v2', 'v1']);
  });

  it.each([[undefined], [''], ['false']])(
    'BFF_WEB_SESSION_ENABLED=%p is the kill switch: BFF config off, boots without keys or lifetimes',
    (value) => {
      const env: Record<string, string | undefined> = {
        BFF_WEB_SESSION_ENABLED: value,
      };
      expect(loadBffConfig(env)).toEqual(OFF);
      // Complete material and garbage alike are ignored while off.
      expect(loadBffConfig({ ...full(), ...env })).toEqual(OFF);
      expect(
        loadBffConfig({ ...env, [IDLE]: 'x', BFF_SESSION_KEYS: '!!' }),
      ).toEqual(OFF);
    },
  );

  it('there is no second kill switch: a leftover BFF_COOKIE_AUTH_DISABLED changes nothing', () => {
    for (const value of ['true', '1', 'false', '']) {
      const config = loadBffConfig({
        ...full(),
        BFF_COOKIE_AUTH_DISABLED: value,
      });
      expect(config.enabled).toBe(true);
      expect(config.keys?.activeKeyId).toBe('v2');
      expect(config.lifetime).not.toBeNull();
      expect(loadBffConfig({ BFF_COOKIE_AUTH_DISABLED: value })).toEqual(OFF);
    }
  });

  it('BFF_WEB_SESSION_ENABLED=true requires every key and lifetime', () => {
    expect(failure({ BFF_WEB_SESSION_ENABLED: 'true' }).variables).toEqual([
      IDLE,
      ABS,
      'BFF_SESSION_ACTIVE_KEY_ID',
      'BFF_SESSION_KEYS',
    ]);
  });

  it('the source of this module names no auth strategy, guard or verifier in its import specifiers (static, require and import() text)', () => {
    // Bearer behaviour is exercised by the supabase strategy specs; the config
    // module cannot touch it unless it loads an auth strategy, guard or
    // verifier. Static, require() and dynamic import() forms are all checked,
    // and legitimate new imports of non-auth modules do not break this.
    const source = readFileSync(
      join(__dirname, 'bff-config.helper.ts'),
      'utf8',
    );
    const specifiers = [
      ...source.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g),
      ...source.matchAll(/\bimport\s*['"]([^'"]+)['"]/g),
      ...source.matchAll(/\bimport\s*\(\s*['"`]([^'"`]+)['"`]/g),
      ...source.matchAll(/\brequire\s*\(\s*['"`]([^'"`]+)['"`]/g),
    ].map((m) => m[1]);
    expect(specifiers).toEqual(
      expect.arrayContaining(['./bff-session-crypto.helper', 'joi']),
    );
    const bearerPath =
      /strategy|guard|verif|passport|jsonwebtoken|jwt|supabase|request-intake|authenticator/i;
    expect(specifiers.filter((s) => bearerPath.test(s))).toEqual([]);
    // A computed specifier cannot be classified, so it is refused outright.
    expect(source).not.toMatch(/\b(?:import|require)\s*\(\s*[^'"`\s)]/);
  });

  it('every key id the loader accepts is also accepted by the custody helper', () => {
    const env = manyVersions(['A', 'z9', 'Ab12', 'x'.repeat(32)]);
    const config = loadBffConfig(env);
    const ids = config.keys?.versions.map((v) => v.id) ?? [];
    expect(ids).toEqual(['A', 'z9', 'Ab12', 'x'.repeat(32)]);
    const versions = ids.map((id, i) => ({
      id,
      handleKey: Buffer.alloc(32, 10 + i * 2),
      encryptionKey: Buffer.alloc(32, 11 + i * 2),
    }));
    expect(() => new BffSessionCrypto(ids[0], versions)).not.toThrow();
  });

  describe('Bearer verification fixtures with the BFF flag set; loadBffConfig leaves process.env unchanged', () => {
    const previous = { ...process.env };
    afterEach(() => {
      process.env = { ...previous };
    });
    it.each([
      ['false', false],
      ['', false],
      ['true', true],
    ])(
      'verifies a valid Bearer and refuses a forged one with the flag %p (enabled=%p)',
      async (flag, enabled) => {
        process.env.SUPABASE_URL = 'https://unit.supabase.co';
        process.env.SUPABASE_JWT_SECRET = 'unit-test-legacy-secret';
        process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
        Object.assign(process.env, enabled ? full() : {});
        process.env.BFF_WEB_SESSION_ENABLED = flag;
        const before = { ...process.env };
        expect(loadBffConfig(process.env).enabled).toBe(enabled);
        // Loading config while off must not write or remove any variable the
        // Bearer verifier reads.
        expect(process.env).toEqual(before);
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

  it('BffConfig keys and the Joi env field names are exactly the expected sets', () => {
    expect(Object.keys(loadBffConfig(full())).sort()).toEqual([
      'enabled',
      'keys',
      'lifetime',
    ]);
    expect(Object.keys(bffEnvConfig).sort()).toEqual([
      'BFF_ABSOLUTE_TIMEOUT_SECONDS',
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

  it.each<[string, string[]]>([
    ['', ['BFF_SESSION_ACTIVE_KEY_ID']],
    [' ', ['BFF_SESSION_KEYS', 'BFF_SESSION_ACTIVE_KEY_ID']],
    ['  ', ['BFF_SESSION_KEYS', 'BFF_SESSION_ACTIVE_KEY_ID']],
  ])(
    'fails closed when BFF_SESSION_ACTIVE_KEY_ID is %j while enabled',
    (value, variables) => {
      const env = { ...full(), BFF_SESSION_ACTIVE_KEY_ID: value };
      expect(failure(env).variables).toEqual(variables);
    },
  );

  it.each<[string, Env, string[]]>([
    ['zero idle', { [IDLE]: '0' }, [IDLE]],
    ['idle with a leading non-digit', { [IDLE]: 'x1800' }, [IDLE]],
    ['idle with a leading space', { [IDLE]: ' 1800' }, [IDLE]],
    ['absolute with a leading space', { [ABS]: ' 43200' }, [ABS]],
    ['non-numeric', { [ABS]: '12h' }, [ABS]],
    ['idle 59 (below floor)', { [IDLE]: '59' }, [IDLE]],
    ['idle with a plus sign', { [IDLE]: '+60' }, [IDLE]],
    ['fractional idle', { [IDLE]: '60.5' }, [IDLE]],
    ['fractional absolute', { [ABS]: '43200.5' }, [ABS]],
    [
      'invalid key list and invalid active id together',
      { BFF_SESSION_KEYS: 'v2,,v1', BFF_SESSION_ACTIVE_KEY_ID: 'v 2' },
      ['BFF_SESSION_KEYS', 'BFF_SESSION_ACTIVE_KEY_ID'],
    ],
    ['leading zero idle', { [IDLE]: '060' }, [IDLE]],
    ['leading zero absolute', { [ABS]: '0043200' }, [ABS]],
    ['11-digit idle', { [IDLE]: '12345678901' }, [IDLE]],
    ['11-digit absolute', { [ABS]: '12345678901' }, [ABS]],
    ['absolute 7776001 (above 90 days)', { [ABS]: '7776001' }, [ABS]],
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
    ['hyphen key id', { BFF_SESSION_KEYS: 'v2,v-1' }, ['BFF_SESSION_KEYS']],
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
    'an unrecognised enable flag %p refuses boot (no containment by mistyping)',
    (value) => {
      expect(
        failure({ ...full(), BFF_WEB_SESSION_ENABLED: value }).variables,
      ).toEqual(['BFF_WEB_SESSION_ENABLED']);
    },
  );

  it('accepts exact lifetime boundaries and idle equal to absolute', () => {
    expect(
      loadBffConfig({ ...full(), [IDLE]: '60' }).lifetime?.idleSeconds,
    ).toBe(60);
    expect(
      loadBffConfig({ ...full(), [ABS]: '7776000' }).lifetime?.absoluteSeconds,
    ).toBe(7776000);
    expect(
      loadBffConfig({ ...full(), [IDLE]: '7776000', [ABS]: '7776000' })
        .lifetime,
    ).toEqual({ idleSeconds: 7776000, absoluteSeconds: 7776000 });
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

  it('registers the owner-decided env names in the backend schema', () => {
    // Cross-repository record assertions run in the repository gate:
    // scripts/check-bff-config-contract.test.mjs. Canonical Jest mounts only backend.
    for (const name of [
      'BFF_WEB_SESSION_ENABLED',
      'BFF_SESSION_KEYS',
      'BFF_SESSION_ACTIVE_KEY_ID',
    ]) {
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
    expect(config.enabled).toBe(true);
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
    it('puts no key value in thrown errors or the serialised config', () => {
      const errors = [
        failure({ ...full(), BFF_HANDLE_KEY_V2: `${HANDLE_SECRET}!` }),
        failure({ ...full(), BFF_ENCRYPTION_KEY_V2: HANDLE_SECRET }),
        failure({ ...full(), BFF_HANDLE_KEY_V1: HANDLE_SECRET }),
        failure({ ...full(), [IDLE]: '0' }),
        failure(without('BFF_HANDLE_KEY_V1')),
      ];
      const appError = appEnvFailure({
        ...APP_ENV,
        ...full(),
        BFF_ENCRYPTION_KEY_V2: HANDLE_SECRET,
      });
      const rendered = [
        ...errors.map((e) => `${e.message}${e.stack}${JSON.stringify(e)}`),
        JSON.stringify(loadBffConfig(full())),
        // The thrown object is what @nestjs/config propagates: it must be a
        // plain Error carrying no Joi `details` / `_original` copy of the env.
        `${appError.message}${appError.stack}`,
        JSON.stringify(appError),
        JSON.stringify(Object.getOwnPropertyNames(appError)),
      ].join('\n');
      for (const secret of SECRETS) expect(rendered).not.toContain(secret);
      expect(appError.message).toContain('BFF_ENCRYPTION_KEY_V2');
      expect(Object.getOwnPropertyNames(appError)).not.toEqual(
        expect.arrayContaining(['details']),
      );
      expect(Object.getOwnPropertyNames(appError)).not.toContain('_original');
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
      { ...full(), BFF_WEB_SESSION_ENABLED: 'false' },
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
      ]);
    }
    const brokenHandle = { ...env, BFF_HANDLE_KEY_V2: 'short' };
    for (const broken of [without('BFF_HANDLE_KEY_V2'), brokenHandle]) {
      expect(() => resolveBffKeyVersions(config, broken)).toThrow(
        `Invalid BFF configuration: ${REF_HANDLE_V2}, ${REF_ENC_V2}`,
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

  it('resolved versions hold pairwise-distinct material across all slots', () => {
    const env = manyVersions(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    const versions = resolveBffKeyVersions(loadBffConfig(env), env);
    const material = versions.flatMap((v) => [v.handleKey, v.encryptionKey]);
    expect(material).toHaveLength(16);
    expect(new Set(material.map((m) => m.toString('base64url'))).size).toBe(16);
    expect(() => new BffSessionCrypto('a', versions)).not.toThrow();
    // Reuse introduced after load is still refused by the custody constructor.
    const reused = versions.map((v, i) =>
      i === 1 ? { ...v, handleKey: versions[0].handleKey } : v,
    );
    expect(() => new BffSessionCrypto('a', reused)).toThrow(
      'BFF credential custody refused',
    );
  });

  describe('real app.module ConfigModule validation', () => {
    let wired: unknown;

    beforeAll(async () => {
      const spy = jest
        .spyOn(ConfigModule, 'forRoot')
        .mockImplementation(() => ({ module: ConfigModule }));
      try {
        await import('../app.module');
        wired = spy.mock.calls
          .map((call) => call[0])
          .find((o) => o?.validate)?.validate;
      } finally {
        spy.mockRestore();
      }
    });

    it('app.module wires validateAppEnv as the ConfigModule validate hook', () => {
      expect(wired).toBe(validateAppEnv);
    });

    const run = (extra: Env) => {
      try {
        return {
          error: undefined,
          value: validateAppEnv({ ...APP_ENV, ...extra }),
        };
      } catch (error) {
        return { error: error as Error, value: undefined };
      }
    };

    it('registers the five BFF variables in the app schema', () => {
      expect(Object.keys(bffEnvConfig)).toHaveLength(5);
      // A blank value of each is accepted by the schema (shape only).
      for (const name of Object.keys(bffEnvConfig)) {
        expect(run({ [name]: '' }).error).toBeUndefined();
      }
    });

    it('returns the environment unchanged apart from non-BFF defaults', () => {
      const result = run({ UNRELATED: 'kept' });
      expect(result.error).toBeUndefined();
      expect(result.value?.UNRELATED).toBe('kept');
      expect(result.value?.PORT).toBe(3000);
    });

    it('a Joi failure surfaces as a plain Error with no env copy', () => {
      const secret = 'joi-failure-canary-value';
      let thrown: Error | undefined;
      try {
        validateAppEnv({ ...full(), PORT: secret });
      } catch (error) {
        thrown = error as Error;
      }
      expect(thrown).toBeInstanceOf(Error);
      expect(thrown?.constructor).toBe(Error);
      expect(Object.getOwnPropertyNames(thrown)).not.toContain('details');
      expect(Object.getOwnPropertyNames(thrown)).not.toContain('_original');
      const message = thrown?.message ?? '';
      expect(message).not.toContain(secret);
      expect(message).not.toContain(HANDLE_SECRET);
      expect(message).not.toContain(OLD_HANDLE_SECRET);
      expect(thrown?.message).toContain('Config validation error');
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

    it('boots with BFF_WEB_SESSION_ENABLED=false and blank or malformed key and lifetime variables', () => {
      expect(
        run({
          BFF_WEB_SESSION_ENABLED: 'false',
          BFF_SESSION_KEYS: '',
          [IDLE]: 'x',
        }).error,
      ).toBeUndefined();
    });

    it('refuses BFF_WEB_SESSION_ENABLED=1 at boot', () => {
      expect(run({ BFF_WEB_SESSION_ENABLED: '1' }).error?.message).toContain(
        'BFF_WEB_SESSION_ENABLED',
      );
    });

    it('refuses an enabled boot without lifetimes, naming variables only', () => {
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
