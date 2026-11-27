/**
 * Attack-payload corpus, run against the REAL validators.
 *
 * WHAT THIS FILE USED TO BE. Its only imports were `vitest` and `zod`. Every
 * suite built its own schema in-file and then asserted that schema:
 *
 *   const nameSchema = z.string().min(1).max(100).regex(/^[\p{L}\s'-]+$/u);
 *   it('should reject script injection in names', () => {
 *     expect(() => nameSchema.parse("<script>alert(1)</script>")).toThrow();
 *   });
 *
 * That is a test of zod, not of BrightPath. It shared a NAME with a real module
 * (src/lib/input-validation.ts) while importing nothing from it, so it could not
 * fail if that module's schemas were deleted, loosened, or never used — and its
 * inline copies had already drifted from the real ones (the inline name regex
 * was `\p{L}` Unicode; the shipped `nameSchema` is ASCII `[a-zA-Z]`).
 *
 * WHAT IT IS NOW. The same attack payloads, aimed at the exports that actually
 * guard portal input:
 *   - src/lib/input-validation.ts — emailSchema, nameSchema, scoreSchema,
 *     uuidSchema, sanitizeHtml, sanitizeFilename, sanitizeSqlLike
 *   - src/lib/security.ts — isValidEmail, sanitizeString, sanitizeUrl,
 *     escapeSQLWildcards
 *
 * WHY IT IS NOT REDUNDANT with src/tests/lib/input-validation.test.ts and
 * src/tests/lib/security.test.ts. Those cover the happy path and generic
 * malformed input ('John123', 'not-a-uuid', 'ftp://…'). This file covers the
 * hostile inputs specifically: a regex widened to admit '<' would still reject
 * 'John123' and keep those suites green while opening a stored-XSS hole here.
 *
 * WHAT ENFORCES THESE INVARIANTS FOR REAL — not this file, and not the portal:
 *   - SQL injection is prevented by parameterisation in Prisma/PostgREST, never
 *     by client-side string checks. `sanitizeSqlLike`/`escapeSQLWildcards` only
 *     stop a user's '%'/'_' from being read as LIKE wildcards.
 *   - Every field validated here is re-validated by a class-validator DTO on the
 *     NestJS endpoint; the portal checks are UX, the backend check is the gate.
 */

import { describe, it, expect } from 'vitest';
import {
  emailSchema,
  nameSchema,
  scoreSchema,
  uuidSchema,
  sanitizeHtml,
  sanitizeFilename,
  sanitizeSqlLike,
} from '@/lib/input-validation';
import {
  isValidEmail,
  sanitizeString,
  sanitizeUrl,
  escapeSQLWildcards,
} from '@/lib/security';

const XSS_PAYLOADS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '<svg/onload=alert(1)>',
  'javascript:alert(document.cookie)',
  '<iframe src="javascript:alert(1)">',
];

const SQLI_PAYLOADS = [
  "'; DROP TABLE users--",
  "1' OR '1'='1",
  "admin'--",
  "' UNION SELECT password FROM profiles--",
];

/**
 * The subset of SQLI_PAYLOADS carrying a character outside the person-name
 * charset (`;`, `=`, a digit), which `nameSchema` therefore rejects.
 */
const SQLI_OUTSIDE_NAME_CHARSET = ["'; DROP TABLE users--", "1' OR '1'='1"];

/**
 * The subset built ONLY from characters a real surname legitimately contains —
 * letters, spaces, apostrophes, hyphens. `nameSchema` accepts these, correctly:
 * rejecting them would reject O'Brien and Mary-Jane. See the assertion below.
 */
const SQLI_INSIDE_NAME_CHARSET = ["admin'--", "' UNION SELECT password FROM profiles--"];

describe('emailSchema / isValidEmail — hostile addresses', () => {
  it('rejects markup smuggled through the address', () => {
    expect(emailSchema.safeParse('admin@<script>alert(1)</script>').success).toBe(false);
    expect(isValidEmail('admin@<script>alert(1)</script>')).toBe(false);
  });

  it('rejects SQL fragments in the local part', () => {
    expect(emailSchema.safeParse("'; DROP TABLE--@example.com").success).toBe(false);
    expect(isValidEmail("'; DROP TABLE--@example.com")).toBe(false);
  });

  it('rejects path traversal in the local part', () => {
    expect(emailSchema.safeParse('../../etc/passwd@example.com').success).toBe(false);
    expect(isValidEmail('../../etc/passwd@example.com')).toBe(false);
  });

  it('rejects a header-injection attempt (CRLF in the address)', () => {
    // A newline reaching an email header would let a caller inject Bcc:.
    expect(emailSchema.safeParse('user@example.com\nBcc: victim@evil.com').success).toBe(false);
    expect(isValidEmail('user@example.com\r\nBcc: victim@evil.com')).toBe(false);
  });

  it('still accepts the legitimate addresses schools actually use', () => {
    expect(emailSchema.safeParse('user@example.com').success).toBe(true);
    expect(emailSchema.safeParse('john.doe@school.edu').success).toBe(true);
    expect(emailSchema.safeParse('admin+test@domain.co.uk').success).toBe(true);
  });
});

