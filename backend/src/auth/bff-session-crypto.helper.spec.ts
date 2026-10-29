import { createCipheriv, createHmac, randomBytes } from 'node:crypto';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
  type BffKeyVersion,
  type BffProviderCredentials,
} from './bff-session-crypto.helper';
import { double } from '../../test/support/test-double';

const key = (id = 'k1'): BffKeyVersion => ({
  id,
  handleKey: randomBytes(32),
  encryptionKey: randomBytes(32),
});
const binding: BffCredentialBinding = {
  sessionId: '10000000-0000-4000-8000-000000000001',
  userId: '20000000-0000-4000-8000-000000000001',
  scope: 'tenant',
  tenantId: '30000000-0000-4000-8000-000000000001',
  generation: 0,
};
const tokens = {
  accessToken: 'access-token-canary',
  refreshToken: 'refresh-token-canary',
};
const refused = 'BFF credential custody refused';

describe('ADR-005 BFF credential custody', () => {
  const first = key();
  const second = key('k2');
  const crypto = new BffSessionCrypto(first.id, [first]);

  it('creates opaque random handles and only a keyed, purpose-bound digest', () => {
    const one = crypto.createHandle();
    const two = crypto.createHandle();
    expect(one.handle).toMatch(/^k1\.[A-Za-z0-9_-]{43}$/);
    expect(two.handle).not.toBe(one.handle);
    expect(one.digest).not.toContain(one.handle.split('.')[1]);
    const expected = createHmac('sha256', first.handleKey)
      .update('brightpath-bff-handle-v1\0k1\0')
      .update(Buffer.from(one.handle.split('.')[1], 'base64url'))
      .digest('hex');
    expect(one.digest).toBe(`k1.${expected}`);
    expect(
      new BffSessionCrypto(first.id, [first]).digestHandle(one.handle),
    ).toBe(one.digest);
    expect(() => crypto.digestHandle(one.digest)).toThrow(refused);
    expect(
      new BffSessionCrypto('k1', [key()]).digestHandle(one.handle),
    ).not.toBe(one.digest);
  });

  it('uses fresh nonces and decrypts only with the same bound identity and generation', () => {
    const one = crypto.encrypt(tokens, binding);
    const two = crypto.encrypt(tokens, binding);
    expect(one).not.toBe(two);
    expect(one.split('.')[2]).not.toBe(two.split('.')[2]);
    expect(one).not.toContain(tokens.accessToken);
    expect(one).not.toContain(tokens.refreshToken);
    expect(
      new BffSessionCrypto(first.id, [first]).decrypt(one, binding),
    ).toEqual(tokens);
    for (const changed of [
      { sessionId: '10000000-0000-4000-8000-000000000002' },
      { userId: '20000000-0000-4000-8000-000000000002' },
      { tenantId: '30000000-0000-4000-8000-000000000002' },
      { generation: 1 },
      { scope: 'identity' as const, tenantId: null },
    ])
      expect(() => crypto.decrypt(one, { ...binding, ...changed })).toThrow(
        refused,
      );
    const identity = { ...binding, scope: 'identity' as const, tenantId: null };
    expect(crypto.decrypt(crypto.encrypt(tokens, identity), identity)).toEqual(
      tokens,
    );
  });

  it('supports explicit read-old/write-new overlap and fails closed after retirement', () => {
    const previous = crypto.encrypt(tokens, binding);
    const oldHandle = crypto.createHandle();
    const overlap = new BffSessionCrypto('k2', [first, second]);
    expect(overlap.decrypt(previous, binding)).toEqual(tokens);
    expect(overlap.digestHandle(oldHandle.handle)).toBe(oldHandle.digest);
    expect(overlap.encrypt(tokens, binding)).toMatch(/^v1\.k2\./);
    expect(overlap.createHandle().handle).toMatch(/^k2\./);
    const retired = new BffSessionCrypto('k2', [second]);
    expect(() => retired.decrypt(previous, binding)).toThrow(refused);
    expect(() => retired.digestHandle(oldHandle.handle)).toThrow(refused);
  });

  it('copies configured keys so caller mutation cannot change custody', () => {
    const original = key();
    const copy = new BffSessionCrypto('k1', [original]);
    const envelope = copy.encrypt(tokens, binding);
    const handle = copy.createHandle();
    original.encryptionKey.fill(0);
    original.handleKey.fill(0);
    expect(copy.decrypt(envelope, binding)).toEqual(tokens);
    expect(copy.digestHandle(handle.handle)).toBe(handle.digest);
    expect(JSON.stringify(copy)).not.toContain(
      original.encryptionKey.toString('hex'),
    );
  });

  it.each([
    '',
    'unknown.' + 'A'.repeat(43),
    'k1.A',
    'k1.' + 'A'.repeat(44),
    'k1.' + 'A'.repeat(42) + 'B',
    'k1.' + 'A'.repeat(43) + '=',
    'k1.' + 'A'.repeat(43) + '.extra',
    'k1.' + '/'.repeat(43),
    null,
  ])('rejects malformed or noncanonical handles (%#)', (handle) => {
    expect(() => crypto.digestHandle(handle as string)).toThrow(refused);
  });

  it('rejects every independently altered envelope component without leaking input', () => {
    const parts = crypto.encrypt(tokens, binding).split('.');
    const cases = [
      '',
      'x'.repeat(400000),
      null,
      parts.slice(0, 4).join('.'),
      [...parts, 'extra'].join('.'),
    ];
    for (let index = 0; index < parts.length; index++) {
      const changed = [...parts];
      changed[index] =
        (changed[index][0] === 'A' ? 'B' : 'A') + changed[index].slice(1);
      cases.push(changed.join('.'));
    }
    for (const envelope of cases) {
      expect(() => crypto.decrypt(envelope as string, binding)).toThrow(
        new Error(refused),
      );
    }
    expect(() =>
      new BffSessionCrypto('k1', [key()]).decrypt(parts.join('.'), binding),
    ).toThrow(refused);
  });

  it.each([
    { generation: -1 },
    { generation: 0.5 },
    { generation: NaN },
    { generation: Number.MAX_SAFE_INTEGER + 1 },
    { sessionId: 'invalid' },
    { userId: 'invalid' },
    { tenantId: null },
    { scope: 'identity' },
    { scope: 'all' },
    { tenantId: 'invalid' },
  ])('rejects invalid binding (%#)', (change) => {
    expect(() =>
      crypto.encrypt(tokens, { ...binding, ...change } as BffCredentialBinding),
    ).toThrow(refused);
  });

  it.each(
    [
      null,
      [],
      {},
      { ...tokens, extra: 'secret' },
      { ...tokens, accessToken: '' },
      { ...tokens, refreshToken: 1 },
      { ...tokens, accessToken: 'a'.repeat(16385) },
      { ...tokens, refreshToken: '😀'.repeat(4097) },
      { ...tokens, accessToken: '\ud800' },
    ].map((pair) => ({ pair })),
  )('rejects invalid or unbounded provider token pairs (%#)', ({ pair }) => {
    expect(() =>
      crypto.encrypt(pair as BffProviderCredentials, binding),
    ).toThrow(refused);
  });

  it('accepts the exact byte limit including JSON escaping and Unicode', () => {
    const pair = {
      accessToken: '\0'.repeat(16384),
      refreshToken: '😀'.repeat(4096),
    };
    expect(crypto.decrypt(crypto.encrypt(pair, binding), binding)).toEqual(
      pair,
    );
  });

  it('rejects authenticated but invalid plaintext from an independent encoder', () => {
    for (const plain of [
      Buffer.from('{'),
      Buffer.from('{}'),
      Buffer.from([0xff]),
    ]) {
      const nonce = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', first.encryptionKey, nonce, {
        authTagLength: 16,
      });
      cipher.setAAD(
        Buffer.from(
          JSON.stringify([
            'brightpath-bff-credentials-v1',
            'k1',
            binding.sessionId,
            binding.userId,
            binding.scope,
            binding.tenantId,
            binding.generation,
          ]),
        ),
      );
      const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
      const envelope = [
        'v1',
        'k1',
        nonce.toString('base64url'),
        cipher.getAuthTag().toString('base64url'),
        ciphertext.toString('base64url'),
      ].join('.');
      expect(() => crypto.decrypt(envelope, binding)).toThrow(refused);
    }
  });

  it('authenticates the key ID even when two test versions share encryption bytes', () => {
    const alias = { ...second, encryptionKey: first.encryptionKey };
    const overlap = new BffSessionCrypto('k1', [first, alias]);
    const parts = overlap.encrypt(tokens, binding).split('.');
    parts[1] = 'k2';
    expect(() => overlap.decrypt(parts.join('.'), binding)).toThrow(refused);
  });

  it('refuses missing runtime configuration or binding without a raw type error', () => {
    expect(() => new BffSessionCrypto('k1', null as never)).toThrow(refused);
    expect(() => new BffSessionCrypto('k1', [null as never])).toThrow(refused);
    expect(() => crypto.encrypt(tokens, null as never)).toThrow(refused);
  });

  it('refuses unavailable, duplicate, incorrectly sized or shared key material', () => {
    for (const versions of [
      [],
      [first, first],
      Array.from({ length: 9 }, (_, i) => key(`k${i}`)),
      [{ ...first, id: '.' }],
      [{ ...first, handleKey: Buffer.alloc(31) }],
      [{ ...first, encryptionKey: Buffer.alloc(31) }],
      [{ ...first, encryptionKey: first.handleKey }],
    ])
      expect(() => new BffSessionCrypto('k1', versions)).toThrow(refused);
    expect(() => new BffSessionCrypto('missing', [first])).toThrow(refused);
  });
});

