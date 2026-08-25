// Regression test for R6-01: WebAuthn passkey login MUST verify the assertion
// signature against the registered credential public key. Before the fix, the
// verify-auth handler only compared the (attacker-controlled) challenge and
// returned success, so anyone could authenticate as any user by email.
//
// These tests build a real ES256 keypair, fabricate a registration
// attestationObject (so coseKeyFromStored can recover the public key), then
// sign a genuine assertion and assert:
//   1. a genuine signature verifies true;
//   2. a forged / tampered signature verifies FALSE (the bypass is closed);
//   3. an assertion signed with a DIFFERENT key verifies false;
//   4. authenticatorData / clientData parsing helpers behave correctly.
//
// Run: deno test --allow-read --allow-env supabase/functions/_shared/webauthn_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  b64ToBytes,
  bytesEqual,
  coseKeyFromStored,
  decodeAttestationObjectB64,
  decodeAuthenticatorDataB64,
  decodeClientDataJsonB64,
  decodeFirstCbor,
  parseAttestationObjectB64,
  parseAuthenticatorData,
  parseAuthenticatorDataB64,
  parseClientDataJsonB64,
  sha256,
  timingSafeEqualStr,
  toB64Url,
  verifyAssertionSignature,
} from "./webauthn.ts";

Deno.test("INV-SEC-007: CBOR rejects truncation, trailing bytes and excessive nesting", () => {
  for (
    const bytes of [
      new Uint8Array([0x58]), // byte-string length byte is missing
      new Uint8Array([0x42, 0x01]), // declared two bytes, supplied one
      new Uint8Array([0x00, 0x00]), // a valid item plus smuggled trailing item
      new Uint8Array([...Array(34).fill(0x81), 0x00]), // nested arrays
      new Uint8Array([0x99, 0x10, 0x01, ...Array(4097).fill(0x00)]),
      // A complete 4,097-item array: rejected by the collection ceiling, not
      // merely because the payload ended before its declared item count.
    ]
  ) {
    assertThrows(() => decodeFirstCbor(bytes));
  }
});

Deno.test("INV-SEC-007 preservation: a bounded complete CBOR object still decodes", () => {
  assertEquals(
    decodeFirstCbor(new Uint8Array([0xa1, 0x01, 0x02])),
    new Map([[1, 2]]),
  );
});

Deno.test("INV-SEC-007: malformed browser payload encodings are total failures", () => {
  for (
    const parse of [
      () => parseClientDataJsonB64("!!!!"),
      () => parseAuthenticatorDataB64("!!!!"),
      () => parseAuthenticatorDataB64(btoa("short")),
      () => parseAttestationObjectB64("!!!!"),
    ]
  ) {
    assertThrows(parse);
  }

  assertEquals(decodeClientDataJsonB64("!!!!"), { ok: false });
  assertEquals(decodeAuthenticatorDataB64("!!!!"), { ok: false });
  assertEquals(decodeAttestationObjectB64("!!!!"), { ok: false });
});

// ---------------------------------------------------------------------------
// Test fixtures: CBOR encoders + attestationObject / authData builders
// ---------------------------------------------------------------------------

