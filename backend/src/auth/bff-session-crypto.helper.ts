import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from 'node:crypto';

export interface BffKeyVersion {
  id: string;
  handleKey: Buffer;
  encryptionKey: Buffer;
}

export interface BffCredentialBinding {
  sessionId: string;
  userId: string;
  scope: 'identity' | 'tenant';
  tenantId: string | null;
  generation: number;
}

export interface BffProviderCredentials {
  accessToken: string;
  refreshToken: string;
}

/** Shared with bff-config.helper so config and custody limits cannot drift. */
export const BFF_KEY_BYTES = 32;
export const BFF_MAX_KEY_VERSIONS = 8;
const KEY_ID = /^[a-zA-Z0-9_-]{1,32}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_TOKEN_BYTES = 16 * 1024;
// JSON escaping can expand a token byte to six bytes.
const MAX_ENVELOPE_BYTES = 2 * MAX_TOKEN_BYTES * 6 + 256;
const refuse = (): never => {
  throw new Error('BFF credential custody refused');
};

function decode(value: string, expectedBytes?: number): Buffer {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return refuse();
  const bytes = Buffer.from(value, 'base64url');
  if (
    bytes.toString('base64url') !== value ||
    (expectedBytes !== undefined && bytes.length !== expectedBytes)
  )
    return refuse();
  return bytes;
}

function credentials(value: unknown): BffProviderCredentials {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return refuse();
  }
  const pair = value as Record<string, unknown>;
  if (
    Object.keys(pair).sort().join(',') !== 'accessToken,refreshToken' ||
    [pair.accessToken, pair.refreshToken].some(
      (token) =>
        typeof token !== 'string' ||
        token.length === 0 ||
        Buffer.byteLength(token, 'utf8') > MAX_TOKEN_BYTES ||
        Buffer.from(token, 'utf8').toString('utf8') !== token,
    )
  )
    return refuse();
  return {
    accessToken: pair.accessToken as string,
    refreshToken: pair.refreshToken as string,
  };
}

function associatedData(keyId: string, binding: BffCredentialBinding): Buffer {
  if (
    !binding ||
    typeof binding !== 'object' ||
    !UUID.test(binding.sessionId) ||
    !UUID.test(binding.userId) ||
    !Number.isSafeInteger(binding.generation) ||
    binding.generation < 0 ||
    !(
      (binding.scope === 'identity' && binding.tenantId === null) ||
      (binding.scope === 'tenant' &&
        typeof binding.tenantId === 'string' &&
        UUID.test(binding.tenantId))
    )
  )
    return refuse();
  return Buffer.from(
    JSON.stringify([
      'brightpath-bff-credentials-v1',
      keyId,
      binding.sessionId,
      binding.userId,
      binding.scope,
      binding.tenantId,
      binding.generation,
    ]),
  );
}

/** ADR-005 custody only. Not an authenticator; plaintext never leaves the BFF. */
export class BffSessionCrypto {
  readonly #keys = new Map<string, BffKeyVersion>();
  readonly #active: string;

