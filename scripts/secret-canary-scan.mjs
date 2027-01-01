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
 *   node scripts/secret-canary-scan.mjs --selftest
 *     INV-VERIFY-001 mutation proof: plants synthetic, obviously fake canaries
 *     (assembled at run time from non-secret parts) in temp fixture build
 *     outputs in every covered form and asserts each is detected, that clean
 *     outputs pass, and that missing/empty targets and short canaries fail.
 *
 * Wired as gate [76] in scripts/ci-local-gates.sh and in the dependency-audit
 * job of .github/workflows/security.yml. The Flutter surface is excluded until
 * a native release profile is enabled (Feature 80 release status).
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { isSecretShaped } from './check-provider-key-custody.mjs';
import { looksSecret, PUBLIC_PREFIXES } from './check-public-secret-prefix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MIN_CANARY_LENGTH = 16;
export const MIN_SECRET_NAMES = 8;
export const MIN_FILES_PER_TARGET = 1;
/** Every committed env example: they name (never hold) the server secrets. */
export const SECRET_NAME_SOURCES = [
  '.env.example',
  '.env.payment.example',
  '.env.vercel.example',
  'apps/portal/.env.example',
  'backend/.env.example',
  'backend/.env.production.example',
  'deploy/selfhost/.env.example',
  'deploy/selfhost/backup/walg.env.example',
  'load-tests/.env.example',
];
/** URL- or passkey-shaped secrets that the generic word list does not catch. */
const EXTRA_SECRET = /(^|_)DATABASE_URL$|^DIRECT_URL$|PASSKEY$/;
/** Keys a provider publishes to clients by contract. */
const PUBLIC_KEY = /(^|_)(ANON|PUBLISHABLE|PUBLIC)_KEY$/;
/** A commented-out assignment still names the variable. */
const NAME_LINE = /^[ \t]*(?:#[ \t]*)?(?:export[ \t]+)?([A-Z][A-Z0-9_]*)[ \t]*=/gm;

/**
 * Client surfaces built with canaries. `artifact` is the deployable output that
 * is scanned with the build log; it must exist and hold at least `min` files.
 */
export const CLIENT_SURFACES = {
  portal: {
    command: (out) => [
      process.execPath,
      [
        'scripts/portal-production-build.mjs',
        '--outDir',
        path.join(out, 'portal'),
        '--emptyOutDir',
      ],
    ],
    artifact: (out) => path.join(out, 'portal'),
    min: 5,
    env: {
      CI: 'true',
      NODE_ENV: 'production',
      NO_COLOR: '1',
      FORCE_COLOR: '0',
      VITE_API_URL: 'http://127.0.0.1:1/api/v1',
      VITE_SUPABASE_URL: 'http://127.0.0.1:1',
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
    env: {
      CI: 'true',
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      NODE_OPTIONS: '--max-old-space-size=4096',
      NO_COLOR: '1',
      FORCE_COLOR: '0',
      NEXT_PUBLIC_API_URL: 'http://127.0.0.1:1/api/v1',
      NEXT_PUBLIC_PORTAL_URL: 'http://127.0.0.1:8080',
    },
  },
};

/** INV-SEC-066: project current build inputs, never credential files, into a
 * fresh source tree. Vite/Next normally read .env files even with explicit env
 * values. Only dependency directories are linked; source/config bytes are copied
 * unchanged, including tracked local edits. The original checkout is untouched.
 */
export function prepareBuildSource(root, destination, files) {
  if (!files) {
    const listed = spawnSync(
      'git',
      [
        'ls-files',
        '-z',
        '--cached',
        '--others',
        '--exclude-standard',
        '--',
        'apps/portal',
        'apps/marketing',
        'packages/shared',
        'scripts',
        'package.json',
        'pnpm-lock.yaml',
        'pnpm-workspace.yaml',
        'tsconfig.json',
        'vercel.json',
      ],
      { cwd: root, encoding: 'utf8' }
    );
    if (listed.status !== 0) throw new Error('could not enumerate build source paths');
    files = listed.stdout.split('\0').filter(Boolean);
  }
  mkdirSync(destination, { recursive: false });
  for (const rel of files) {
    if (rel.split(/[\\/]/).some((part) => part.startsWith('.env'))) continue;
    if (path.isAbsolute(rel) || rel.split(/[\\/]/).includes('..'))
      throw new Error('unsafe build source path');
    const target = path.join(destination, rel);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(path.join(root, rel), target);
  }
  for (const rel of ['', 'apps/portal', 'apps/marketing', 'packages/shared']) {
    const dependencies = path.join(root, rel, 'node_modules');
    if (!existsSync(dependencies)) continue;
    mkdirSync(path.join(destination, rel), { recursive: true });
    symlinkSync(dependencies, path.join(destination, rel, 'node_modules'), 'dir');
  }
  return destination;
}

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
    for (const s of samples)
      if (forms.some((f) => s.content.includes(f)))
        leaks.push({ source: s.source, canary_index: index });
  });
  return { pass: leaks.length === 0, scanned: samples.length, leaks };
}