function bytesToB64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function encodeUint(major: number, n: number): Uint8Array {
  if (n < 24) return new Uint8Array([(major << 5) | n]);
  if (n < 256) return new Uint8Array([(major << 5) | 24, n]);
  if (n < 65536) return new Uint8Array([(major << 5) | 25, n >> 8, n & 0xff]);
  return new Uint8Array([
    (major << 5) | 26,
    (n >>> 24) & 0xff,
    (n >>> 16) & 0xff,
    (n >>> 8) & 0xff,
    n & 0xff,
  ]);
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function rawToDerEcdsa(raw: Uint8Array): Uint8Array {
  if (raw.length !== 64) throw new Error("Expected a P-256 raw signature");
  const encodeInteger = (part: Uint8Array): Uint8Array => {
    let first = 0;
    while (first < part.length - 1 && part[first] === 0) first++;
    const value = part.subarray(first);
    const prefix = (value[0] & 0x80) !== 0
      ? new Uint8Array([0])
      : new Uint8Array();
    return concat(
      new Uint8Array([0x02, prefix.length + value.length]),
      prefix,
      value,
    );
  };
  const r = encodeInteger(raw.subarray(0, 32));
  const s = encodeInteger(raw.subarray(32));
  return concat(new Uint8Array([0x30, r.length + s.length]), r, s);
}

function cborByteString(bytes: Uint8Array): Uint8Array {
  return concat(encodeUint(2, bytes.length), bytes);
}

function cborTextString(s: string): Uint8Array {
  const b = new TextEncoder().encode(s);
  return concat(encodeUint(3, b.length), b);
}

function cborNegInt(n: number): Uint8Array {
  // n is the negative label value (e.g. -1 -> stored as 0).
  return encodeUint(1, -1 - n);
}

// Build a COSE_Key (EC2 / ES256, P-256) CBOR map for the given x/y coords.
function buildCoseKey(x: Uint8Array, y: Uint8Array): Uint8Array {
  // map(5): {1:2, 3:-7, -1:1, -2:x, -3:y}
  return concat(
    encodeUint(5, 5),
    encodeUint(0, 1),
    encodeUint(0, 2), // kty: EC2
    encodeUint(0, 3),
    cborNegInt(-7), // alg: ES256
    cborNegInt(-1),
    encodeUint(0, 1), // crv: P-256
    cborNegInt(-2),
    cborByteString(x), // x
    cborNegInt(-3),
    cborByteString(y), // y
  );
}

// Build authenticatorData with attested-credential-data (AT flag) embedding the
// COSE key — this is what an attestationObject carries at registration time.
function buildAuthData(
  rpIdHash: Uint8Array,
  flags: number,
  signCount: number,
  credentialId: Uint8Array,
  coseKey: Uint8Array,
): Uint8Array {
  const header = new Uint8Array(37);
  header.set(rpIdHash, 0);
  header[32] = flags;
  header[33] = (signCount >>> 24) & 0xff;
  header[34] = (signCount >>> 16) & 0xff;
  header[35] = (signCount >>> 8) & 0xff;
  header[36] = signCount & 0xff;
  const aaguid = new Uint8Array(16);
  const credIdLen = new Uint8Array([
    credentialId.length >> 8,
    credentialId.length & 0xff,
  ]);
  return concat(header, aaguid, credIdLen, credentialId, coseKey);
}

// Plain assertion authData (no AT flag) used during authentication.
function buildAssertionAuthData(
  rpIdHash: Uint8Array,
  flags: number,
  signCount: number,
): Uint8Array {
  const out = new Uint8Array(37);
  out.set(rpIdHash, 0);
  out[32] = flags;
  out[33] = (signCount >>> 24) & 0xff;
  out[34] = (signCount >>> 16) & 0xff;
  out[35] = (signCount >>> 8) & 0xff;
  out[36] = signCount & 0xff;
  return out;
}

function buildAttestationObject(authData: Uint8Array): Uint8Array {
  // map(3): {fmt:"none", attStmt:{}, authData:<bytes>}
  return concat(
    encodeUint(5, 3),
    cborTextString("fmt"),
    cborTextString("none"),
    cborTextString("attStmt"),
    encodeUint(5, 0),
    cborTextString("authData"),
    cborByteString(authData),
  );
}

async function exportRawCoords(
  key: CryptoKey,
): Promise<{ x: Uint8Array; y: Uint8Array }> {
  const jwk = await crypto.subtle.exportKey("jwk", key);
  return {
    x: b64ToBytes(jwk.x!),
    y: b64ToBytes(jwk.y!),
  };
}

const RP_ID = "app.brightpath.edu";

async function makeFixture() {
  const keyPair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const { x, y } = await exportRawCoords(keyPair.publicKey);
  const coseKey = buildCoseKey(x, y);
  const rpIdHash = await sha256(RP_ID);
  const credentialId = crypto.getRandomValues(new Uint8Array(16));

  // Registration attestationObject -> becomes stored public_key.
  const regAuthData = buildAuthData(
    rpIdHash,
    0x45, /* UP+UV+AT */
    0,
    credentialId,
    coseKey,
  );
  const attObj = buildAttestationObject(regAuthData);
  const storedPublicKeyB64 = bytesToB64(attObj);

  return { keyPair, rpIdHash, storedPublicKeyB64, credentialId };
}

async function signAssertion(
  privateKey: CryptoKey,
  authenticatorData: Uint8Array,
  clientDataJSONBytes: Uint8Array,
): Promise<Uint8Array> {
  const clientHash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", clientDataJSONBytes),
  );
  const signed = concat(authenticatorData, clientHash);
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    signed,
  );
  return rawToDerEcdsa(new Uint8Array(sig));
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

