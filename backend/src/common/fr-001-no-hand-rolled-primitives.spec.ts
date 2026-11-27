// INV-VERIFY-024-CLASS: Walks every backend production source and asserts none hand-rolls a cryptographic primitive outside the allowlist.
/**
 * Feature 80 FR-001: cryptography comes from maintained libraries with
 * reviewed modes; no hand-rolled primitive. Static scan of every non-spec
 * .ts file under backend/src for:
 *  - createCipheriv / createDecipheriv outside the reviewed allowlist;
 *  - the deprecated IV-less createCipher / createDecipher;
 *  - non-AEAD or deprecated cipher names (ECB, CBC/CTR/CFB/OFB without a
 *    MAC, DES/3DES, RC2/RC4, Blowfish, bare ChaCha20);
 *  - MD5 (never acceptable for keys or digests here);
 *  - Math.random on a line that names a token, key, nonce, IV, salt, secret,
 *    password or OTP;
 *  - custom XOR ciphers (XOR against a key/pad array, or XOR inside
 *    String.fromCharCode).
 *
 * KNOWN_VIOLATIONS records pre-existing findings this row did not fix
 * (owner order: list, do not edit). It is an exact ratchet: new findings
 * fail, and a fixed finding left in the list also fails.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SRC = join(__dirname, '..');

/** Files allowed to call node:crypto cipher constructors, with the reason. */
const CIPHER_ALLOWLIST: Readonly<Record<string, string>> = Object.freeze({
  'common/encryption.service.ts':
    'Field encryption service (delegates to the codec)',
  'common/field-envelope.helper.ts':
    'FR-003 versioned AES-256-GCM FieldKeyring',
  'common/encryption-envelope-codec.helper.ts':
    'FR-003 codec: AES-256-GCM, legacy read-only',
  'auth/bff-session-crypto.helper.ts':
    'ADR-005 BFF session custody, AES-256-GCM',
  'events/event-feed-cursor.service.ts':
    'O-26-1 event-feed cursor, AES-256-GCM',
  'integrations/integrations-legacy-credentials.helper.ts':
    'Read-only decoder for the retired colon-hex credential writer',
});

/** Pre-existing findings, `<file>::<rule>`; must only shrink. */
const KNOWN_VIOLATIONS: Readonly<Record<string, string>> = Object.freeze({
  'integrations/integrations-legacy-credentials.helper.ts::NON_AEAD_CIPHER':
    'aes-256-cbc without a MAC in the read-only legacy decoder (open question FR-001)',
});

type Rule =
  | 'CIPHER_OUTSIDE_ALLOWLIST'
  | 'DEPRECATED_CREATE_CIPHER'
  | 'NON_AEAD_CIPHER'
  | 'MD5'
  | 'MATH_RANDOM_SECRET'
  | 'XOR_CIPHER';

const NON_AEAD =
  /^(?:aes-\d+-(?:ecb|cbc|ctr|cfb\d*|ofb)|aes\d+|des(?:-[\w-]+)?|des3|des-ede3?(?:-[\w-]+)?|rc[24](?:-[\w-]+)?|bf(?:-[\w-]+)?|blowfish|chacha20)$/i;
