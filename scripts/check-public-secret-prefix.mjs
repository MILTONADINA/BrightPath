#!/usr/bin/env node
/**
 * Feature 80 FR-007 / US-80.2: no secret-shaped variable may carry a public
 * build prefix (VITE_, NEXT_PUBLIC_, EXPO_PUBLIC_): those values are compiled
 * into browser bundles. Scans env examples, workflows and client sources.
 *
 * Mirrors backend/src/common/security-secret-hygiene.helper.ts (looksSecret,
 * PUBLIC_PREFIX_ALLOWLIST). A zero-file or zero-name scan FAILS: removing the
 * scanner target never prints a pass.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const PUBLIC_PREFIXES = ['VITE_', 'NEXT_PUBLIC_', 'EXPO_PUBLIC_'];
const SECRET_WORDS = ['SECRET', 'PRIVATE', 'PASSWORD', 'PASSWD', 'TOKEN', 'ENCRYPTION', 'SERVICE_ROLE', 'SIGNING', 'CREDENTIAL'];
export const ALLOWLIST = new Set([
  'VITE_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'VITE_STRIPE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
]);

export function looksSecret(name) {
  const upper = name.toUpperCase();
  if (SECRET_WORDS.some((w) => upper.includes(w))) return true;
  return /(^|_)KEY$/.test(upper) && !/(ANON|PUBLISHABLE|PUBLIC)_KEY$/.test(upper);
}

const NAME = /\b(?:VITE|NEXT_PUBLIC|EXPO_PUBLIC)_[A-Z0-9_]+\b/g;

export function namesIn(text) {
  return [...new Set(text.match(NAME) ?? [])];
}

export function violations(names) {
  return [...new Set(names)]
    .filter((n) => PUBLIC_PREFIXES.some((p) => n.startsWith(p)) && looksSecret(n) && !ALLOWLIST.has(n))
    .sort();
}

const SCAN_DIRS = ['.github/workflows', 'apps/portal/src', 'apps/marketing/src', 'apps/marketing/app'];
const SCAN_FILES = ['.env.example', '.env.vercel.example', 'apps/portal/.env.example', 'apps/marketing/.env.example'];
const EXT = /\.(ya?ml|tsx?|jsx?|mjs|example)$/;

function walk(dir, out) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.next')) continue;
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (EXT.test(entry)) out.push(full);
  }
}

export function scan(root = ROOT) {
  const files = [];
  for (const d of SCAN_DIRS) walk(path.join(root, d), files);
  for (const f of SCAN_FILES) if (existsSync(path.join(root, f))) files.push(path.join(root, f));
  const found = new Map();
  for (const file of files)
    for (const name of namesIn(readFileSync(file, 'utf8'))) {
      if (!found.has(name)) found.set(name, new Set());
      found.get(name).add(path.relative(root, file));
    }
  return { files: files.length, names: found.size, bad: violations([...found.keys()]), where: found };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const r = scan();
  if (r.files === 0 || r.names === 0) {
    console.error(`public-secret-prefix: FAIL zero population (files=${r.files}, names=${r.names})`);
    process.exit(1);
  }
  if (r.bad.length) {
    for (const n of r.bad) console.error(`public-secret-prefix: FAIL ${n} in ${[...r.where.get(n)].join(', ')}`);
    process.exit(1);
  }
  console.log(`public-secret-prefix: PASS files=${r.files} names=${r.names}`);
}