Deno.test("R6-01: coseKeyFromStored recovers the COSE key from a stored attestationObject", async () => {
  const f = await makeFixture();
  const cose = coseKeyFromStored(f.storedPublicKeyB64);
  assert(cose.length > 0, "expected a non-empty COSE key");
});

Deno.test("R6-01: a genuine assertion signature verifies true", async () => {
  const f = await makeFixture();
  const clientData = JSON.stringify({
    type: "webauthn.get",
    challenge: "Y2hhbGxlbmdl",
    origin: "https://bright-path-ten.vercel.app",
  });
  const clientDataBytes = new TextEncoder().encode(clientData);
  const authData = buildAssertionAuthData(f.rpIdHash, 0x05, /* UP+UV */ 5);
  const signature = await signAssertion(
    f.keyPair.privateKey,
    authData,
    clientDataBytes,
  );

  const ok = await verifyAssertionSignature({
    storedPublicKeyB64: f.storedPublicKeyB64,
    authenticatorData: authData,
    clientDataJSONBytes: clientDataBytes,
    signature,
  });
  assert(ok, "genuine signature must verify");
});

Deno.test("R6-01: a FORGED signature is rejected (the bypass is closed)", async () => {
  const f = await makeFixture();
  const clientDataBytes = new TextEncoder().encode(
    JSON.stringify({
      type: "webauthn.get",
      challenge: "Y2hhbGxlbmdl",
      origin: "https://x",
    }),
  );
  const authData = buildAssertionAuthData(f.rpIdHash, 0x05, 5);
  // Deterministic, well-formed DER with invalid r=1 and s=1 coordinates.
  const forged = new Uint8Array([
    0x30,
    0x06,
    0x02,
    0x01,
    0x01,
    0x02,
    0x01,
    0x01,
  ]);

  const ok = await verifyAssertionSignature({
    storedPublicKeyB64: f.storedPublicKeyB64,
    authenticatorData: authData,
    clientDataJSONBytes: clientDataBytes,
    signature: forged,
  });
  assertFalse(ok, "a forged signature must NOT verify");
});

Deno.test("R6-01: malformed ECDSA signatures fail closed without throwing", async () => {
  const f = await makeFixture();
  const clientDataBytes = new TextEncoder().encode(
    JSON.stringify({
      type: "webauthn.get",
      challenge: "Y2hhbGxlbmdl",
      origin: "https://x",
    }),
  );
  const authData = buildAssertionAuthData(f.rpIdHash, 0x05, 5);
  const malformed = [
    new Uint8Array(),
    new Uint8Array([0x30]),
    new Uint8Array([0x30, 0x06, 0x02, 0x01, 0x01]),
    new Uint8Array([0x30, 0x07, 0x02, 0x01, 0x01, 0x02, 0x01, 0x01, 0x00]),
    new Uint8Array([0x30, 0x06, 0x02, 0x01, 0x80, 0x02, 0x01, 0x01]),
    new Uint8Array([0x30, 0x07, 0x02, 0x02, 0x00, 0x01, 0x02, 0x01, 0x01]),
    new Uint8Array(64),
  ];

  for (const signature of malformed) {
    const ok = await verifyAssertionSignature({
      storedPublicKeyB64: f.storedPublicKeyB64,
      authenticatorData: authData,
      clientDataJSONBytes: clientDataBytes,
      signature,
    });
    assertFalse(ok, "malformed signatures must fail closed");
  }
});

