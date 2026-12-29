#!/usr/bin/env node
/**
 * Feature 80 FR-024: the custody record of keys consumed outside backend/ is
 * bound to the names the repository consumes there. FR-023 covers backend/.
 * Names only: it reads source, workflows, templates and Compose files, never
 * an `.env` file or a value.
 *
 * Usage: node scripts/check-provider-key-custody.mjs
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { PUBLIC_PREFIXES } from './check-public-secret-prefix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RECORD = 'docs/security/PROVIDER_KEY_CUSTODY_INVENTORY.md';

/** The FR-023 shape rule; the test holds it equal to the backend helper. */
export const SECRET_WORDS = (
  'KEY KEYS APIKEY SECRET TOKEN PASS PASSWORD PASSWD PASSKEY PASSPHRASE ' +
  'CREDENTIAL CREDENTIALS PRIVATE ENCRYPTION SIGNING SALT PEPPER DSN KEYSTORE'
).split(' ');
const SECRET_PATTERN = /SERVICE_ROLE|(DATABASE|DIRECT|REDIS)_URL$|(^|_)WEBHOOK(_URL)?$/;

export const isSecretShaped = (name) =>
  name.split('_').some((word) => SECRET_WORDS.includes(word)) || SECRET_PATTERN.test(name);

/** Secret-shaped names that hold no secret, each with the reason. */
export const NOT_A_SECRET = Object.freeze({
  GENERATED_KEYS: 'a shell variable listing the names the self-host generator writes',
  JWT_SECRET_VALUE: 'a shell variable carrying the generated JWT_SECRET, recorded under that name',
  IDEMPOTENCY_KEY_REUSED: 'an error code an Edge function returns',
  PASSWORD_HASH: 'a shell variable holding a hash computed during seeding, not an input',
  AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: 'a sign-in attempt budget setting',
  AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: 'a sign-in attempt budget setting',
  AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: 'a sign-in attempt budget setting',
  AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: 'a sign-in attempt budget setting',
  AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: 'a sign-in attempt budget setting',
  AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: 'a sign-in attempt budget setting',
  BP_SEED_CREDENTIALS: 'a path to the seed credentials file',
  PRACTICE_BOOT_ROOT_KEY_ID: 'the id of a practice public root key',
  PRACTICE_BOOT_ROOT_PUBLIC_KEY: 'a public verification key',
  PURPOSE_KEY_LEGACY_DIGEST_UNTIL: 'a migration window end date',
  SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK: 'an issuance limit number',
  TOKEN_FILE: 'a path to a load-test token file',
  WALG_LIBSODIUM_KEY_TRANSFORM: 'the encoding setting of the WAL-G key',
});

/** Each scope's files, its record sections and its population floor. */
export const SCOPES = Object.freeze({
  edge: {
    sections: ['Edge functions'],
    floor: 50,
    roots: ['supabase/functions'],
    include: (rel) => rel.endsWith('.ts') && !/(\.test|_test)\.ts$|(^|\/)(tests?|__tests__)\//.test(rel),
  },
  ci: {
    sections: ['CI and release'],
    floor: 20,
    roots: ['.github'],
    include: (rel) => /\.ya?ml$/.test(rel),
  },
  selfhost: {
    sections: ['Self-host stack', 'Backup'],
    floor: 8,
    roots: ['deploy/selfhost'],
    include: (rel) =>
      !/(^|\/)tests\//.test(rel) && /(\.env\.example|docker-compose[\w.-]*\.yml|\.sh)$/.test(rel),
  },
  local: {
    sections: ['Local, test and legacy templates'],
    floor: 6,
    roots: [
      '.env.example',
      '.env.payment.example',
      '.env.vercel.example',
      'apps/portal/.env.example',
      'load-tests/.env.example',
      'supabase/config.toml',
    ],
    include: () => true,
  },
});

const NAME = '[A-Z][A-Z0-9_]*';
const all = (text, shape) => [...text.matchAll(shape)].map((m) => m[1]);
const dropLines = (text, marker) => text.replace(marker, '');

