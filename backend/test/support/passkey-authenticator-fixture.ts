import { createHash, webcrypto } from 'node:crypto';
import type {
  VerifyPasskeyAuthenticationDto,
  VerifyPasskeyRegistrationDto,
} from '../../src/auth/dto/passkey.dto';
import {
  base64UrlBytes,
  bytesBase64Url,
} from '../../src/auth/passkey-crypto.helper';

const RP_ID = 'app.brightpath.test';
const ORIGIN = `https://${RP_ID}`;
export const RP = { rpId: RP_ID, rpName: 'BrightPath', origins: [ORIGIN] };
export const CHALLENGE = bytesBase64Url(new Uint8Array(32).fill(0x2a));

function concat(
  ...parts: Array<Uint8Array<ArrayBufferLike>>
): Uint8Array<ArrayBuffer> {
  const output = new Uint8Array(
    parts.reduce((length, part) => length + part.length, 0),
  );
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function encodeUint(major: number, value: number): Uint8Array<ArrayBuffer> {
  if (value < 24) return new Uint8Array([(major << 5) | value]);
  if (value < 256) return new Uint8Array([(major << 5) | 24, value]);
  return new Uint8Array([
    (major << 5) | 25,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

function cborBytes(value: Uint8Array<ArrayBufferLike>) {
  return concat(encodeUint(2, value.length), value);
}

function cborText(value: string) {
  const encoded = new TextEncoder().encode(value);
  return concat(encodeUint(3, encoded.length), encoded);
}

function cborNegative(value: number) {
  return encodeUint(1, -1 - value);
}

function coseEs256Key(x: Uint8Array, y: Uint8Array) {
  return concat(
    encodeUint(5, 5),
    encodeUint(0, 1),
    encodeUint(0, 2),
    encodeUint(0, 3),
    cborNegative(-7),
    cborNegative(-1),
    encodeUint(0, 1),
    cborNegative(-2),
    cborBytes(x),
    cborNegative(-3),
    cborBytes(y),
  );
}

function authenticatorData(options: {
  rpHash: Uint8Array;
  flags: number;
  counter: number;
  credentialId?: Uint8Array;
  publicKey?: Uint8Array;
}) {
  const header = new Uint8Array(37);
  header.set(options.rpHash, 0);
  header[32] = options.flags;
  header[33] = (options.counter >>> 24) & 0xff;
  header[34] = (options.counter >>> 16) & 0xff;
  header[35] = (options.counter >>> 8) & 0xff;
  header[36] = options.counter & 0xff;
  if (!options.credentialId || !options.publicKey) return header;
  return concat(
    header,
    new Uint8Array(16),
    new Uint8Array([
      options.credentialId.length >>> 8,
      options.credentialId.length & 0xff,
    ]),
    options.credentialId,
    options.publicKey,
  );
}

function attestationObject(authData: Uint8Array) {
  return concat(
    encodeUint(5, 3),
    cborText('fmt'),
    cborText('none'),
    cborText('attStmt'),
    encodeUint(5, 0),
    cborText('authData'),
    cborBytes(authData),
  );
}

function rawEcdsaToDer(raw: Uint8Array) {
  const integer = (part: Uint8Array) => {
    let start = 0;
    while (start < part.length - 1 && part[start] === 0) start += 1;
    const value = part.slice(start);
    const prefix = value[0] & 0x80 ? new Uint8Array([0]) : new Uint8Array();
    return concat(
      new Uint8Array([0x02, prefix.length + value.length]),
      prefix,
      value,
    );
  };
  const r = integer(raw.slice(0, 32));
  const s = integer(raw.slice(32));
  return concat(new Uint8Array([0x30, r.length + s.length]), r, s);
}

export function clientData(
  type: 'webauthn.create' | 'webauthn.get',
  origin = ORIGIN,
) {
  return new TextEncoder().encode(
    JSON.stringify({ type, challenge: CHALLENGE, origin, crossOrigin: false }),
  );
}

async function signAssertion(
  privateKey: CryptoKey,
  authData: Uint8Array,
  clientBytes: Uint8Array,
) {
  const clientHash = createHash('sha256').update(clientBytes).digest();
  const raw = await webcrypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    concat(authData, clientHash),
  );
  return rawEcdsaToDer(new Uint8Array(raw));
}

export async function fixture() {
  const pair = await webcrypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const jwk = await webcrypto.subtle.exportKey('jwk', pair.publicKey);
  const publicKey = coseEs256Key(
    base64UrlBytes(jwk.x!),
    base64UrlBytes(jwk.y!),
  );
  const rpHash = new Uint8Array(createHash('sha256').update(RP_ID).digest());
  const credentialId = new Uint8Array([
    0x10, 0x21, 0x32, 0x43, 0x54, 0x65, 0x76, 0x87, 0x98, 0xa9, 0xba, 0xcb,
    0xdc, 0xed, 0xfe, 0x0f,
  ]);
  return { pair, publicKey, rpHash, credentialId };
}

export function registrationInput(
  credentialId: Uint8Array,
  rpHash: Uint8Array,
  publicKey: Uint8Array,
): VerifyPasskeyRegistrationDto {
  const clientBytes = clientData('webauthn.create');
  const authData = authenticatorData({
    rpHash,
    flags: 0x45,
    counter: 0,
    credentialId,
    publicKey,
  });
  return {
    ceremonyId: '10000000-0000-4000-8000-000000000001',
    credentialId: bytesBase64Url(credentialId.slice()),
    clientDataJSON: bytesBase64Url(clientBytes.slice()),
    attestationObject: bytesBase64Url(attestationObject(authData).slice()),
  };
}

export async function authenticationInput(options: {
  privateKey: CryptoKey;
  credentialId: Uint8Array;
  rpHash: Uint8Array;
  flags?: number;
  counter?: number;
  origin?: string;
}): Promise<VerifyPasskeyAuthenticationDto> {
  const clientBytes = clientData('webauthn.get', options.origin);
  const authData = authenticatorData({
    rpHash: options.rpHash,
    flags: options.flags ?? 0x05,
    counter: options.counter ?? 2,
  });
  const signature = await signAssertion(
    options.privateKey,
    authData,
    clientBytes,
  );
  return {
    ceremonyId: '20000000-0000-4000-8000-000000000002',
    credentialId: bytesBase64Url(options.credentialId.slice()),
    clientDataJSON: bytesBase64Url(clientBytes.slice()),
    authenticatorData: bytesBase64Url(authData.slice()),
    signature: bytesBase64Url(signature.slice()),
  };
}
