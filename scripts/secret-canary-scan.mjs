#!/usr/bin/env node
/**
 * Feature 80 FR-010 / US-80.2: after building a client surface with secret
 * canaries in every server-secret variable, scan the build output and build
 * logs for each canary (raw, base64, hex and URL-encoded). Any hit fails; a
 * missing or empty scan target, a failed build, or an empty or short canary
 * list also fails (US-80.3: a scanner that read nothing never prints a pass).
 *
 * Usage:
 *   node scripts/secret-canary-scan.mjs build --out <dir> [--surface portal]...
 *     Generates one random canary per server-secret name (derived from the
 *     committed env examples, never their values), builds every client surface
 *     with those canaries in its environment, writes each build log under
 *     <dir>, and scans each artifact plus its log. Canaries live only in this
 *     process and its child environments; they are never written or printed.
 *   node scripts/secret-canary-scan.mjs --canaries <file> <dir-or-file>...
 *     Scans existing targets with a caller-supplied canary file (one canary
 *     per line, >= 16 chars, generated per run and never committed).
 *
 * Wired as gate [76] in scripts/ci-local-gates.sh and in the dependency-audit
 * job of .github/workflows/security.yml. The Flutter surface is excluded until
 * a native release profile is enabled (Feature 80 release status).
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { looksSecret, PUBLIC_PREFIXES } from './check-public-secret-prefix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MIN_CANARY_LENGTH = 16;
export const MIN_SECRET_NAMES = 8;
export const MIN_FILES_PER_TARGET = 1;
/** Committed env examples that name (never hold) the server secrets. */
export const SECRET_NAME_SOURCES = ['backend/.env.example', '.env.example', '.env.vercel.example'];
/** URL- or passkey-shaped secrets that the generic word list does not catch. */
const EXTRA_SECRET = /(^|_)DATABASE_URL$|^DIRECT_URL$|PASSKEY$/;
const NAME_LINE = /^[ \t]*(?:export[ \t]+)?([A-Z][A-Z0-9_]*)[ \t]*=/gm;

/**
 * Client surfaces built with canaries. `artifact` is the deployable output that
 * is scanned with the build log; it must exist and hold at least `min` files.
 */
export const CLIENT_SURFACES = {
  portal: {
    command: (out) => [process.execPath, ['scripts/portal-production-build.mjs', '--outDir', path.join(out, 'portal'), '--emptyOutDir']],
    artifact: (out) => path.join(out, 'portal'),
    min: 5,
    env: {
      CI: 'true',
      NODE_ENV: 'production',
      NO_COLOR: '1',
      FORCE_COLOR: '0',
      VITE_API_URL: 'http://127.0.0.1:1/api/v1',
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'canary-build-publishable-placeholder',
      VITE_SUPABASE_PROJECT_ID: 'canary-build',
      VITE_ENABLE_ANALYTICS: 'false',
      VITE_ENABLE_PWA: 'false',
      VITE_ENV: 'production',
      VITE_SANDBOX: '1',
    },
  },
  marketing: {
    command: () => ['pnpm', ['--filter', 'marketing', 'build']],
    artifact: () => path.join(ROOT, 'apps/marketing/.next'),
    min: 5,
    env: { NEXT_TELEMETRY_DISABLED: '1', NODE_OPTIONS: '--max-old-space-size=4096', NO_COLOR: '1', FORCE_COLOR: '0' },
  },
};

export function encodings(value) {
  const b64 = Buffer.from(value, 'utf8').toString('base64').replace(/=+$/, '');
  return [value, b64, Buffer.from(value, 'utf8').toString('hex'), encodeURIComponent(value)];
}

