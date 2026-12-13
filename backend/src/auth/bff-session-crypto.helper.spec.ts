import { Cipheriv, createCipheriv, createHmac, randomBytes } from 'node:crypto';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
  type BffKeyVersion,
  type BffProviderCredentials,
} from './bff-session-crypto.helper';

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

describe('SEC-061 refresh receipts', () => {
  const first = key();
  const second = key('k2');
  const old = new BffSessionCrypto('k1', [first]);
  const overlap = new BffSessionCrypto('k2', [first, second]);

  it('survives key rotation and binds the token to the principal/family, not the generation', () => {
    const previous = old.digestRefreshToken('refresh-1', binding);
    const current = overlap.digestRefreshToken('refresh-1', {
      ...binding,
      generation: 1,
    });
    expect(current).toHaveLength(2);
    expect(current[0]).toMatch(/^k2\.[0-9a-f]{64}$/);
    expect(current[1]).toBe(previous[0]);
    const expected = createHmac('sha256', first.handleKey)
      .update(
        JSON.stringify([
          'brightpath-bff-refresh-v1',
          binding.userId,
          binding.sessionId,
          'refresh-1',
        ]),
      )
      .digest('hex');
    expect(previous).toEqual([`k1.${expected}`]);
    for (const changed of [
      { userId: 'another-user' },
      { sessionId: 'another-session' },
    ])
      expect(
        old.digestRefreshToken('refresh-1', { ...binding, ...changed }),
      ).not.toEqual(previous);
    expect(old.digestRefreshToken('refresh-2', binding)).not.toEqual(previous);
    expect(current.join()).not.toContain('refresh-1');
  });

  it.each(['', 'a'.repeat(16385), null])(
    'refuses invalid refresh input %#',
    (value) => {
      expect(() => old.digestRefreshToken(value as string, binding)).toThrow(
        refused,
      );
    },
  );
});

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

  it('ADR-005 BFF credential custody recovers old ciphertext under retained versioned keys after rotation and a backup restore', () => {
    // US-80.1 / FR-003: a database backup taken before rotation holds an
    // envelope and handle digest written under k1.
    const backupEnvelope = crypto.encrypt(tokens, binding);
    const backupHandle = crypto.createHandle();

    // Rotation: k2 becomes active, k1 is retained for read-old.
    const rotated = new BffSessionCrypto('k2', [first, second]);
    expect(rotated.encrypt(tokens, binding)).toMatch(/^v1\.k2\./);

    // Restore: the retained versions are reloaded from their escrowed bytes
    // (a fresh process with copies, not the original objects).
    const escrow = [first, second].map((v) => ({
      id: v.id,
      handleKey: v.handleKey.toString('hex'),
      encryptionKey: v.encryptionKey.toString('hex'),
    }));
    const restored = new BffSessionCrypto(
      'k2',
      escrow.map((v) => ({
        id: v.id,
        handleKey: Buffer.from(v.handleKey, 'hex'),
        encryptionKey: Buffer.from(v.encryptionKey, 'hex'),
      })),
    );
    expect(restored.decrypt(backupEnvelope, binding)).toEqual(tokens);
    expect(restored.digestHandle(backupHandle.handle)).toBe(
      backupHandle.digest,
    );
    const fresh = restored.encrypt(tokens, binding);
    expect(fresh).toMatch(/^v1\.k2\./);
    expect(rotated.decrypt(fresh, binding)).toEqual(tokens);

    // A restore that lost the old version fails closed with the typed
    // refusal and never yields the stored bytes.
    const missingOld = new BffSessionCrypto('k2', [second]);
    let leaked: unknown;
    expect(() => {
      leaked = missingOld.decrypt(backupEnvelope, binding);
    }).toThrow(refused);
    expect(leaked).toBeUndefined();
    expect(() => missingOld.digestHandle(backupHandle.handle)).toThrow(refused);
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

  it('authenticates the key ID as associated data, independent of the key', () => {
    const overlap = new BffSessionCrypto('k1', [first, second]);
    // Record the AAD and plaintext the implementation itself feeds the cipher
    // for k2, so this test does not restate the AAD layout.
    const aadSpy = jest.spyOn(Cipheriv.prototype, 'setAAD');
    const updateSpy = jest.spyOn(Cipheriv.prototype, 'update');
    const realAad: string[] = [];
    const realPlain: string[] = [];
    try {
      new BffSessionCrypto('k2', [first, second]).encrypt(tokens, binding);
      realAad.push(...aadSpy.mock.calls.map((call) => String(call[0])));
      realPlain.push(...updateSpy.mock.calls.map((call) => String(call[0])));
    } finally {
      aadSpy.mockRestore();
      updateSpy.mockRestore();
    }
    expect(realAad).toHaveLength(1);
    expect(realAad[0]).toContain('"k2"');
    expect(realPlain).toHaveLength(1);
    const seal = (aadKeyId: string) => {
      const aad = (JSON.parse(realAad[0]) as unknown[]).map((part) =>
        part === 'k2' ? aadKeyId : part,
      );
      const nonce = randomBytes(12);
      const cipher = createCipheriv(
        'aes-256-gcm',
        second.encryptionKey,
        nonce,
        { authTagLength: 16 },
      );
      cipher.setAAD(Buffer.from(JSON.stringify(aad)));
      const ciphertext = Buffer.concat([
        cipher.update(realPlain[0]),
        cipher.final(),
      ]);
      return [
        'v1',
        'k2',
        nonce.toString('base64url'),
        cipher.getAuthTag().toString('base64url'),
        ciphertext.toString('base64url'),
      ].join('.');
    };
    // Positive control: correct key AND correct id in the AAD decrypts.
    expect(overlap.decrypt(seal('k2'), binding)).toEqual(tokens);
    // Same key, same envelope id; only the id inside the AAD differs.
    expect(() => overlap.decrypt(seal('k1'), binding)).toThrow(refused);
    expect(() => overlap.decrypt(seal('x'), binding)).toThrow(refused);
  });

  it('refuses an envelope whose id was rewritten to another version', () => {
    const overlap = new BffSessionCrypto('k1', [first, second]);
    const parts = overlap.encrypt(tokens, binding).split('.');
    parts[1] = 'k2';
    expect(() => overlap.decrypt(parts.join('.'), binding)).toThrow(refused);
  });

  it('refuses missing runtime configuration or binding without a raw type error', () => {
    expect(() => new BffSessionCrypto('k1', null as never)).toThrow(refused);
    expect(() => new BffSessionCrypto('k1', [null as never])).toThrow(refused);
    expect(() => crypto.encrypt(tokens, null as never)).toThrow(refused);
  });

  it('INV-SEC-035: refuses unavailable, duplicate, incorrectly sized or shared key material', () => {
    for (const versions of [
      [],
      [first, first],
      Array.from({ length: 9 }, (_, i) => key(`k${i}`)),
      [{ ...first, id: '.' }],
      [{ ...first, handleKey: Buffer.alloc(31) }],
      [{ ...first, encryptionKey: Buffer.alloc(31) }],
      [{ ...first, handleKey: Buffer.alloc(33, 1) }],
      [{ ...first, encryptionKey: Buffer.alloc(33, 2) }],
      [{ ...first, encryptionKey: first.handleKey }],
      [first, { ...second, encryptionKey: first.encryptionKey }],
      [first, { ...second, handleKey: first.handleKey }],
      [first, { ...second, handleKey: first.encryptionKey }],
      [first, { ...second, encryptionKey: first.handleKey }],
    ])
      expect(() => new BffSessionCrypto('k1', versions)).toThrow(refused);
    expect(() => new BffSessionCrypto('missing', [first])).toThrow(refused);
  });
});

