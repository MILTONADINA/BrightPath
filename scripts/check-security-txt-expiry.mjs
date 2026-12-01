#!/usr/bin/env node
// Fails when apps/portal/public/.well-known/security.txt expires in fewer than 60 days.
// The file is hand-written (no generator exists in the repository), so this check is what
// stops it lapsing silently. RFC 9116 section 2.5.5: Expires is required and appears once.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MIN_DAYS_REMAINING = 60;
const DAY_MS = 86_400_000;

export function evaluateSecurityTxt(text, now = new Date()) {
  const fields = text.split(/\r?\n/).filter((line) => /^Expires:/i.test(line));
  if (fields.length === 0) return ['security.txt has no Expires field'];
  if (fields.length > 1) return ['security.txt must carry exactly one Expires field'];
  const value = fields[0].replace(/^Expires:\s*/i, '').trim();
  const when = /^\d{4}-\d{2}-\d{2}T/.test(value) ? new Date(value) : new Date(NaN);
  if (Number.isNaN(when.getTime())) return [`security.txt Expires is not a valid RFC 3339 date: ${value}`];
  const days = Math.floor((when.getTime() - now.getTime()) / DAY_MS);
  if (days < MIN_DAYS_REMAINING) {
    return [`security.txt expires ${value}: ${days} days left, fewer than ${MIN_DAYS_REMAINING}; extend Expires to one year ahead`];
  }
  return [];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const text = readFileSync(join(root, 'apps/portal/public/.well-known/security.txt'), 'utf8');
  const errors = evaluateSecurityTxt(text);
  for (const e of errors) console.error(`FAIL: ${e}`);
  if (errors.length > 0) process.exit(1);
  console.log('PASS: security.txt Expires is at least 60 days away');
}
