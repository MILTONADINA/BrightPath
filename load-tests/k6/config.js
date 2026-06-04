// Shared configuration for the BrightPath k6 load-test harness.
//
// Everything is parameterized via environment variables (k6 `-e KEY=value` or
// real env). Nothing here is BrightPath-prod-specific by default — the harness
// refuses to run against a production host unless you explicitly opt in, so a
// 1B-user stress profile can never be pointed at live infrastructure by
// accident. See ../README.md for the scale model and run recipes.

import http from 'k6/http';
import { SharedArray } from 'k6/data';

// Treat 2xx/3xx AND 409 as "expected" for k6's built-in http_req_failed metric.
// A 409 on the sync-write path is a legitimate last-write-wins conflict under
// concurrency, not a transport failure — counting it as failed would falsely
// breach the error-rate SLO. Other 4xx/5xx still count as failures.
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 399 }, 409));

// ── Target ────────────────────────────────────────────────────────────────
// Default to a local backend; override with -e BASE_URL=https://staging...
export const BASE_URL = (__ENV.BASE_URL || 'http://localhost:3000').replace(
  /\/+$/,
  '',
);
export const API_PREFIX = __ENV.API_PREFIX || '/api/v1';

/** Build a fully-qualified API URL: api('/students') → BASE/api/v1/students */
export function api(path) {
  return `${BASE_URL}${API_PREFIX}${path.startsWith('/') ? path : `/${path}`}`;
}

// ── Production safety guard ─────────────────────────────────────────────────
// Hammering production is a DoS. The harness hard-stops if BASE_URL looks like
// a prod host unless ALLOW_PROD=1 is set deliberately. Add your prod hostnames
// here so the guard recognises them.
const PROD_HOST_PATTERNS = [
  /brightpath-backend.*\.vercel\.app/i,
  /brightpath-1-8lx7\.onrender\.com/i,
  /api\.brightpath\./i,
];

export function assertNotProd() {
  const isProd = PROD_HOST_PATTERNS.some((re) => re.test(BASE_URL));
  if (isProd && __ENV.ALLOW_PROD !== '1') {
    throw new Error(
      `[SAFETY] BASE_URL "${BASE_URL}" looks like production. Refusing to load-test it.\n` +
        `Point at a staging/local target, or set ALLOW_PROD=1 only with explicit go-ahead.`,
    );
  }
}

// ── Auth: pre-minted token pool ─────────────────────────────────────────────
// Load tests must NOT hammer the auth provider — pre-mint a pool of Supabase
// JWTs for seeded test users and pass them in. Provide either:
//   -e TOKEN_FILE=./tokens.txt   (one JWT per line)  ← preferred at scale
//   -e TOKEN=eyJ...              (single token, for smoke)
// Tokens are read once in init context and shared (copy-on-read) across VUs.
export const TOKENS = new SharedArray('jwt-pool', () => {
  if (__ENV.TOKEN_FILE) {
    return open(__ENV.TOKEN_FILE)
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 20);
  }
  if (__ENV.TOKEN) return [__ENV.TOKEN.trim()];
  return [];
});

/** Deterministically pick a token for this VU (spreads load across users). */
export function tokenForVU() {
  if (TOKENS.length === 0) return null;
  const vu = (typeof __VU === 'number' ? __VU : 1) - 1;
  return TOKENS[vu % TOKENS.length];
}

/** Standard authed JSON headers; throws if the scenario needs auth but the
 *  pool is empty, so a misconfigured run fails loudly rather than 401-storming. */
export function authHeaders() {
  const token = tokenForVU();
  if (!token) {
    throw new Error(
      '[CONFIG] This scenario needs auth but no tokens were supplied. ' +
        'Set -e TOKEN_FILE=./tokens.txt or -e TOKEN=<jwt>.',
    );
  }
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    // Mirror a low-end-Android native client (African-context default device).
    'User-Agent': 'BrightPath-LoadTest/1.0 (k6; SM-A032F)',
  };
}

// ── SLO thresholds (pass/fail gates) ────────────────────────────────────────
// A run fails (non-zero exit) when these are breached — wire into CI as a gate.
// Tunable per run: -e P95_MS=500 -e ERROR_RATE=0.005
const P95_MS = Number(__ENV.P95_MS || 800);
const P99_MS = Number(__ENV.P99_MS || 1500);
const ERROR_RATE = Number(__ENV.ERROR_RATE || 0.01);

export const THRESHOLDS = {
  http_req_failed: [`rate<${ERROR_RATE}`],
  http_req_duration: [`p(95)<${P95_MS}`, `p(99)<${P99_MS}`],
  // Per-scenario business-transaction latency (see scenarios.js custom Trends).
  'trend_attendance_sync': [`p(95)<${Number(__ENV.SYNC_P95_MS || 1000)}`],
  'trend_students_browse': [`p(95)<${P95_MS}`],
  checks: ['rate>0.99'],
};

// ── Think time ──────────────────────────────────────────────────────────────
// Real users pause between actions; zero sleep measures the server, not a
// journey. Default 1s, tune with -e THINK_MS, set 0 for raw throughput tests.
export const THINK_S = Number(__ENV.THINK_MS || 1000) / 1000;