/** The names one file consumes, read the way its kind consumes them. */
export function namesIn({ path: rel, text }) {
  if (rel.endsWith('.ts')) {
    const code = dropLines(text, /^\s*(\*|\/\/|\/\*).*$/gm);
    // Any quoted secret-shaped literal counts, so a new wrapper cannot hide a read.
    return [
      ...all(code, new RegExp(`["'\`](${NAME})["'\`]`, 'g')).filter(isSecretShaped),
      ...all(code, new RegExp(`\\benv\\.(${NAME})\\b`, 'g')),
    ];
  }
  if (rel.startsWith('.github/'))
    return all(text, /\bsecrets(?:\.|\[\s*['"])([A-Za-z_]\w*)/g);
  if (rel.endsWith('.toml'))
    return all(dropLines(text, /^\s*#.*$/gm), new RegExp(`env\\((${NAME})\\)`, 'g'));
  if (/\.(sh|yml)$/.test(rel))
    // `${NAME}` and `$NAME` both expand; `$$` is the Compose escape for a literal dollar.
    return all(dropLines(text, /^\s*#.*$/gm), new RegExp(`(?<!\\$)\\$\\{?(${NAME})(?![A-Za-z0-9_])`, 'g'));
  return all(text, new RegExp(`^[ \\t]*(?:#[ \\t]*)?(?:export[ \\t]+)?(${NAME})[ \\t]*=`, 'gm'));
}

const fold = (name) => name.replace(/_V\d+$/, '');

/** Backticked names under every `## <title>...` heading; null when there is none. */
export function recordedNames(record, title) {
  const blocks = record.split(/^## /m).filter((block) => block.startsWith(title));
  if (!blocks.length) return null;
  return blocks.flatMap((block) => all(block, new RegExp(`\`(${NAME})\``, 'g')));
}

function walk(root, rel, out) {
  const full = path.join(root, rel);
  if (!existsSync(full)) return;
  if (statSync(full).isDirectory()) {
    for (const entry of readdirSync(full))
      if (entry !== 'node_modules') walk(root, `${rel}/${entry}`, out);
  } else out.push(rel);
}

export function readScope(root, scope) {
  const { roots, include } = SCOPES[scope];
  const files = [];
  for (const rel of roots) walk(root, rel, files);
  return files.filter(include).map((rel) => ({ path: rel, text: readFileSync(path.join(root, rel), 'utf8') }));
}

export function custodyGaps(population, record, scopes = SCOPES, notSecret = NOT_A_SECRET) {
  const gaps = { unrecorded: [], stale: [], missingSections: [], underscanned: [] };
  for (const [scope, { sections, floor }] of Object.entries(scopes)) {
    const files = population[scope] ?? [];
    if (files.length < floor) gaps.underscanned.push(`${scope}: ${files.length} files (floor ${floor})`);
    const recorded = new Set();
    for (const title of sections) {
      const names = recordedNames(record, title);
      if (!names) gaps.missingSections.push(`${scope}: ${title}`);
      for (const name of names ?? []) recorded.add(fold(name));
    }
    const consumed = new Set(files.flatMap(namesIn).map(fold));
    for (const name of consumed) {
      const exempt = name in notSecret || PUBLIC_PREFIXES.some((p) => name.startsWith(p));
      if (isSecretShaped(name) && !exempt && !recorded.has(name)) gaps.unrecorded.push(`${scope}: ${name}`);
    }
    for (const name of recorded) {
      const mention = new RegExp(`(?<![A-Z0-9_])${name}(?:_V\\d+)?(?![A-Z0-9_])`);
      if (files.length && isSecretShaped(name) && !files.some((f) => mention.test(f.text)))
        gaps.stale.push(`${scope}: ${name}`);
    }
  }
  for (const list of Object.values(gaps)) list.sort();
  return gaps;
}

function main() {
  const population = Object.fromEntries(Object.keys(SCOPES).map((s) => [s, readScope(ROOT, s)]));
  const gaps = custodyGaps(population, readFileSync(path.join(ROOT, RECORD), 'utf8'));
  const problems = Object.entries(gaps).flatMap(([kind, list]) => list.map((item) => `${kind}: ${item}`));
  if (problems.length) {
    console.error(`FAIL: provider key custody (${problems.length})\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  const files = Object.values(population).reduce((n, list) => n + list.length, 0);
  console.log(`PASS: provider key custody outside backend/ (${files} files, ${Object.keys(SCOPES).length} scopes)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