Deno.test("R6-01: a signature from a DIFFERENT key is rejected", async () => {
  const f = await makeFixture();
  const attacker = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const clientDataBytes = new TextEncoder().encode(
    JSON.stringify({
      type: "webauthn.get",
      challenge: "Y2hhbGxlbmdl",
      origin: "https://x",
    }),
  );
  const authData = buildAssertionAuthData(f.rpIdHash, 0x05, 5);
  // Sign with the attacker's key but present the victim's stored public key.
  const sig = await signAssertion(
    attacker.privateKey,
    authData,
    clientDataBytes,
  );

  const ok = await verifyAssertionSignature({
    storedPublicKeyB64: f.storedPublicKeyB64,
    authenticatorData: authData,
    clientDataJSONBytes: clientDataBytes,
    signature: sig,
  });
  assertFalse(ok, "a signature from a non-registered key must NOT verify");
});

Deno.test("R6-01: tampered authenticatorData invalidates the signature", async () => {
  const f = await makeFixture();
  const clientDataBytes = new TextEncoder().encode(
    JSON.stringify({
      type: "webauthn.get",
      challenge: "Y2hhbGxlbmdl",
      origin: "https://x",
    }),
  );
  const authData = buildAssertionAuthData(f.rpIdHash, 0x05, 5);
  const sig = await signAssertion(
    f.keyPair.privateKey,
    authData,
    clientDataBytes,
  );

  // Flip the signCount in the authData AFTER signing.
  const tampered = authData.slice();
  tampered[36] = 0x09;

  const ok = await verifyAssertionSignature({
    storedPublicKeyB64: f.storedPublicKeyB64,
    authenticatorData: tampered,
    clientDataJSONBytes: clientDataBytes,
    signature: sig,
  });
  assertFalse(ok, "tampered authenticatorData must invalidate the signature");
});

Deno.test("parseAuthenticatorData extracts flags, signCount and rpIdHash", async () => {
  const rpIdHash = await sha256(RP_ID);
  const authData = buildAssertionAuthData(rpIdHash, 0x05, 42);
  const parsed = parseAuthenticatorData(authData);
  assert(bytesEqual(parsed.rpIdHash, rpIdHash));
  assert(parsed.userPresent);
  assert(parsed.userVerified);
  assertEquals(parsed.signCount, 42);
});

Deno.test("base64url normalization and timing-safe compare", () => {
  assertEquals(toB64Url("a+b/c=="), "a-b_c");
  assert(timingSafeEqualStr("Y2hhbGxlbmdl", toB64Url("Y2hhbGxlbmdl")));
  assertFalse(timingSafeEqualStr("abc", "abd"));
  assertFalse(timingSafeEqualStr("abc", "abcd"));
});

Deno.test("b64ToBytes decodes both base64 and base64url", () => {
  const std = b64ToBytes("Zm9vYmFy"); // "foobar"
  const url = b64ToBytes("Zm9vYmFy");
  assertEquals(new TextDecoder().decode(std), "foobar");
  assertEquals(new TextDecoder().decode(url), "foobar");
  // base64url with '-'/'_' and no padding
  const mixed = b64ToBytes(toB64Url(btoa("ÿþý")));
  assertEquals(mixed.length, 3);
});