export function scanSamples(samples, canaries) {
  const usable = canaries.filter((c) => c.length >= MIN_CANARY_LENGTH);
  if (!samples.length || !usable.length || usable.length !== canaries.length)
    return { pass: false, scanned: samples.length, leaks: [] };
  const leaks = [];
  usable.forEach((canary, index) => {
    const forms = encodings(canary);
    for (const s of samples) if (forms.some((f) => s.content.includes(f))) leaks.push({ source: s.source, canary_index: index });
  });
  return { pass: leaks.length === 0, scanned: samples.length, leaks };
}

/** Server-secret variable names: secret-shaped, never public-prefixed. */
export function secretNamesIn(text) {
  const names = new Set();
  for (const m of text.matchAll(NAME_LINE)) {
    const name = m[1];
    if (PUBLIC_PREFIXES.some((p) => name.startsWith(p))) continue;
    if (looksSecret(name) || EXTRA_SECRET.test(name)) names.add(name);
  }
  return names;
}

/** Every source must exist; a removed example is a removed scanner target. */
export function serverSecretNames(root = ROOT, sources = SECRET_NAME_SOURCES) {
  const names = new Set();
  const missing = [];
  for (const rel of sources) {
    const file = path.join(root, rel);
    if (!existsSync(file)) {
      missing.push(rel);
      continue;
    }
    for (const n of secretNamesIn(readFileSync(file, 'utf8'))) names.add(n);
  }
  return { names: [...names].sort(), missing };
}

/** One distinct random canary per name; 'bpcanary' + 24 hex = 32 characters. */
export function makeCanaries(names, random = (n) => randomBytes(n).toString('hex')) {
  const env = {};
  for (const name of names) env[name] = `bpcanary${random(12)}`;
  return env;
}

/** Files above this size are scanned in overlapping chunks, never skipped. */
export const CHUNK_BYTES = 16 * 1024 * 1024;
/** Overlap longer than the longest encoded canary (hex of 32 chars = 64). */
export const CHUNK_OVERLAP = 1024;

/** Overlapping chunk samples for one file, so no encoded canary straddles a seam unseen. */
export function chunkSamples(source, size, read, chunk = CHUNK_BYTES, overlap = CHUNK_OVERLAP) {
  if (size <= chunk) return [{ source, content: read(0, size) }];
  const out = [];
  for (let start = 0; start < size; start += chunk - overlap) {
    const length = Math.min(chunk, size - start);
    out.push({ source: `${source}@${start}`, content: read(start, length) });
    if (start + length >= size) break;
  }
  return out;
}

function readRange(file) {
  return (start, length) => {
    const fd = openSync(file, 'r');
    try {
      const buf = Buffer.alloc(length);
      const n = readSync(fd, buf, 0, length, start);
      return buf.subarray(0, n).toString('latin1');
    } finally {
      closeSync(fd);
    }
  };
}

/** Every file is scanned, including .next/cache and files above CHUNK_BYTES. */
function collect(target, out) {
  const st = statSync(target);
  if (st.isDirectory()) for (const e of readdirSync(target)) collect(path.join(target, e), out);
  else out.push(...chunkSamples(target, st.size, readRange(target)));
}

/** Per-target floor: a missing or near-empty target fails instead of shrinking the scan. */
export function collectTargets(targets, minFiles = MIN_FILES_PER_TARGET) {
  const samples = [];
  const underscanned = [];
  for (const t of targets) {
    if (!existsSync(t)) {
      underscanned.push(`${t}: missing`);
      continue;
    }
    const own = [];
    collect(t, own);
    const floor = typeof minFiles === 'number' ? minFiles : (minFiles[t] ?? MIN_FILES_PER_TARGET);
    if (own.length < floor) underscanned.push(`${t}: ${own.length} files (floor ${floor})`);
    samples.push(...own);
  }
  return { samples, underscanned };
}

function arg(args, flag) {
  const at = args.indexOf(flag);
  return at >= 0 ? args[at + 1] : undefined;
}