/** Cipher-name literals: a cipher constructor's first argument or an `algorithm`/`cipher` binding. */
const CIPHER_LITERAL = [
  /create(?:De)?cipher(?:iv)?\(\s*['"`]([^'"`]+)['"`]/gi,
  /\b(?:algorithm|cipher)\w*\s*[:=]\s*['"`]([^'"`]+)['"`]/gi,
];

function cipherNames(text: string): string[] {
  return CIPHER_LITERAL.flatMap((re) =>
    [...text.matchAll(re)].map((m) => m[1]),
  );
}
const SECRET_WORD = /token|key|nonce|\biv\b|salt|secret|password|passcode|otp/i;

function scanText(text: string, allowCipher: boolean): Rule[] {
  const rules = new Set<Rule>();
  if (!allowCipher && /\bcreate(?:De)?cipheriv\s*\(/i.test(text))
    rules.add('CIPHER_OUTSIDE_ALLOWLIST');
  if (/\bcreate(?:De)?cipher\s*\(/i.test(text))
    rules.add('DEPRECATED_CREATE_CIPHER');
  if (cipherNames(text).some((n) => NON_AEAD.test(n)))
    rules.add('NON_AEAD_CIPHER');
  if (/createHash\(\s*['"`]md5['"`]|['"`]md5['"`]\s*\)/i.test(text))
    rules.add('MD5');
  for (const line of text.split('\n'))
    if (line.includes('Math.random') && SECRET_WORD.test(line))
      rules.add('MATH_RANDOM_SECRET');
  if (
    /\^\s*(?:key|secret|pad|keyBytes|keystream)\s*\[/i.test(text) ||
    /fromCharCode\((?:[^()]|\([^()]*\))*\^/.test(text)
  )
    rules.add('XOR_CIPHER');
  return [...rules];
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (
      name.endsWith('.ts') &&
      !name.endsWith('.spec.ts') &&
      !name.endsWith('.d.ts')
    )
      out.push(full);
  }
  return out;
}

function findViolations(): string[] {
  const found: string[] = [];
  for (const file of walk(SRC)) {
    const rel = relative(SRC, file).split(sep).join('/');
    for (const rule of scanText(
      readFileSync(file, 'utf8'),
      rel in CIPHER_ALLOWLIST,
    ))
      found.push(`${rel}::${rule}`);
  }
  return found.sort();
}

describe('FR-001 no hand-rolled cryptographic primitives', () => {
  it('backend/src findings equal the recorded pre-existing list exactly', () => {
    expect(findViolations()).toEqual(Object.keys(KNOWN_VIOLATIONS).sort());
  });

  it('every allowlisted cipher file exists and names a reason', () => {
    expect(Object.entries(CIPHER_ALLOWLIST).length).toBeGreaterThan(0);
    for (const [rel, reason] of Object.entries(CIPHER_ALLOWLIST)) {
      expect(statSync(join(SRC, rel)).isFile()).toBe(true);
      expect(reason.length).toBeGreaterThan(10);
    }
  });

  it('flags a cipher constructor outside the allowlist', () => {
    expect(scanText("createCipheriv('aes-256-gcm', k, iv)", false)).toContain(
      'CIPHER_OUTSIDE_ALLOWLIST',
    );
    expect(scanText("createCipheriv('aes-256-gcm', k, iv)", true)).toEqual([]);
  });

  it('flags deprecated and non-AEAD ciphers', () => {
    expect(scanText("createCipher('aes192', pw)", true)).toEqual(
      expect.arrayContaining(['DEPRECATED_CREATE_CIPHER', 'NON_AEAD_CIPHER']),
    );
    for (const c of [
      'aes-128-ecb',
      'aes-256-cbc',
      'des-ede3-cbc',
      'rc4',
      'bf-cbc',
      'chacha20',
    ])
      expect(scanText(`createCipheriv('${c}', k, iv)`, true)).toContain(
        'NON_AEAD_CIPHER',
      );
    expect(
      scanText("createCipheriv('chacha20-poly1305', k, iv)", true),
    ).toEqual([]);
    expect(scanText("const algorithm = 'aes-256-cbc';", true)).toContain(
      'NON_AEAD_CIPHER',
    );
    expect(scanText("const code = 'BF'; const label = 'des';", true)).toEqual(
      [],
    );
  });

  it('flags MD5, Math.random secrets and XOR ciphers', () => {
    expect(scanText("createHash('md5').update(pw)", true)).toContain('MD5');
    expect(
      scanText('const token = Math.random().toString(36);', true),
    ).toContain('MATH_RANDOM_SECRET');
    expect(scanText('const jitter = Math.random() * 1000;', true)).toEqual([]);
    expect(scanText('out[i] = data[i] ^ key[i % key.length];', true)).toContain(
      'XOR_CIPHER',
    );
    expect(
      scanText('String.fromCharCode(c.charCodeAt(0) ^ 42)', true),
    ).toContain('XOR_CIPHER');
    expect(
      scanText('diff |= a.charCodeAt(i) ^ b.charCodeAt(i);', true),
    ).toEqual([]);
  });
});