/** Server-secret variable names: secret-shaped, never public-prefixed. */
export function secretNamesIn(text) {
  const names = new Set();
  for (const m of text.matchAll(NAME_LINE)) {
    const name = m[1];
    if (PUBLIC_PREFIXES.some((p) => name.startsWith(p)) || PUBLIC_KEY.test(name)) continue;
    if (looksSecret(name) || EXTRA_SECRET.test(name) || isSecretShaped(name)) names.add(name);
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
  if (names.length < MIN_SECRET_NAMES)
    throw new Error(`only ${names.length} server-secret names (floor ${MIN_SECRET_NAMES})`);
  const canaryEnv = makeCanaries(names);
  const canaries = Object.values(canaryEnv);
  const absOut = path.resolve(out);
  mkdirSync(absOut, { recursive: true });
  const source = prepareBuildSource(ROOT, path.join(absOut, 'source'));
  console.log(
    'secret-canary-scan: source projection excludes all .env paths; only dependencies are linked'
  );
  let failed = false;
  for (const name of surfaces) {
    const surface = CLIENT_SURFACES[name];
    const [cmd, cmdArgs] = surface.command(absOut);
    // Turbopack refuses dependencies symlinked outside a projected workspace.
    // Next reads env files only in its app directory. Permit its normal build
    // there ONLY after a filename-only refusal of every .env path (including
    // examples); never inspect, rename or mask a credential file.
    if (
      name === 'marketing' &&
      readdirSync(path.join(ROOT, 'apps/marketing')).some((entry) => entry.startsWith('.env'))
    ) {
      throw new Error('marketing .env path present; refusing to load credential files');
    }
    // No inherited application environment or credential file reaches a build.
    const r = spawnSync(cmd, cmdArgs, {
      cwd: name === 'marketing' ? ROOT : source,
      env: {
        HOME: process.env.HOME,
        PATH: process.env.PATH,
        TMPDIR: process.env.TMPDIR,
        ...surface.env,
        ...canaryEnv,
      },
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
    const log = path.join(absOut, `${name}.build.log`);
    writeFileSync(log, `${r.stdout ?? ''}\n${r.stderr ?? ''}\n`);
    if (!`${r.stdout ?? ''}${r.stderr ?? ''}`.trim()) {
      console.error(
        `secret-canary-scan: FAIL ${name} build produced an empty log; there is nothing to scan`
      );
      failed = true;
      continue;
    }
    if (r.status !== 0) {
      console.error(
        `secret-canary-scan: FAIL ${name} build exited ${r.status ?? r.signal} (log ${log}); a failed build proves nothing`
      );
      failed = true;
      continue;
    }
    const artifact = surface.artifact(absOut);
    const { samples, underscanned } = collectTargets([artifact, log], {
      [artifact]: surface.min,
      [log]: 1,
    });
    for (const u of underscanned)
      console.error(`secret-canary-scan: FAIL ${name} removed or underscanned target ${u}`);
    const v = scanSamples(samples, canaries);
    for (const l of v.leaks)
      console.error(
        `secret-canary-scan: FAIL ${name} canary for ${names[l.canary_index]} found in ${l.source}`
      );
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
  const canaries = readFileSync(args[at + 1], 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const targets = args.filter((_, i) => i !== at && i !== at + 1);
  if (targets.length === 0) {
    console.error('secret-canary-scan: FAIL no scan target given');
    process.exit(1);
  }
  const { samples, underscanned } = collectTargets(targets);
  for (const u of underscanned)
    console.error(`secret-canary-scan: FAIL removed or underscanned target ${u}`);
  const r = scanSamples(samples, canaries);
  if (underscanned.length || !r.pass) {
    if (!r.leaks.length)
      console.error(
        `secret-canary-scan: FAIL zero population or unusable canaries (files=${r.scanned}, canaries=${canaries.length})`
      );
    for (const l of r.leaks)
      console.error(`secret-canary-scan: FAIL canary #${l.canary_index} found in ${l.source}`);
    process.exit(1);
  }
  console.log(`secret-canary-scan: PASS files=${r.scanned} canaries=${canaries.length}`);
}

/** Obviously fake canary from non-secret parts; never a real credential. */
function fakeCanary(tag) {
  return ['bpcanary', 'selftest', 'fake', tag, 'x/y z'].join('-');
}

/**
 * Hostile and clean fixture cases (INV-VERIFY-001). Every encoded form the
 * scan covers must be caught in a planted fixture artifact or build log; clean
 * outputs must pass; a missing, empty or underscanned target, an empty
 * population and an unusable canary must fail. Returns the failed case names.
 */
export function selftest() {
  const failures = [];
  const expect = (name, ok) => ok || failures.push(name);
  const canary = fakeCanary('a1');
  const other = fakeCanary('b2');
  // Fixture forms are computed here, independently of encodings(), so a
  // weakened encoder cannot also move the planted value it must find.
  const raw = canary;
  const b64 = Buffer.from(canary, 'utf8').toString('base64').replace(/=+$/, '');
  const hex = Buffer.from(canary, 'utf8').toString('hex');
  const url = encodeURIComponent(canary);
  expect('the four planted forms are distinct', new Set([raw, b64, hex, url]).size === 4);
  expect(
    'the scan covers each planted form',
    [raw, b64, hex, url].every((f) => encodings(canary).includes(f))
  );
  const dir = mkdtempSync(path.join(tmpdir(), 'brightpath-canary-selftest-'));
  try {
    const put = (rel, body) => {
      const file = path.join(dir, rel);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, body);
      return file;
    };
    const verdict = (target, canaries = [canary, other]) => {
      const { samples, underscanned } = collectTargets([target]);
      return { underscanned, ...scanSamples(samples, canaries) };
    };
    const leaked = (target, canaries) => {
      const v = verdict(target, canaries);
      return !v.pass && v.leaks.length > 0;
    };
    const planted = [
      ['raw', 'raw/assets/index.js', `const k = "${raw}";\n`],
      ['base64', 'b64/assets/chunk.js', `atob("${b64}")\n`],
      ['hex', 'hex/static/blob.bin', `0x${hex}\n`],
      ['URL-encoded', 'url/server/page.html', `<a href="/x?k=${url}">x</a>\n`],
      ['raw in a build log', 'log/portal.build.log', `vite: env ${raw}\n`],
      ['raw in a nested .next/cache file', 'next/.next/cache/webpack/p.pack', `${raw}`],
    ];
    for (const [form, rel, body] of planted) {
      put(rel, body);
      expect(`a ${form} canary is detected`, leaked(path.join(dir, rel.split('/')[0])));
    }
    // Each form alone, without the raw value present, must still be caught.
    expect(
      'base64 fixture holds no raw form',
      !readFileSync(path.join(dir, 'b64/assets/chunk.js'), 'utf8').includes(raw)
    );
    expect(
      'the second canary is detected by index',
      verdict(put('second/a.js', other)).leaks.some((l) => l.canary_index === 1)
    );
    // Small chunk geometry: the hex form starts just before the first seam.
    const size = 4 * hex.length;
    const overlap = 2 * hex.length;
    const seam = 'p'.repeat(size - 8) + hex + 'q'.repeat(size);
    const read = (start, length) => seam.slice(start, start + length);
    const chunks = chunkSamples('big.js', seam.length, read, size, overlap);
    expect('the seam canary is absent from the first chunk', !chunks[0].content.includes(hex));
    expect('large files are chunked, not skipped', chunks.length > 1);
    expect('a canary straddling a chunk seam is detected', !scanSamples(chunks, [canary]).pass);
    put('clean/assets/index.js', 'export const label = "public";\n');
    put('clean/portal.build.log', 'vite v5 building for production... done\n');
    const clean = verdict(path.join(dir, 'clean'));
    expect(
      'a clean build output passes',
      clean.pass && clean.underscanned.length === 0 && clean.scanned === 2
    );
    expect(
      'a missing target is underscanned',
      verdict(path.join(dir, 'missing')).underscanned.length === 1
    );
    mkdirSync(path.join(dir, 'empty'));
    expect(
      'an empty target is underscanned',
      verdict(path.join(dir, 'empty')).underscanned.length === 1
    );
    const floor = collectTargets([path.join(dir, 'clean')], 5);
    expect('a target under its file floor is underscanned', floor.underscanned.length === 1);
    expect('a zero population never passes', !scanSamples([], [canary]).pass);
    expect('an empty canary list never passes', !verdict(path.join(dir, 'clean'), []).pass);
    expect(
      'a short canary never passes',
      !verdict(path.join(dir, 'clean'), [canary, 'short']).pass
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const names = secretNamesIn(
    'SUPABASE_SERVICE_ROLE_KEY=\nDATABASE_URL=\nVITE_SUPABASE_URL=\nAPP_NAME=\n'
  );
  expect(
    'server-secret names are recognised',
    names.has('SUPABASE_SERVICE_ROLE_KEY') && names.has('DATABASE_URL')
  );
  expect(
    'public-prefixed and plain names are not canaried',
    !names.has('VITE_SUPABASE_URL') && !names.has('APP_NAME')
  );
  const generated = Object.values(makeCanaries(['A_SECRET', 'B_SECRET']));
  expect(
    'generated canaries are distinct and long enough',
    new Set(generated).size === 2 && generated.every((c) => c.length >= MIN_CANARY_LENGTH)
  );
  // INV-SEC-066: production builds must not load the checkout's credential
  // files. Exercise the source projection with a path-only hostile fixture;
  // the forbidden file need not exist and must never be opened.
  const source = mkdtempSync(path.join(tmpdir(), 'brightpath-build-source-test-'));
  try {
    writeFileSync(path.join(source, 'package.json'), '{"private":true}\n');
    const destination = path.join(source, 'projection');
    prepareBuildSource(source, destination, ['package.json', '.env.production']);
    expect(
      'build source preserves current manifest bytes',
      readFileSync(path.join(destination, 'package.json'), 'utf8') === '{"private":true}\n'
    );
    expect(
      'credential paths are excluded without opening them',
      !existsSync(path.join(destination, '.env.production'))
    );
    expect(
      'portal build uses only public synthetic inputs',
      CLIENT_SURFACES.portal.env.VITE_SUPABASE_URL === 'http://127.0.0.1:1'
    );
    expect(
      'marketing build uses only public synthetic inputs',
      CLIENT_SURFACES.marketing.env.NEXT_PUBLIC_API_URL === 'http://127.0.0.1:1/api/v1'
    );
  } finally {
    rmSync(source, { recursive: true, force: true });
  }
  return failures;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) {
    const failures = selftest();
    if (failures.length) {
      for (const f of failures) console.error(`secret-canary-scan: SELFTEST FAIL ${f}`);
      process.exit(1);
    }
    console.log(
      'secret-canary-scan: SELFTEST PASS fixture canaries detected in every form; clean outputs pass'
    );
    process.exit(0);
  }
  try {
    if (args[0] === 'build') buildAndScan(args.slice(1));
    else scanFiles(args);
  } catch (e) {
    console.error(`secret-canary-scan: FAIL ${e.message}`);
    process.exit(1);
  }
}