describe('nameSchema — hostile person names', () => {
  it.each(XSS_PAYLOADS)('rejects XSS payload %s', (payload) => {
    expect(nameSchema.safeParse(payload).success).toBe(false);
  });

  it.each(SQLI_OUTSIDE_NAME_CHARSET)('rejects SQL payload %s', (payload) => {
    expect(nameSchema.safeParse(payload).success).toBe(false);
  });

  it.each(SQLI_INSIDE_NAME_CHARSET)(
    'ACCEPTS %s — and that is correct, because charset filtering is not the SQL defence',
    (payload) => {
      // Documented on purpose, so nobody "hardens" this by banning apostrophes
      // and hyphens and breaks O'Brien / Mary-Jane for every school on the
      // platform. A name made only of letters, spaces, ' and - is
      // indistinguishable from a surname, so no name validator can reject it.
      // SQL injection is stopped where it is actually stopped: Prisma/PostgREST
      // send values as bound parameters, never as concatenated SQL, and the
      // NestJS DTO re-validates the field server-side.
      expect(nameSchema.safeParse(payload).success).toBe(true);
    },
  );

  it('rejects template-injection and null-byte payloads', () => {
    expect(nameSchema.safeParse('{{7*7}}').success).toBe(false);
    expect(nameSchema.safeParse('${7*7}').success).toBe(false);
    expect(nameSchema.safeParse('John\u0000Doe').success).toBe(false);
  });

  it('admits no angle bracket, quote, backslash or ampersand at all', () => {
    for (const ch of ['<', '>', '"', '`', '\\', '&', '/', ';', '(', ')', '=']) {
      expect(nameSchema.safeParse(`John${ch}Doe`).success).toBe(false);
    }
  });

  it('still accepts the punctuation real names carry', () => {
    // NOTE: the shipped nameSchema is ASCII-only (`[a-zA-Z\s'-]`), so accented
    // and non-Latin names ('José García', 'Njoroge Wa Ngũgĩ') are rejected —
    // a real gap against the 54-country requirement, tracked separately. It is
    // deliberately NOT asserted here, in either direction, so that widening the
    // charset to Unicode does not have to fight this test.
    expect(nameSchema.safeParse('John Doe').success).toBe(true);
    expect(nameSchema.safeParse("Mary-Jane O'Brien").success).toBe(true);
  });
});

describe('uuidSchema — id fields as an injection vector', () => {
  it.each([...SQLI_PAYLOADS, '../../etc/passwd', '<script>alert(1)</script>', '*'])(
    'rejects %s where a uuid is expected',
    (payload) => {
      expect(uuidSchema.safeParse(payload).success).toBe(false);
    },
  );

  it('accepts a well-formed uuid', () => {
    expect(uuidSchema.safeParse('550e8400-e29b-41d4-a716-446655440000').success).toBe(true);
  });
});

describe('scoreSchema — numeric bounds cannot be walked out of', () => {
  it('rejects out-of-range and non-finite scores', () => {
    expect(scoreSchema.safeParse(-1).success).toBe(false);
    expect(scoreSchema.safeParse(101).success).toBe(false);
    expect(scoreSchema.safeParse(999).success).toBe(false);
    expect(scoreSchema.safeParse(Infinity).success).toBe(false);
    expect(scoreSchema.safeParse(-Infinity).success).toBe(false);
    expect(scoreSchema.safeParse(NaN).success).toBe(false);
  });

  it('accepts the inclusive bounds', () => {
    expect(scoreSchema.safeParse(0).success).toBe(true);
    expect(scoreSchema.safeParse(100).success).toBe(true);
  });
});

describe('sanitizeUrl — protocol allowlist', () => {
  it.each([
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'file:///etc/passwd',
    'vbscript:msgbox(1)',
    'ftp://example.com/x',
    'not a url at all',
  ])('rejects %s', (url) => {
    expect(sanitizeUrl(url)).toBeNull();
  });

  it('accepts http and https', () => {
    expect(sanitizeUrl('https://example.com/path?q=1')).toBe('https://example.com/path?q=1');
    expect(sanitizeUrl('http://localhost:3000/api')).toBe('http://localhost:3000/api');
  });
});

describe('sanitizeHtml / sanitizeString — free text that reaches the DOM', () => {
  // Feature 79 FR-006/FR-007: free text is kept as text and encoded by React
  // on render; no single-regex strip. Only control characters are removed.
  it.each(XSS_PAYLOADS)('keeps %s as inert text', (payload) => {
    for (const cleaned of [sanitizeHtml(payload), sanitizeString(payload)]) {
      expect(cleaned).toBe(payload.trim());
    }
  });

  it('leaves ordinary prose untouched', () => {
    expect(sanitizeHtml('Term 2 report card')).toBe('Term 2 report card');
    expect(sanitizeString('Term 2 report card')).toBe('Term 2 report card');
  });
});

describe('sanitizeFilename — upload names cannot escape their directory', () => {
  it.each([
    '../../etc/passwd',
    '..\\..\\windows\\system32\\config',
    '/absolute/path/file.pdf',
    'report<script>.pdf',
  ])('neutralises %s', (name) => {
    const safe = sanitizeFilename(name);
    expect(safe).not.toContain('/');
    expect(safe).not.toContain('\\');
    expect(safe).not.toContain('<');
    expect(safe).not.toContain('>');
  });

  it('preserves a legitimate filename', () => {
    expect(sanitizeFilename('report-2026.pdf')).toBe('report-2026.pdf');
  });
});

describe('sanitizeSqlLike / escapeSQLWildcards — user text used in a LIKE search', () => {
  it('escapes the wildcards so a search cannot widen itself to every row', () => {
    expect(sanitizeSqlLike('%')).toBe('\\%');
    expect(sanitizeSqlLike('_')).toBe('\\_');
    expect(sanitizeSqlLike('100%_off')).toBe('100\\%\\_off');
    expect(escapeSQLWildcards('%')).toContain('\\%');
    expect(escapeSQLWildcards('_')).toContain('\\_');
  });

  it('escapes the escape character itself', () => {
    expect(sanitizeSqlLike('a\\b')).toBe('a\\\\b');
  });

  it('leaves an ordinary search term unchanged', () => {
    expect(sanitizeSqlLike('Wanjiku')).toBe('Wanjiku');
  });
});