describe('BP-SESSION-CREATE-001 FR-007 opaque cookie handle and encrypted provider pair', () => {
  it('BP-SESSION-CREATE-001 FR-007: plaintext handle is never derivable server-side, tokens are AES-GCM bound to session/user/scope/generation and a canary never appears', () => {
    const k = key();
    const c = new BffSessionCrypto(k.id, [k]);
    const { handle, digest } = c.createHandle();
    expect(handle).toMatch(/^k1\.[A-Za-z0-9_-]{43}$/);
    expect(digest).not.toContain(handle.split('.')[1]);
    const canary = { accessToken: 'CANARYacc', refreshToken: 'CANARYref' };
    const envelope = c.encrypt(canary, binding);
    for (const surface of [envelope, digest, handle]) {
      expect(surface).not.toContain('CANARY');
    }
    expect(c.decrypt(envelope, binding)).toEqual(canary);
    for (const changed of [
      { sessionId: '10000000-0000-4000-8000-000000000009' },
      { userId: '20000000-0000-4000-8000-000000000009' },
      { tenantId: '30000000-0000-4000-8000-000000000009' },
      { generation: binding.generation + 1 },
      { scope: 'identity' as const, tenantId: null },
    ]) {
      expect(() => c.decrypt(envelope, { ...binding, ...changed })).toThrow(
        refused,
      );
    }
    expect(() => c.digestHandle(digest)).toThrow(refused);
  });
});
