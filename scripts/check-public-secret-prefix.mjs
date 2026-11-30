#!/usr/bin/env node
/**
 * Feature 80 FR-007 / US-80.2: no secret-shaped variable may carry a public
 * build prefix (VITE_, NEXT_PUBLIC_, EXPO_PUBLIC_): those values are compiled
 * into browser bundles. Scans env examples, workflows and client sources.
 *
 * Mirrors backend/src/common/security-secret-hygiene.helper.ts (looksSecret,
 * PUBLIC_PREFIX_ALLOWLIST). A missing or underscanned root, a missing example
 * file, or a name count under MIN_NAMES FAILS: removing the scanner target
 * never prints a pass. Wired as gate [75] (INV-SEC-065) in scripts/ci-local-gates.sh
 * and in the dependency-audit job of .github/workflows/security.yml.
 * `--selftest` (INV-VERIFY-001) proves each detector fires on a hostile case
 * before the real tree is read.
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

/**
 * Every scanned root carries its own floor (INV-VERIFY-002): one healthy root
 * must not conceal a sibling that was deleted, renamed or emptied. A missing
 * root or a required example file that disappears is a removed scanner target
 * and FAILS (US-80.3), it never shrinks the population quietly.
 */
export const MIN_FILES_PER_ROOT = Object.freeze({
  '.github/workflows': 20,
  'apps/portal/src': 4000,
  'apps/marketing/src': 20,
});
export const SCAN_DIRS = Object.keys(MIN_FILES_PER_ROOT);
export const SCAN_FILES = ['.env.example', '.env.vercel.example', 'apps/portal/.env.example'];
export const MIN_NAMES = 5;
const EXT = /\.(ya?ml|tsx?|jsx?|mjs|example)$/;

function walk(dir, out) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.next')) continue;
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (EXT.test(entry)) out.push(full);
  }
}

/** Per-root file lists; a missing root is reported, never treated as empty-and-clean. */
export function collectRoots(root = ROOT, minFiles = MIN_FILES_PER_ROOT, scanFiles = SCAN_FILES) {
  const files = [];
  const underscanned = [];
  for (const [dir, min] of Object.entries(minFiles)) {
    const abs = path.join(root, dir);
    if (!existsSync(abs) || !statSync(abs).isDirectory()) {
      underscanned.push(`${dir}: missing`);
      continue;
    }
    const rootFiles = [];
    walk(abs, rootFiles);
    if (rootFiles.length < min) underscanned.push(`${dir}: ${rootFiles.length} files (floor ${min})`);
    files.push(...rootFiles);
  }
  for (const f of scanFiles) {
    if (existsSync(path.join(root, f))) files.push(path.join(root, f));
    else underscanned.push(`${f}: missing`);
  }
  return { files, underscanned };
}

export function scan(root = ROOT, options = {}) {
  const { files, underscanned } = collectRoots(root, options.minFiles, options.scanFiles);
  const found = new Map();
  for (const file of files)
    for (const name of namesIn(readFileSync(file, 'utf8'))) {
      if (!found.has(name)) found.set(name, new Set());
      found.get(name).add(path.relative(root, file));
    }
  return { files: files.length, names: found.size, underscanned, bad: violations([...found.keys()]), where: found };
}

/** Hostile cases: each must be caught, and the allowlisted public keys stay clean. */
export function selftest() {
  const failures = [];
  const expect = (name, ok) => ok || failures.push(name);
  expect('a public-prefixed service-role key is a violation', violations(['VITE_SERVICE_ROLE_KEY']).length === 1);
  expect('a public-prefixed secret is a violation', violations(['NEXT_PUBLIC_API_SECRET']).length === 1);
  expect('the allowlisted anon key is clean', violations(['VITE_SUPABASE_ANON_KEY']).length === 0);
  expect('an unprefixed secret is out of scope', violations(['SERVICE_ROLE_KEY']).length === 0);
  expect('a plain public name is clean', violations(['VITE_APP_NAME']).length === 0);
  expect('names are extracted from source text', namesIn('x = VITE_A_B + NEXT_PUBLIC_C').length === 2);
  const empty = collectRoots('/nonexistent-selftest-root');
  expect('a missing root is reported as underscanned, never clean', empty.underscanned.length >= SCAN_DIRS.length);
  return failures;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes('--selftest')) {
    const failures = selftest();
    if (failures.length) {
      for (const f of failures) console.error(`public-secret-prefix: SELFTEST FAIL ${f}`);
      process.exit(1);
    }
    console.log('public-secret-prefix: SELFTEST PASS 7 hostile cases classified');
    process.exit(0);
  }
  const r = scan();
  if (r.underscanned.length || r.names < MIN_NAMES) {
    for (const u of r.underscanned) console.error(`public-secret-prefix: FAIL removed or underscanned target ${u}`);
    console.error(`public-secret-prefix: FAIL population (files=${r.files}, names=${r.names}, floor ${MIN_NAMES} names)`);
    process.exit(1);
  }
  if (r.bad.length) {
    for (const n of r.bad) console.error(`public-secret-prefix: FAIL ${n} in ${[...r.where.get(n)].join(', ')}`);
    process.exit(1);
  }
  console.log(`public-secret-prefix: PASS files=${r.files} names=${r.names}`);
}
