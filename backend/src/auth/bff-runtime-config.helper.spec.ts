import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BFF_ENV,
  isBffWebSessionEnabled,
  loadBffRuntimeConfig,
} from './bff-runtime-config.helper';

const handleKey = Buffer.alloc(32, 1).toString('base64url');
const encryptionKey = Buffer.alloc(32, 2).toString('base64url');
const secondHandle = Buffer.alloc(32, 3).toString('base64url');
const secondEncryption = Buffer.alloc(32, 4).toString('base64url');
const valid = (): Record<string, string> => ({
  [BFF_ENV.enabled]: 'true',
  [BFF_ENV.portalOrigin]: 'https://portal.brightpath.example',
  [BFF_ENV.providerUrl]: 'https://identity.brightpath.example/',
  [BFF_ENV.providerApiKey]: 'isolated-publishable-key',
  [BFF_ENV.providerTimeoutMs]: '5000',
  [BFF_ENV.activeKeyId]: 'k2',
  [BFF_ENV.keys]: `k1:${handleKey}:${encryptionKey},k2:${secondHandle}:${secondEncryption}`,
  [BFF_ENV.idleSeconds]: '900',
  [BFF_ENV.absoluteSeconds]: '43200',
  [BFF_ENV.loginAttemptSeconds]: '60',
  [BFF_ENV.refreshAttemptSeconds]: '30',
});