  constructor(activeKeyId: string, versions: readonly BffKeyVersion[]) {
    if (
      !Array.isArray(versions) ||
      versions.length === 0 ||
      versions.length > BFF_MAX_KEY_VERSIONS
    )
      refuse();
    const material: Buffer[] = [];
    for (const version of versions) {
      if (
        !version ||
        !KEY_ID.test(version.id) ||
        this.#keys.has(version.id) ||
        !Buffer.isBuffer(version.handleKey) ||
        version.handleKey.length !== BFF_KEY_BYTES ||
        !Buffer.isBuffer(version.encryptionKey) ||
        version.encryptionKey.length !== BFF_KEY_BYTES ||
        version.handleKey.equals(version.encryptionKey) ||
        // Every key slot across all versions must hold distinct material.
        material.some(
          (other) =>
            other.equals(version.handleKey) ||
            other.equals(version.encryptionKey),
        )
      )
        refuse();
      material.push(version.handleKey, version.encryptionKey);
      this.#keys.set(version.id, {
        id: version.id,
        handleKey: Buffer.from(version.handleKey),
        encryptionKey: Buffer.from(version.encryptionKey),
      });
    }
    if (!this.#keys.has(activeKeyId)) refuse();
    this.#active = activeKeyId;
  }

  createHandle(): { handle: string; digest: string } {
    const handle = `${this.#active}.${randomBytes(32).toString('base64url')}`;
    return { handle, digest: this.digestHandle(handle) };
  }

  digestHandle(handle: string): string {
    if (typeof handle !== 'string' || handle.length > 76) return refuse();
    const parts = handle.split('.');
    if (parts.length !== 2) return refuse();
    const [id, encoded] = parts;
    const key = this.#keys.get(id);
    if (!key) return refuse();
    const bytes = decode(encoded, 32);
    return `${id}.${createHmac('sha256', key.handleKey)
      .update('brightpath-bff-handle-v1\0')
      .update(id)
      .update('\0')
      .update(bytes)
      .digest('hex')}`;
  }

  /** INV-SEC-235: active receipt first; retained versions detect reuse across key rotation. */
  digestRefreshToken(token: string, binding: BffCredentialBinding): string[] {
    if (
      typeof token !== 'string' ||
      token.length === 0 ||
      Buffer.byteLength(token) > MAX_TOKEN_BYTES
    )
      return refuse();
    const ids = [
      this.#active,
      ...[...this.#keys.keys()].filter((id) => id !== this.#active),
    ];
    return ids.map(
      (id) =>
        `${id}.${createHmac('sha256', this.#keys.get(id)!.handleKey)
          .update(
            JSON.stringify([
              'brightpath-bff-refresh-v1',
              binding.userId,
              binding.sessionId,
              token,
            ]),
          )
          .digest('hex')}`,
    );
  }

  /** Browser-readable request proof, not a credential or the stored digest. */
  csrfToken(handle: string, origin: string): string {
    this.digestHandle(handle); // Validate canonical encoding and retained key.
    if (
      typeof origin !== 'string' ||
      origin.length === 0 ||
      origin.length > 2048
    )
      return refuse();
    const id = handle.split('.')[0];
    return createHmac('sha256', this.#keys.get(id)!.handleKey)
      .update(JSON.stringify(['brightpath-bff-csrf-v1', origin, handle]))
      .digest('base64url');
  }

  encrypt(pair: BffProviderCredentials, binding: BffCredentialBinding): string {
    const plain = Buffer.from(JSON.stringify(credentials(pair)));
    const key = this.#keys.get(this.#active)!;
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key.encryptionKey, nonce, {
      authTagLength: 16,
    });
    cipher.setAAD(associatedData(key.id, binding));
    const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
    return [
      'v1',
      key.id,
      nonce.toString('base64url'),
      cipher.getAuthTag().toString('base64url'),
      encrypted.toString('base64url'),
    ].join('.');
  }

  decrypt(
    envelope: string,
    binding: BffCredentialBinding,
  ): BffProviderCredentials {
    try {
      if (
        typeof envelope !== 'string' ||
        envelope.length > MAX_ENVELOPE_BYTES * 2
      )
        refuse();
      const parts = envelope.split('.');
      if (parts.length !== 5 || parts[0] !== 'v1') refuse();
      const [, id, encodedNonce, encodedTag, encodedCiphertext] = parts;
      const key = this.#keys.get(id);
      if (!key) return refuse();
      const ciphertext = decode(encodedCiphertext);
      if (ciphertext.length > MAX_ENVELOPE_BYTES) refuse();
      const decipher = createDecipheriv(
        'aes-256-gcm',
        key.encryptionKey,
        decode(encodedNonce, 12),
        { authTagLength: 16 },
      );
      decipher.setAAD(associatedData(id, binding));
      decipher.setAuthTag(decode(encodedTag, 16));
      const plain = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
      return credentials(
        JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plain)),
      );
    } catch {
      // No crypto/parser details or supplied bytes may enter errors/telemetry.
      return refuse();
    }
  }
}
