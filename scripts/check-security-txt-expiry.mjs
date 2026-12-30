#!/usr/bin/env node
// Fails when apps/portal/public/.well-known/security.txt expires in fewer than 60 days.
// The file is hand-written (no generator exists in the repository), so this check is what
// stops it lapsing silently. RFC 9116 section 2.5.5: Expires is required and appears once;
// section 2.5.3: at least one Contact field is required.
//
//   node scripts/check-security-txt-expiry.mjs             check the committed file against today
//   node scripts/check-security-txt-expiry.mjs --selftest  INV-VERIFY-001 mutation proof: hostile
//                                                          fixtures in a temp dir under an injected
//                                                          clock (never today's date)
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MIN_DAYS_REMAINING = 60;
const DAY_MS = 86_400_000;

export function evaluateSecurityTxt(text, now = new Date()) {
  const lines = text.split(/\r?\n/);
  const errors = [];
  if (!lines.some((line) => /^Contact:\s*\S/i.test(line))) errors.push('security.txt has no Contact field');
  const fields = lines.filter((line) => /^Expires:/i.test(line));
  if (fields.length === 0) return [...errors, 'security.txt has no Expires field'];
  if (fields.length > 1) return [...errors, 'security.txt must carry exactly one Expires field'];
  const value = fields[0].replace(/^Expires:\s*/i, '').trim();
  const when = /^\d{4}-\d{2}-\d{2}T/.test(value) ? new Date(value) : new Date(NaN);
  if (Number.isNaN(when.getTime())) return [...errors, `security.txt Expires is not a valid RFC 3339 date: ${value}`];
  const days = Math.floor((when.getTime() - now.getTime()) / DAY_MS);
  if (days < MIN_DAYS_REMAINING) {
    errors.push(
      `security.txt expires ${value}: ${days} days left, fewer than ${MIN_DAYS_REMAINING}; extend Expires to one year ahead`,
    );
  }
  return errors;
}

export function checkFile(path, now = new Date()) {
  return evaluateSecurityTxt(readFileSync(path, 'utf8'), now);
}

/** Hostile and clean fixtures, written to a temp dir and read back through checkFile. */
export function selftest() {
  const NOW = new Date('2030-06-15T00:00:00Z'); // injected clock: independent of today
  const CONTACT = 'Contact: mailto:security@example.test';
  const cases = [
    { name: 'clean: one year ahead', text: `${CONTACT}\nExpires: 2031-06-15T00:00:00Z\n`, reject: null },
    { name: 'clean: exactly 60 days ahead', text: `${CONTACT}\nExpires: 2030-08-14T00:00:00Z\n`, reject: null },
    { name: 'clean: CRLF, lower-case field names', text: `contact: https://example.test/report\r\nexpires: 2031-01-01T00:00:00Z\r\n`, reject: null },
    { name: 'already expired', text: `${CONTACT}\nExpires: 2030-06-01T00:00:00Z\n`, reject: /fewer than 60/ },
    { name: 'expires too soon (59 days)', text: `${CONTACT}\nExpires: 2030-08-13T00:00:00Z\n`, reject: /59 days left/ },
    { name: 'lacks Expires', text: `${CONTACT}\nPolicy: https://example.test/p\n`, reject: /no Expires/ },
    { name: 'commented-out Expires', text: `${CONTACT}\n# Expires: 2031-06-15T00:00:00Z\n`, reject: /no Expires/ },
    { name: 'two Expires fields', text: `${CONTACT}\nExpires: 2031-06-15T00:00:00Z\nExpires: 2032-01-01T00:00:00Z\n`, reject: /exactly one/ },
    { name: 'malformed Expires', text: `${CONTACT}\nExpires: next year\n`, reject: /not a valid/ },
    { name: 'date-only Expires', text: `${CONTACT}\nExpires: 2031-06-15\n`, reject: /not a valid/ },
    { name: 'lacks Contact', text: 'Expires: 2031-06-15T00:00:00Z\n', reject: /no Contact/ },
    { name: 'empty Contact value', text: 'Contact:   \nExpires: 2031-06-15T00:00:00Z\n', reject: /no Contact/ },
    { name: 'empty file', text: '', reject: /no Contact/ },
  ];
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'security-txt-selftest-'));
  let failed = 0;
  try {
    cases.forEach((c, i) => {
      const file = join(dir, `case-${i}.txt`);
      writeFileSync(file, c.text);
      const errors = checkFile(file, NOW);
      const ok = c.reject ? errors.length > 0 && errors.some((e) => c.reject.test(e)) : errors.length === 0;
      if (!ok) {
        failed += 1;
        console.error(`SELFTEST FAIL: ${c.name} — expected ${c.reject ? `reject ${c.reject}` : 'accept'}, got ${JSON.stringify(errors)}`);
      }
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  if (failed > 0) {
    console.error(`FAIL: security.txt selftest (${failed}/${cases.length} misclassified)`);
    return 1;
  }
  console.log(`PASS: security.txt selftest (${cases.length} cases)`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--selftest')) process.exit(selftest());
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const errors = checkFile(join(root, 'apps/portal/public/.well-known/security.txt'));
  for (const e of errors) console.error(`FAIL: ${e}`);
  if (errors.length > 0) process.exit(1);
  console.log('PASS: security.txt Expires is at least 60 days away');
}