describe('INV-SEC-030 ceremony token and mailbox digests', () => {
  const first = key();
  const second = key('k2');
  const crypto = new BffSessionCrypto(first.id, [first]);
  const refusedMessage = 'BFF credential custody refused';

  it('creates a 256-bit token and stores only a keyed, purpose-bound digest', () => {
    const one = crypto.createCeremonyToken('recovery');
    const two = crypto.createCeremonyToken('recovery');
    expect(one.token).toMatch(/^k1\.[A-Za-z0-9_-]{43}$/);
    expect(one.token).not.toBe(two.token);
    const expected = createHmac('sha256', first.handleKey)
      .update('brightpath-bff-ceremony-token-v1\0recovery\0k1\0')
      .update(Buffer.from(one.token.split('.')[1], 'base64url'))
      .digest('hex');
    expect(one.digest).toBe(`k1.${expected}`);
    expect(one.digest).not.toContain(one.token.split('.')[1]);
    expect(crypto.digestCeremonyToken('recovery', one.token)).toBe(one.digest);
  });

  it('keeps purposes, sessions and tokens in separate digest domains', () => {
    const { token, digest } = crypto.createCeremonyToken('recovery');
    // The same token is useless for another purpose...
    expect(crypto.digestCeremonyToken('account_setup', token)).not.toBe(digest);
    // ...and a ceremony token can never digest to a session handle's hash.
    expect(crypto.digestHandle(token)).not.toBe(digest);
    const handle = crypto.createHandle();
    expect(crypto.digestCeremonyToken('recovery', handle.handle)).not.toBe(
      handle.digest,
    );
    expect(() => crypto.digestCeremonyToken('login' as never, token)).toThrow(
      refusedMessage,
    );
  });

  it('refuses malformed, oversized or unretained-key tokens without detail', () => {
    for (const bad of [
      '',
      'k1',
      'k1.short',
      `k1.${'A'.repeat(43)}.extra`,
      `k9.${'A'.repeat(43)}`,
      `k1.${'A'.repeat(70)}`,
      double<string>(undefined),
    ])
      expect(() => crypto.digestCeremonyToken('recovery', bad)).toThrow(
        refusedMessage,
      );
  });

  it('rotates: old tokens stay verifiable while retained and die with their key', () => {
    const old = crypto.createCeremonyToken('account_setup');
    const rotated = new BffSessionCrypto('k2', [first, second]);
    expect(rotated.createCeremonyToken('account_setup').token).toMatch(/^k2\./);
    expect(rotated.digestCeremonyToken('account_setup', old.token)).toBe(
      old.digest,
    );
    const retired = new BffSessionCrypto('k2', [second]);
    expect(() =>
      retired.digestCeremonyToken('account_setup', old.token),
    ).toThrow(refusedMessage);
  });

  it('binds a mailbox without storing it and normalizes only case and padding', () => {
    const digest = crypto.mailboxDigest('Teacher@School.Example');
    expect(digest).toMatch(/^k1\.[0-9a-f]{64}$/);
    expect(digest).not.toContain('teacher');
    expect(crypto.mailboxDigest('  teacher@school.example ')).toBe(digest);
    expect(crypto.mailboxDigest('other@school.example')).not.toBe(digest);
    expect(crypto.mailboxMatches(digest, 'TEACHER@school.example')).toBe(true);
    expect(crypto.mailboxMatches(digest, 'other@school.example')).toBe(false);
  });

  it('verifies an older mailbox digest with its own key and fails closed otherwise', () => {
    const stored = crypto.mailboxDigest('teacher@school.example');
    const rotated = new BffSessionCrypto('k2', [first, second]);
    expect(rotated.mailboxMatches(stored, 'teacher@school.example')).toBe(true);
    expect(rotated.mailboxDigest('teacher@school.example')).toMatch(/^k2\./);
    const retired = new BffSessionCrypto('k2', [second]);
    expect(retired.mailboxMatches(stored, 'teacher@school.example')).toBe(
      false,
    );
    for (const garbage of [
      '',
      'k1',
      'k1.zz',
      `k1.${'0'.repeat(63)}`,
      undefined,
    ])
      expect(
        crypto.mailboxMatches(
          double<string>(garbage),
          'teacher@school.example',
        ),
      ).toBe(false);
    expect(() => crypto.mailboxDigest('')).toThrow(refusedMessage);
    expect(() => crypto.mailboxDigest('x'.repeat(321))).toThrow(refusedMessage);
    expect(() => crypto.mailboxDigest('teacher@school.example', 'k9')).toThrow(
      refusedMessage,
    );
  });
});
