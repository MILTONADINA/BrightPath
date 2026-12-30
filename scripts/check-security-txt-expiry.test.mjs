// Spec clause: INV-SEC-002 (portal response-header and well-known metadata layer, gate [29]); NEW-CLAUSE text in docs/evidence/fixq-tierb-gaps-20261129.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateSecurityTxt, MIN_DAYS_REMAINING } from './check-security-txt-expiry.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLE = (expires) => `Contact: mailto:security@brightpath.education\nExpires: ${expires}\n`;
const NOW = new Date('2026-11-30T00:00:00Z');

test('the floor is 60 days', () => {
  assert.equal(MIN_DAYS_REMAINING, 60);
});

test('fails when the file has no Expires field', () => {
  assert.match(evaluateSecurityTxt('Contact: mailto:a@b.c\n', NOW).join('\n'), /no Expires/);
});

test('fails when Expires is not a date', () => {
  assert.match(evaluateSecurityTxt(SAMPLE('soon'), NOW).join('\n'), /not a valid/);
});

test('fails when already expired', () => {
  assert.match(evaluateSecurityTxt(SAMPLE('2026-11-01T00:00:00Z'), NOW).join('\n'), /60/);
});

test('fails at 59 days remaining and passes at 61', () => {
  assert.equal(evaluateSecurityTxt(SAMPLE('2027-01-28T00:00:00Z'), NOW).length, 1);
  assert.deepEqual(evaluateSecurityTxt(SAMPLE('2027-01-30T00:00:00Z'), NOW), []);
});

test('fails when two Expires fields exist (RFC 9116 allows one)', () => {
  const text = `${SAMPLE('2028-01-01T00:00:00Z')}Expires: 2028-02-01T00:00:00Z\n`;
  assert.match(evaluateSecurityTxt(text, NOW).join('\n'), /exactly one/);
});

test('the committed security.txt has at least 60 days left today', () => {
  const text = readFileSync(join(root, 'apps/portal/public/.well-known/security.txt'), 'utf8');
  assert.deepEqual(evaluateSecurityTxt(text, new Date()), []);
});

test('the committed security.txt does not expire before 2027-06-01 (extended past the 2026-12-31 date)', () => {
  const text = readFileSync(join(root, 'apps/portal/public/.well-known/security.txt'), 'utf8');
  assert.deepEqual(evaluateSecurityTxt(text, new Date('2027-04-01T00:00:00Z')), []);
});
