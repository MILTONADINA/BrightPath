#!/usr/bin/env node
/**
 * Feature 80 FR-010 / US-80.2: after building a client surface with secret
 * canaries in every server-secret variable, scan the build output and build
 * logs for each canary (raw, base64, hex and URL-encoded). Any hit fails; a
 * zero-file scan or an empty or short canary list also fails.
 *
 * Usage: node scripts/secret-canary-scan.mjs --canaries <file> <dir-or-file>...
 * The canary file holds one canary per line (>= 16 chars); it is generated
 * per run and never committed.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export function encodings(value) {
  const b64 = Buffer.from(value, 'utf8').toString('base64').replace(/=+$/, '');
  return [value, b64, Buffer.from(value, 'utf8').toString('hex'), encodeURIComponent(value)];
}

export function scanSamples(samples, canaries) {
  const usable = canaries.filter((c) => c.length >= 16);
  if (!samples.length || !usable.length || usable.length !== canaries.length)
    return { pass: false, scanned: samples.length, leaks: [] };
  const leaks = [];
  usable.forEach((canary, index) => {
    const forms = encodings(canary);
    for (const s of samples) if (forms.some((f) => s.content.includes(f))) leaks.push({ source: s.source, canary_index: index });
  });
  return { pass: leaks.length === 0, scanned: samples.length, leaks };
}

function collect(target, out) {
  if (!existsSync(target)) return;
  const st = statSync(target);
  if (st.isDirectory()) for (const e of readdirSync(target)) collect(path.join(target, e), out);
  else if (st.size <= 50 * 1024 * 1024) out.push({ source: target, content: readFileSync(target).toString('latin1') });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--canaries');
  if (at < 0 || !args[at + 1]) {
    console.error('secret-canary-scan: FAIL --canaries <file> is required');
    process.exit(2);
  }
  const canaries = readFileSync(args[at + 1], 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  const targets = args.filter((_, i) => i !== at && i !== at + 1);
  const samples = [];
  for (const t of targets) collect(t, samples);
  const r = scanSamples(samples, canaries);
  if (!r.pass) {
    if (!r.leaks.length) console.error(`secret-canary-scan: FAIL zero population or unusable canaries (files=${r.scanned}, canaries=${canaries.length})`);
    for (const l of r.leaks) console.error(`secret-canary-scan: FAIL canary #${l.canary_index} found in ${l.source}`);
    process.exit(1);
  }
  console.log(`secret-canary-scan: PASS files=${r.scanned} canaries=${canaries.length}`);
}
