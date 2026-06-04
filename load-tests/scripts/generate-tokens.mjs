#!/usr/bin/env node
/**
 * Mint a pool of Supabase access tokens for seeded load-test users and write
 * them (one JWT per line) to a file the k6 harness reads via TOKEN_FILE.
 *
 * Load tests must never hammer the auth provider, so we pre-mint once here and
 * reuse the pool across virtual users. You don't (and can't) mint 1B tokens —
 * a few thousand seeded users is plenty; each k6 VU rotates through the pool.
 *
 * Usage (Node 18+, no dependencies):
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_ANON_KEY=sb_publishable_... \
 *   USERS_FILE=./users.json   OUT=./tokens.txt \
 *   node scripts/generate-tokens.mjs
 *
 * users.json:  [{ "email": "loadtest+1@example.com", "password": "..." }, ...]
 *
 * NEVER point this at a production project. Use a dedicated staging/test
 * Supabase project seeded with throwaway users.
 */
import { readFile, writeFile } from 'node:fs/promises';

const SUPABASE_URL = process.env.SUPABASE_URL;
const ANON_KEY = process.env.SUPABASE_ANON_KEY;
const USERS_FILE = process.env.USERS_FILE || './users.json';
const OUT = process.env.OUT || './tokens.txt';
const CONCURRENCY = Number(process.env.CONCURRENCY || 20);

if (!SUPABASE_URL || !ANON_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_ANON_KEY.');
  process.exit(1);
}
if (/\bprod\b/i.test(SUPABASE_URL)) {
  console.error('[SAFETY] SUPABASE_URL looks like prod — refusing. Use staging.');
  process.exit(1);
}

const users = JSON.parse(await readFile(USERS_FILE, 'utf8'));
if (!Array.isArray(users) || users.length === 0) {
  console.error(`${USERS_FILE} must be a non-empty array of {email,password}.`);
  process.exit(1);
}

async function mint({ email, password }) {
  const res = await fetch(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    },
  );
  if (!res.ok) {
    console.warn(`  ✗ ${email}: ${res.status} ${await res.text()}`);
    return null;
  }
  const body = await res.json();
  return body.access_token || null;
}

// Bounded-concurrency pool so we don't open thousands of sockets at once.
const tokens = [];
let i = 0;
async function worker() {
  while (i < users.length) {
    const u = users[i++];
    const t = await mint(u);
    if (t) tokens.push(t);
  }
}
console.log(`Minting ${users.length} tokens from ${SUPABASE_URL} ...`);
await Promise.all(
  Array.from({ length: Math.min(CONCURRENCY, users.length) }, worker),
);

await writeFile(OUT, tokens.join('\n') + '\n', 'utf8');
console.log(`Wrote ${tokens.length}/${users.length} tokens → ${OUT}`);
if (tokens.length === 0) process.exit(2);
