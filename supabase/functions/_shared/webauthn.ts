// Shared WebAuthn (FIDO2) assertion-verification primitives.
//
// SECURITY: passkey login MUST verify the assertion signature against the
// registered credential public key. A handler that only compares the challenge
// (and never calls crypto.subtle.verify) is a full passwordless-auth bypass:
// clientDataJSON is attacker-controlled base64 JSON, so the challenge check
// alone proves nothing. Everything here fails closed.

// ---------------------------------------------------------------------------
// Base64 / base64url helpers
// ---------------------------------------------------------------------------

/** Decode either standard base64 or base64url (with/without padding). */
export function b64ToBytes(input: string): Uint8Array {
  let b64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4;
  if (pad === 2) b64 += "==";
  else if (pad === 3) b64 += "=";
  else if (pad === 1) throw new Error("Invalid base64 length");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Normalize a base64/base64url string to unpadded base64url for comparison. */
export function toB64Url(input: string): string {
  return input.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Constant-time-ish equality of two strings (avoids early-exit leak). */
export function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------------------------------------------------------------------------
// Minimal CBOR decoder (enough for COSE keys + attestation objects)
// ---------------------------------------------------------------------------

interface CborState {
  buf: Uint8Array;
  pos: number;
}

const MAX_CBOR_BYTES = 1024 * 1024;
const MAX_CBOR_DEPTH = 32;
const MAX_CBOR_COLLECTION_ITEMS = 4096;

function readUint(s: CborState, len: number): number {
  if (s.pos + len > s.buf.length) throw new Error("Truncated CBOR integer");
  let val = 0;
  for (let i = 0; i < len; i++) {
    val = val * 256 + s.buf[s.pos++];
  }
  if (!Number.isSafeInteger(val)) throw new Error("CBOR integer is too large");
  return val;
}

function readLength(s: CborState, info: number): number {
  if (info < 24) return info;
  if (info === 24) return readUint(s, 1);
  if (info === 25) return readUint(s, 2);
  if (info === 26) return readUint(s, 4);
  if (info === 27) return readUint(s, 8); // may lose precision; not used here
  throw new Error("Unsupported CBOR length encoding");
}

function requireCollectionLength(length: number): void {
  if (length > MAX_CBOR_COLLECTION_ITEMS) {
    throw new Error("CBOR collection is too large");
  }
}

// deno-lint-ignore no-explicit-any
function decodeItem(s: CborState, depth: number): any {
  if (depth > MAX_CBOR_DEPTH) throw new Error("CBOR nesting is too deep");
  if (s.pos >= s.buf.length) throw new Error("Unexpected end of CBOR input");
  const first = s.buf[s.pos++];
  const major = first >> 5;
  const info = first & 0x1f;

  switch (major) {
    case 0: // unsigned int
      return readLength(s, info);
    case 1: // negative int
      return -1 - readLength(s, info);
    case 2: { // byte string
      const len = readLength(s, info);
      if (len > s.buf.length - s.pos) {
        throw new Error("Truncated CBOR byte string");
      }
      const bytes = s.buf.subarray(s.pos, s.pos + len);
      s.pos += len;
      return bytes;
    }
    case 3: { // text string
      const len = readLength(s, info);
      if (len > s.buf.length - s.pos) {
        throw new Error("Truncated CBOR text string");
      }
      const bytes = s.buf.subarray(s.pos, s.pos + len);
      s.pos += len;
      return new TextDecoder().decode(bytes);
    }
    case 4: { // array
      const len = readLength(s, info);
      requireCollectionLength(len);
      // deno-lint-ignore no-explicit-any
      const arr: any[] = [];
      for (let i = 0; i < len; i++) arr.push(decodeItem(s, depth + 1));
      return arr;
    }
    case 5: { // map
      const len = readLength(s, info);
      requireCollectionLength(len);
      // deno-lint-ignore no-explicit-any
      const map = new Map<any, any>();
      for (let i = 0; i < len; i++) {
        const k = decodeItem(s, depth + 1);
        const v = decodeItem(s, depth + 1);
        map.set(k, v);
      }
      return map;
    }
    case 7: // simple / float
      if (info === 20) return false;
      if (info === 21) return true;
      if (info === 22) return null;
      if (info === 23) return undefined;
      throw new Error("Unsupported CBOR simple value");
    default:
      throw new Error(`Unsupported CBOR major type ${major}`);
  }
}

export function decodeFirstCbor(bytes: Uint8Array): unknown {
  if (bytes.length === 0) throw new Error("Empty CBOR input");
  if (bytes.length > MAX_CBOR_BYTES) throw new Error("CBOR input is too large");
  const state = { buf: bytes, pos: 0 };
  const decoded = decodeItem(state, 0);
  if (state.pos !== bytes.length) throw new Error("Trailing CBOR data");
  return decoded;
}

// ---------------------------------------------------------------------------
// authenticatorData parsing
// ---------------------------------------------------------------------------

export interface ParsedAuthData {
  rpIdHash: Uint8Array;
  flags: number;
  userPresent: boolean;
  userVerified: boolean;
  signCount: number;
  /** COSE public key bytes (only present when AT flag set, i.e. registration). */
  coseKey?: Uint8Array;
  credentialId?: Uint8Array;
}

export function parseAuthenticatorData(authData: Uint8Array): ParsedAuthData {
  if (authData.length < 37) throw new Error("authenticatorData too short");
  const rpIdHash = authData.subarray(0, 32);
  const flags = authData[32];
  const signCount = (authData[33] << 24) | (authData[34] << 16) |
    (authData[35] << 8) | authData[36];

  const parsed: ParsedAuthData = {
    rpIdHash,
    flags,
    userPresent: (flags & 0x01) !== 0,
    userVerified: (flags & 0x04) !== 0,
    signCount: signCount >>> 0,
  };

  // AT (attested credential data) flag — present on registration authData.
  if ((flags & 0x40) !== 0) {
    if (authData.length < 55) {
      throw new Error("attested authenticatorData too short");
    }
    let off = 37;
    off += 16; // aaguid
    const credIdLen = (authData[off] << 8) | authData[off + 1];
    off += 2;
    if (off + credIdLen >= authData.length) {
      throw new Error("attested credential data is truncated");
    }
    parsed.credentialId = authData.subarray(off, off + credIdLen);
    off += credIdLen;
    // The remaining bytes are the COSE public key (CBOR map).
    parsed.coseKey = authData.subarray(off);
  }

  return parsed;
}

export interface WebAuthnClientData {
  type?: string;
  challenge?: string;
  origin?: string;
}

export function parseClientDataJsonB64(encoded: string): {
  bytes: Uint8Array;
  value: WebAuthnClientData;
} {
  const bytes = b64ToBytes(encoded);
  const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("clientDataJSON must be an object");
  }
  return { bytes, value: value as WebAuthnClientData };
}

export function parseAuthenticatorDataB64(encoded: string): {
  bytes: Uint8Array;
  value: ParsedAuthData;
} {
  const bytes = b64ToBytes(encoded);
  return { bytes, value: parseAuthenticatorData(bytes) };
}

export function parseAttestationObjectB64(encoded: string): ParsedAuthData {
  const decoded = decodeFirstCbor(b64ToBytes(encoded));
  if (!(decoded instanceof Map) || !decoded.has("authData")) {
    throw new Error("attestationObject missing authData");
  }
  const authData = decoded.get("authData");
  if (!(authData instanceof Uint8Array)) {
    throw new Error("attestationObject authData must be bytes");
  }
  return parseAuthenticatorData(authData);
}

export type WebAuthnDecodeResult<T> =
  | { ok: true; value: T }
  | { ok: false };

function decodeWithoutThrowing<T>(decode: () => T): WebAuthnDecodeResult<T> {
  try {
    return { ok: true, value: decode() };
  } catch {
    return { ok: false };
  }
}

export const decodeClientDataJsonB64 = (encoded: string) =>
  decodeWithoutThrowing(() => parseClientDataJsonB64(encoded));

export const decodeAuthenticatorDataB64 = (encoded: string) =>
  decodeWithoutThrowing(() => parseAuthenticatorDataB64(encoded));

export const decodeAttestationObjectB64 = (encoded: string) =>
  decodeWithoutThrowing(() => parseAttestationObjectB64(encoded));

// ---------------------------------------------------------------------------
// COSE key import + signature verification
// ---------------------------------------------------------------------------

/**
 * Extract the COSE public key bytes from a stored credential.public_key value.
 * Registration persisted the full attestationObject (base64/base64url), so we
 * CBOR-decode it, read authData, and pull the attested COSE key out.
 * Also tolerates a value that is already a bare COSE key map.
 */
export function coseKeyFromStored(storedB64: string): Uint8Array {
  const bytes = b64ToBytes(storedB64);
  // Try attestationObject shape first: { fmt, attStmt, authData }.
  try {
    const decoded = decodeFirstCbor(bytes);
    if (decoded instanceof Map && decoded.has("authData")) {
      const authData = decoded.get("authData") as Uint8Array;
      const parsed = parseAuthenticatorData(authData);
      if (parsed.coseKey) return parsed.coseKey;
    }
    // Already a bare COSE key map (kty present at label 1).
    if (decoded instanceof Map && decoded.has(1)) {
      return bytes;
    }
  } catch {
    // fall through
  }
  throw new Error("Could not extract COSE public key from stored credential");
}

interface CoseKey {
  kty: number;
  alg: number;
  // EC2
  crv?: number;
  x?: Uint8Array;
  y?: Uint8Array;
  // RSA
  n?: Uint8Array;
  e?: Uint8Array;
}

function parseCoseKey(coseBytes: Uint8Array): CoseKey {
  const map = decodeFirstCbor(coseBytes);
  if (!(map instanceof Map)) throw new Error("COSE key is not a map");
  return {
    kty: map.get(1),
    alg: map.get(3),
    crv: map.get(-1),
    x: map.get(-2),
    y: map.get(-3),
    n: map.get(-1), // RSA modulus (label -1 for RSA)
    e: map.get(-2), // RSA exponent (label -2 for RSA)
  };
}

async function importCoseKey(
  key: CoseKey,
): Promise<
  {
    cryptoKey: CryptoKey;
    verifyParams: AlgorithmIdentifier | EcdsaParams;
    rawSig: boolean;
  }
> {
  // EC2 / ES256 (kty 2, alg -7, crv P-256)
  if (key.kty === 2 && key.alg === -7) {
    if (!key.x || !key.y) throw new Error("EC2 key missing coordinates");
    const jwk: JsonWebKey = {
      kty: "EC",
      crv: "P-256",
      x: toB64Url(btoa(String.fromCharCode(...key.x))),
      y: toB64Url(btoa(String.fromCharCode(...key.y))),
      ext: true,
    };
    const cryptoKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    return {
      cryptoKey,
      verifyParams: { name: "ECDSA", hash: "SHA-256" },
      rawSig: true,
    };
  }

  // RSA / RS256 (kty 3, alg -257)
  if (key.kty === 3 && key.alg === -257) {
    if (!key.n || !key.e) throw new Error("RSA key missing modulus/exponent");
    const jwk: JsonWebKey = {
      kty: "RSA",
      n: toB64Url(btoa(String.fromCharCode(...key.n))),
      e: toB64Url(btoa(String.fromCharCode(...key.e))),
      ext: true,
    };
    const cryptoKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    return {
      cryptoKey,
      verifyParams: { name: "RSASSA-PKCS1-v1_5" },
      rawSig: false,
    };
  }

  throw new Error(`Unsupported COSE key (kty=${key.kty}, alg=${key.alg})`);
}

/**
 * Convert an ASN.1 DER-encoded ECDSA signature (as produced by authenticators)
 * into the raw r||s form WebCrypto's ECDSA verify expects.
 */
function derToRawEcdsa(der: Uint8Array): Uint8Array | null {
  // A P-256 signature has two INTEGERs of at most 33 encoded bytes each, so
  // its SEQUENCE always uses DER's one-byte length form.
  if (
    der.length < 8 ||
    der.length > 72 ||
    der[0] !== 0x30 ||
    (der[1] & 0x80) !== 0 ||
    der[1] !== der.length - 2
  ) {
    return null;
  }

  const readInteger = (
    offset: number,
  ): { value: Uint8Array; nextOffset: number } | null => {
    if (offset + 2 > der.length || der[offset] !== 0x02) return null;
    const length = der[offset + 1];
    const end = offset + 2 + length;
    if (length < 1 || length > 33 || end > der.length) return null;

    let value = der.subarray(offset + 2, end);
    // DER INTEGERs are signed. ECDSA coordinates must be positive and their
    // optional leading zero must be both necessary and unique.
    if ((value[0] & 0x80) !== 0) return null;
    if (
      value.length > 1 &&
      value[0] === 0x00 &&
      (value[1] & 0x80) === 0
    ) {
      return null;
    }
    if (value.length === 33) {
      if (value[0] !== 0x00 || (value[1] & 0x80) === 0) return null;
      value = value.subarray(1);
    }

    const normalized = new Uint8Array(32);
    normalized.set(value, 32 - value.length);
    return { value: normalized, nextOffset: end };
  };

  const r = readInteger(2);
  if (!r) return null;
  const s = readInteger(r.nextOffset);
  if (!s || s.nextOffset !== der.length) return null;

  const raw = new Uint8Array(64);
  raw.set(r.value, 0);
  raw.set(s.value, 32);
  return raw;
}

/**
 * Verify a WebAuthn assertion signature.
 * Signature base = authenticatorData || SHA-256(clientDataJSON).
 */
export async function verifyAssertionSignature(params: {
  storedPublicKeyB64: string;
  authenticatorData: Uint8Array;
  clientDataJSONBytes: Uint8Array;
  signature: Uint8Array;
}): Promise<boolean> {
  const coseBytes = coseKeyFromStored(params.storedPublicKeyB64);
  const coseKey = parseCoseKey(coseBytes);
  const { cryptoKey, verifyParams, rawSig } = await importCoseKey(coseKey);

  const clientDataHash = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      params.clientDataJSONBytes as BufferSource,
    ),
  );
  const signedData = new Uint8Array(
    params.authenticatorData.length + clientDataHash.length,
  );
  signedData.set(params.authenticatorData, 0);
  signedData.set(clientDataHash, params.authenticatorData.length);

  let sig = params.signature;
  if (rawSig) {
    // ECDSA authenticators emit DER; WebCrypto wants raw r||s.
    const normalized = derToRawEcdsa(sig);
    if (!normalized) return false;
    sig = normalized;
  }

  return await crypto.subtle.verify(
    verifyParams,
    cryptoKey,
    sig as BufferSource,
    signedData as BufferSource,
  );
}

/** SHA-256 of a UTF-8 string, returned as bytes. */
export async function sha256(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data));
}

/** Constant-time byte comparison. */
export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Resolve the allowed WebAuthn origins (exact-match allowlist). */
export function allowedWebAuthnOrigins(): string[] {
  const origins = new Set<string>();
  const fromEnv = Deno.env.get("WEBAUTHN_ORIGIN");
  if (fromEnv) {
    for (const o of fromEnv.split(",")) {
      const t = o.trim().replace(/\/+$/, "");
      if (t) origins.add(t);
    }
  }
  const frontend = Deno.env.get("FRONTEND_URL");
  if (frontend) origins.add(frontend.trim().replace(/\/+$/, ""));
  // Known production + local surfaces (kept in sync with _shared/cors.ts).
  origins.add("https://bright-path-ten.vercel.app");
  origins.add("http://localhost:8080");
  origins.add("http://localhost:3000");
  return [...origins];
}

/** Resolve the expected RP ID (registrable domain). */
export function expectedRpId(): string {
  const explicit = Deno.env.get("WEBAUTHN_RP_ID");
  if (explicit) return explicit;
  const frontend = Deno.env.get("FRONTEND_URL") || "https://app.brightpath.edu";
  return new URL(frontend).hostname;
}
