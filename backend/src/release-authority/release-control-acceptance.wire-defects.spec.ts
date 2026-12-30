/**
 * INV-AUTHZ-110 (ADR-007 Amendment 4): the owner-receipt verifier accepts one
 * exact wire form. Every structural defect answers false, each proved here
 * against a control signature that verifies, so the defect is the only cause.
 * The signer is a disposable in-memory practice key; it is never the owner.
 */
import {
  createHash,
  generateKeyPairSync,
  sign,
  type KeyObject,
} from 'node:crypto';
import {
  sshFingerprint,
  verifySshSignature,
} from './release-control-acceptance.helper';

const MESSAGE = Buffer.from('practice receipt bytes\n');
const NAMESPACE = 'practice-namespace';

const u32 = (value: number): Buffer => {
  const out = Buffer.alloc(4);
  out.writeUInt32BE(value, 0);
  return out;
};
const str = (value: Buffer | string): Buffer => {
  const bytes = typeof value === 'string' ? Buffer.from(value) : value;
  return Buffer.concat([u32(bytes.length), bytes]);
};
const armor = (body: Buffer): string =>
  `-----BEGIN SSH SIGNATURE-----\n${(
    body.toString('base64').match(/.{1,70}/g) ?? []
  ).join('\n')}\n-----END SSH SIGNATURE-----\n`;

function rawPublicKey(key: KeyObject): Buffer {
  return Buffer.from(String(key.export({ format: 'jwk' }).x), 'base64url');
}

const signer = generateKeyPairSync('ed25519');
const stranger = generateKeyPairSync('ed25519');
const RAW_KEY = rawPublicKey(signer.publicKey);
const KEY_BLOB = Buffer.concat([str('ssh-ed25519'), str(RAW_KEY)]);

function rawSignature(privateKey: KeyObject = signer.privateKey): Buffer {
  const signed = Buffer.concat([
    Buffer.from('SSHSIG'),
    str(NAMESPACE),
    str(Buffer.alloc(0)),
    str('sha512'),
    str(createHash('sha512').update(MESSAGE).digest()),
  ]);
  return sign(null, signed, privateKey);
}

type Parts = {
  magic?: string;
  version?: number;
  keyBlob?: Buffer;
  signatureBlob?: Buffer;
};

function body(parts: Parts = {}): Buffer {
  return Buffer.concat([
    Buffer.from(parts.magic ?? 'SSHSIG'),
    u32(parts.version ?? 1),
    str(parts.keyBlob ?? KEY_BLOB),
    str(NAMESPACE),
    str(Buffer.alloc(0)),
    str('sha512'),
    str(
      parts.signatureBlob ??
        Buffer.concat([str('ssh-ed25519'), str(rawSignature())]),
    ),
  ]);
}

/** Verifies against the fingerprint of whatever key blob the signature carries. */
const verifies = (raw: Buffer, keyBlob: Buffer = KEY_BLOB): boolean =>
  verifySshSignature(armor(raw), MESSAGE, NAMESPACE, sshFingerprint(keyBlob));

describe('verifySshSignature wire defects (owner receipt verification)', () => {
  it('control: the well-formed practice signature verifies for its own fingerprint', () => {
    expect(verifies(body())).toBe(true);
  });

  it('refuses another magic preamble', () => {
    expect(verifies(body({ magic: 'SSHSIX' }))).toBe(false);
  });

  it.each([0, 2, 0xffffffff])('refuses signature version %d', (version) => {
    expect(verifies(body({ version }))).toBe(false);
  });

  it.each([
    ['cut inside the public key', 14],
    ['cut inside a length prefix', 12],
    ['cut before the signature ends', -1],
  ])('refuses a truncated signature (%s)', (_label, end) => {
    expect(verifies(body().subarray(0, end))).toBe(false);
  });

  it('refuses a length prefix that claims more bytes than exist', () => {
    const oversized = Buffer.concat([
      Buffer.from('SSHSIG'),
      u32(1),
      u32(0x7fffffff),
      KEY_BLOB,
    ]);

    expect(verifies(oversized)).toBe(false);
  });

  it.each([
    [
      'a key of another algorithm',
      Buffer.concat([str('ssh-rsa'), str(RAW_KEY)]),
    ],
    [
      'a 31-byte key',
      Buffer.concat([str('ssh-ed25519'), str(RAW_KEY.subarray(0, 31))]),
    ],
    ['trailing bytes after the key', Buffer.concat([KEY_BLOB, str('extra')])],
  ])(
    'refuses %s even when the fingerprint is the one presented',
    (_label, keyBlob) => {
      expect(verifies(body({ keyBlob }), keyBlob)).toBe(false);
    },
  );

  it.each([
    [
      'a signature of another algorithm',
      Buffer.concat([str('ssh-rsa'), str(rawSignature())]),
    ],
    [
      'a 63-byte signature',
      Buffer.concat([str('ssh-ed25519'), str(rawSignature().subarray(0, 63))]),
    ],
    [
      'trailing bytes after the signature',
      Buffer.concat([str('ssh-ed25519'), str(rawSignature()), str('extra')]),
    ],
  ])('refuses %s', (_label, signatureBlob) => {
    expect(verifies(body({ signatureBlob }))).toBe(false);
  });

  it('refuses a well-formed signature made by another key over the same bytes', () => {
    const signatureBlob = Buffer.concat([
      str('ssh-ed25519'),
      str(rawSignature(stranger.privateKey)),
    ]);

    expect(verifies(body({ signatureBlob }))).toBe(false);
  });

  it('refuses the control signature for any other message', () => {
    expect(
      verifySshSignature(
        armor(body()),
        Buffer.from('other receipt bytes\n'),
        NAMESPACE,
        sshFingerprint(KEY_BLOB),
      ),
    ).toBe(false);
  });
});