describe('BFF server-owned runtime configuration', () => {
  it('is disabled unless the flag is exactly true, even with valid values', () => {
    expect(loadBffRuntimeConfig({})).toBeNull();
    for (const flag of ['1', 'TRUE', 'yes', ' true', 'false']) {
      const env = { ...valid(), [BFF_ENV.enabled]: flag };
      expect(isBffWebSessionEnabled(env)).toBe(false);
      expect(loadBffRuntimeConfig(env)).toBeNull();
    }
  });

  it('loads bounded, frozen configuration without defaults', () => {
    const config = loadBffRuntimeConfig(valid())!;
    expect(config).toEqual({
      portalOrigin: 'https://portal.brightpath.example',
      provider: {
        origin: 'https://identity.brightpath.example',
        apiKey: 'isolated-publishable-key',
        timeoutMs: 5000,
      },
      keys: {
        activeKeyId: 'k2',
        versions: [
          {
            id: 'k1',
            handleKey: Buffer.alloc(32, 1),
            encryptionKey: Buffer.alloc(32, 2),
          },
          {
            id: 'k2',
            handleKey: Buffer.alloc(32, 3),
            encryptionKey: Buffer.alloc(32, 4),
          },
        ],
      },
      lifetimes: {
        idleMs: 900000,
        absoluteMs: 43200000,
        loginAttemptMs: 60000,
        refreshAttemptMs: 30000,
      },
      cookieMaxAgeSeconds: 43200,
    });
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.lifetimes)).toBe(true);
    expect(Object.isFrozen(config.keys.versions)).toBe(true);
    expect(Object.isFrozen(config.provider)).toBe(true);
  });

  it.each([
    [BFF_ENV.portalOrigin, undefined],
    [BFF_ENV.portalOrigin, 'http://portal.brightpath.example'],
    [BFF_ENV.portalOrigin, 'https://portal.brightpath.example/app'],
    [BFF_ENV.portalOrigin, 'https://user:pw@portal.brightpath.example'],
    [BFF_ENV.portalOrigin, 'https://*.vercel.app'],
    [BFF_ENV.portalOrigin, 'not a url'],
    [BFF_ENV.portalOrigin, 'not-a-url'],
    [BFF_ENV.providerUrl, undefined],
    [BFF_ENV.providerUrl, 'https://identity.brightpath.example/auth/v1'],
    [BFF_ENV.providerApiKey, undefined],
    [BFF_ENV.providerApiKey, ''],
    [BFF_ENV.providerApiKey, 'key with space'],
    [BFF_ENV.providerApiKey, 'x'.repeat(16 * 1024 + 1)],
    [BFF_ENV.providerTimeoutMs, '0'],
    [BFF_ENV.providerTimeoutMs, '30001'],
    [BFF_ENV.providerTimeoutMs, '5e3'],
    [BFF_ENV.providerTimeoutMs, '-5'],
    [BFF_ENV.providerTimeoutMs, ' 5000'],
    [BFF_ENV.idleSeconds, '0'],
    [BFF_ENV.idleSeconds, '43201'],
    [BFF_ENV.absoluteSeconds, String(90 * 24 * 3600 + 1)],
    [BFF_ENV.absoluteSeconds, undefined],
    [BFF_ENV.loginAttemptSeconds, '601'],
    [BFF_ENV.refreshAttemptSeconds, '901'],
    [BFF_ENV.refreshAttemptSeconds, '0'],
    [BFF_ENV.activeKeyId, 'k9'],
    [BFF_ENV.activeKeyId, undefined],
    [BFF_ENV.keys, undefined],
    [BFF_ENV.keys, `k1:${handleKey}`],
    [BFF_ENV.keys, `k1:${handleKey}:${handleKey}`],
    [
      BFF_ENV.keys,
      `k1:${handleKey}:${encryptionKey},k1:${secondHandle}:${secondEncryption}`,
    ],
    [BFF_ENV.keys, `bad id:${handleKey}:${encryptionKey}`],
    [BFF_ENV.keys, `k2:${handleKey.slice(1)}:${encryptionKey}`],
    [BFF_ENV.keys, `k2:${handleKey}:${encryptionKey}=`],
    [
      BFF_ENV.keys,
      `k2:${Buffer.alloc(33, 1).toString('base64url')}:${encryptionKey}`,
    ],
    [BFF_ENV.keys, `k2:${handleKey.replace(/A/g, '+')}:${encryptionKey}`],
  ])('refuses an enabled runtime when %s is invalid (%#)', (name, value) => {
    const env = valid();
    if (value === undefined) delete env[name];
    else env[name] = value;
    expect(() => loadBffRuntimeConfig(env)).toThrow(
      `Invalid BFF web session configuration: ${name}`,
    );
  });

  it('refuses more than eight key versions', () => {
    const env = valid();
    env[BFF_ENV.keys] = Array.from({ length: 9 }, (_, i) => {
      const a = Buffer.alloc(32, 10 + i).toString('base64url');
      const b = Buffer.alloc(32, 50 + i).toString('base64url');
      return `k${i}:${a}:${b}`;
    }).join(',');
    env[BFF_ENV.activeKeyId] = 'k0';
    expect(() => loadBffRuntimeConfig(env)).toThrow(BFF_ENV.keys);
  });

  it('never places a configured value into a refusal message', () => {
    const env = valid();
    env[BFF_ENV.providerApiKey] = 'secret canary value';
    let message = '';
    try {
      loadBffRuntimeConfig(env);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain(BFF_ENV.providerApiKey);
    expect(message).not.toContain('canary');
  });

  it('documents every variable in backend/.env.example without enabling the runtime or carrying key material', () => {
    const example = readFileSync(
      resolve(__dirname, '../../.env.example'),
      'utf8',
    );
    for (const name of Object.values(BFF_ENV))
      expect(example).toMatch(new RegExp(`^(# )?${name}=`, 'm'));
    const assigned = Object.fromEntries(
      example
        .split('\n')
        .filter((line) => /^[A-Z][A-Z0-9_]*=/.test(line))
        .map((line) => [
          line.slice(0, line.indexOf('=')),
          line.slice(line.indexOf('=') + 1),
        ]),
    );
    expect(assigned[BFF_ENV.enabled]).toBe('false');
    expect(isBffWebSessionEnabled(assigned)).toBe(false);
    expect(loadBffRuntimeConfig(assigned)).toBeNull();
    // A 32-byte key is 43 unpadded base64url characters: none may be shipped.
    expect(example).not.toMatch(/[A-Za-z0-9_-]{43}/);
  });
});