function buildAndScan(args) {
  const out = arg(args, '--out');
  if (!out) throw new Error('--out <dir> is required');
  const requested = args.filter((a, i) => args[i - 1] === '--surface');
  const surfaces = requested.length ? requested : Object.keys(CLIENT_SURFACES);
  for (const s of surfaces) if (!CLIENT_SURFACES[s]) throw new Error(`unknown surface ${s}`);
  const { names, missing } = serverSecretNames();
  if (missing.length) throw new Error(`removed secret-name source ${missing.join(', ')}`);
  if (names.length < MIN_SECRET_NAMES) throw new Error(`only ${names.length} server-secret names (floor ${MIN_SECRET_NAMES})`);
  const canaryEnv = makeCanaries(names);
  const canaries = Object.values(canaryEnv);
  const absOut = path.resolve(out);
  mkdirSync(absOut, { recursive: true });
  let failed = false;
  for (const name of surfaces) {
    const surface = CLIENT_SURFACES[name];
    const [cmd, cmdArgs] = surface.command(absOut);
    // Canaries override every inherited value, so a real server secret in the
    // runner environment can never be what this build sees.
    const r = spawnSync(cmd, cmdArgs, {
      cwd: ROOT,
      env: { ...process.env, ...surface.env, ...canaryEnv },
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
    const log = path.join(absOut, `${name}.build.log`);
    writeFileSync(log, `${r.stdout ?? ''}\n${r.stderr ?? ''}\n`);
    if (!`${r.stdout ?? ''}${r.stderr ?? ''}`.trim()) {
      console.error(`secret-canary-scan: FAIL ${name} build produced an empty log; there is nothing to scan`);
      failed = true;
      continue;
    }
    if (r.status !== 0) {
      console.error(`secret-canary-scan: FAIL ${name} build exited ${r.status ?? r.signal} (log ${log}); a failed build proves nothing`);
      failed = true;
      continue;
    }
    const artifact = surface.artifact(absOut);
    const { samples, underscanned } = collectTargets([artifact, log], { [artifact]: surface.min, [log]: 1 });
    for (const u of underscanned) console.error(`secret-canary-scan: FAIL ${name} removed or underscanned target ${u}`);
    const v = scanSamples(samples, canaries);
    for (const l of v.leaks) console.error(`secret-canary-scan: FAIL ${name} canary for ${names[l.canary_index]} found in ${l.source}`);
    if (underscanned.length || !v.pass) {
      failed = true;
      continue;
    }
    console.log(`secret-canary-scan: PASS ${name} files=${v.scanned} canaries=${canaries.length}`);
  }
  if (failed) process.exit(1);
}

function scanFiles(args) {
  const at = args.indexOf('--canaries');
  if (at < 0 || !args[at + 1]) {
    console.error('secret-canary-scan: FAIL --canaries <file> is required');
    process.exit(2);
  }
  const canaries = readFileSync(args[at + 1], 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  const targets = args.filter((_, i) => i !== at && i !== at + 1);
  if (targets.length === 0) {
    console.error('secret-canary-scan: FAIL no scan target given');
    process.exit(1);
  }
  const { samples, underscanned } = collectTargets(targets);
  for (const u of underscanned) console.error(`secret-canary-scan: FAIL removed or underscanned target ${u}`);
  const r = scanSamples(samples, canaries);
  if (underscanned.length || !r.pass) {
    if (!r.leaks.length) console.error(`secret-canary-scan: FAIL zero population or unusable canaries (files=${r.scanned}, canaries=${canaries.length})`);
    for (const l of r.leaks) console.error(`secret-canary-scan: FAIL canary #${l.canary_index} found in ${l.source}`);
    process.exit(1);
  }
  console.log(`secret-canary-scan: PASS files=${r.scanned} canaries=${canaries.length}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  try {
    if (args[0] === 'build') buildAndScan(args.slice(1));
    else scanFiles(args);
  } catch (e) {
    console.error(`secret-canary-scan: FAIL ${e.message}`);
    process.exit(1);
  }
}
