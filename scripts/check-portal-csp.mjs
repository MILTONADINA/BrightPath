#!/usr/bin/env node
// Gate [29], INV-SEC-002: the portal CSP is singular, profile-driven and narrow.
//
// Amended with INV-SEC-002 under feature 79 FR-009 / FR-010 and O-79-2. Provider
// origins now come from the active release profile, and no provider origin is
// mandatory (Stripe included). FIRST_SCHOOL_PORTAL_V1 lists none.
//
// The repository-ROOT vercel.json is the one authoritative portal header layer:
// the root `.vercel/project.json` is the linked project (`bright-path`), and
// apps/portal/.vercel is empty, so Vercel applies the root file. Auditing only
// apps/portal/vercel.json is how this gate once reported PASS while production
// served `script-src 'unsafe-inline'`. apps/portal/vercel.json must therefore
// define NO header at all, so two layers can never intersect (FR-010). If the
// project's Root Directory is ever repointed, move the headers block across and
// this gate's AUTHORITATIVE_CONFIG with it, as one reviewed change.
//
// Checked-in header files are inventory, not evidence (FR-011). This gate does
// not replace the deployed-response capture evaluated by
// backend/src/common/security-content/header-policy.helper.ts.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import process from 'node:process';
import { basename, dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { inventoryErrors } from './selfhost-portal-policy.mjs';

export const AUTHORITATIVE_CONFIG = 'vercel.json';
export const NON_AUTHORITATIVE_CONFIGS = ['apps/portal/vercel.json'];
const PAGES_HEADERS_PATH = 'apps/portal/cloudflare/_headers';

/** Local production-build conformance adapter, NOT deployed-response evidence
 * (FR-009/FR-011/FR-012, INV-SEC-002). Serve unchanged artifact bytes with the
 * canonical header inventory, never Playwright response overrides or a dev
 * server. No backend proxy, provider traffic, authenticated data or write path.
 */
export async function startPortalPolicyBuildServer(dist) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const config = JSON.parse(await readFile(resolve(root, AUTHORITATIVE_CONFIG), 'utf8'));
  const errors = auditPortalCsp({ authoritative: config });
  if (errors.length) throw new Error(errors.join('\n'));
  for (const row of config.headers) {
    if (!['/(.*)', '/assets/(.*)'].includes(row.source))
      throw new Error(`unsupported local header route ${row.source}`);
  }
  const directory = resolve(dist);
  await readFile(resolve(directory, 'index.html'));
  const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
  };
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      for (const row of config.headers) {
        if (row.source === '/(.*)' || url.pathname.startsWith('/assets/')) {
          for (const header of row.headers) response.setHeader(header.key, header.value);
        }
      }
      if (
        !['GET', 'HEAD'].includes(request.method) ||
        /^\/(?:api|storage)(?:\/|$)/.test(url.pathname)
      ) {
        response.writeHead(request.method === 'POST' ? 405 : 404, { 'Cache-Control': 'no-store' });
        response.end();
        return;
      }
      const file = resolve(
        directory,
        url.pathname === '/' ? 'index.html' : `.${decodeURIComponent(url.pathname)}`
      );
      if (!file.startsWith(directory + sep)) throw new Error('outside build');
      let body;
      let extension = extname(file);
      try {
        body = await readFile(file);
      } catch {
        if (extension) {
          response.writeHead(404, { 'Cache-Control': 'no-store' });
          response.end();
          return;
        }
        body = await readFile(resolve(directory, 'index.html'));
        extension = '.html';
      }
      response.setHeader('Content-Type', mime[extension] ?? 'application/octet-stream');
      if (!response.hasHeader('Cache-Control')) response.setHeader('Cache-Control', 'no-cache');
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      response.writeHead(400, { 'Cache-Control': 'no-store' });
      response.end();
    }
  });
  await new Promise((ready, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', ready);
  });
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () =>
      new Promise((done, reject) => server.close((error) => (error ? reject(error) : done()))),
  };
}

// ---------------------------------------------------------------------------
// ROLLOUT SWITCH (feature 79 "Rollout, Migration & Feature Flags").
//
//   5 = report-only window (current). vercel.json carries the enforced legacy
//       policy AND exactly one Content-Security-Policy-Report-Only header
//       holding the narrowed target policy. The legacy policy is frozen: it
//       may only lose sources (move toward the target), never gain one.
//   6 = enforce. To switch, in ONE reviewed change:
//       (a) copy the Content-Security-Policy-Report-Only value into the
//           Content-Security-Policy value in vercel.json and delete the
//           Report-Only header entry;
//       (b) mirror that in apps/portal/cloudflare/_headers (INV-SEC-048);
//       (c) set CSP_ROLLOUT_STEP below to 6, and delete LEGACY_ENFORCED_SOURCES;
//       (d) update docs/architecture/CSP_NOTES.md.
//       Preconditions, in docs/architecture/CSP_NOTES.md: no first-party report-only
//       violation is still open, the index.html loading-shell <style> no longer
//       ships inline, the portal no longer calls Supabase from the browser
//       (ADR-005), and the web fonts are self-hosted or the profile lists their
//       origins.
//   Step 7 (HSTS preload) is out of scope here and stays deferred until LB-29.
// ---------------------------------------------------------------------------
export const CSP_ROLLOUT_STEP = 5;

// The release profile this build ships, and the CSP origins each profile
// admits. This mirrors the profile documents (FIRST_SCHOOL_PORTAL_V1 section 8:
// no payment, SMS, analytics or browser telemetry provider; O-79-2: release 1
// lists no provider origin). When ADR-007 signed profiles activate, this table
// is read from the signed profile instead. An unknown profile fails closed.
export const ACTIVE_PROFILE = 'FIRST_SCHOOL_PORTAL_V1';
export const PROFILE_CSP_ORIGINS = Object.freeze({
  FIRST_SCHOOL_PORTAL_V1: Object.freeze({
    // The NestJS business API host the portal calls (VITE_API_URL). LB-29
    // replaces it with the approved domain; the change is one reviewed edit.
    backendApiOrigins: Object.freeze(['https://brightpath-backend-delta.vercel.app']),
    providerOrigins: Object.freeze([]),
  }),
});

// The one Supabase project host the production portal still reaches from the
// browser: the backend issues Storage upload capabilities with
// createSignedUploadUrl (backend/src/files/*), and the portal PUTs the bytes to
// that exact URL (apps/portal/src/lib/api/file-reservation.ts). It is the
// production project ref also pinned by apps/portal/e2e/supabase-target.ts.
// INV-SEC-085: a wildcard `*.supabase.co` would admit every attacker-created
// project, so only this exact origin is admitted.
export const SUPABASE_PROJECT_ORIGIN = 'https://goyccjlekcczyyjipcqx.supabase.co';

// INV-SEC-085: hosts that serve arbitrary third-party-published files (npm and
// GitHub mirrors). Admitting one in script-src lets an XSS foothold load any
// script an attacker publishes, which defeats `'self'`.
export const PUBLIC_PACKAGE_CDN_HOSTS = Object.freeze([
  'cdn.jsdelivr.net',
  'unpkg.com',
  'cdnjs.cloudflare.com',
  'esm.sh',
  'cdn.skypack.dev',
  'ga.jspm.io',
  'raw.githubusercontent.com',
]);

// INV-SEC-085: directives through which a script can send data or fetch code.
// A wildcard host in any of them admits attacker-registrable subdomains.
const ACTIVE_FETCH_DIRECTIVES = new Set([
  'default-src',
  'script-src',
  'script-src-elem',
  'connect-src',
  'frame-src',
  'child-src',
  'worker-src',
  'form-action',
]);

// Step 5 only: the enforced policy ceiling. It started as the policy that
// stood when the report-only window opened and has only been narrowed since
// (INV-SEC-085: the public package CDN, the unused Flutterwave/Paystack,
// SMS, mobile-money, email and social origins, and the `*.supabase.co`
// wildcard were removed). The enforced policy may drop these sources, never
// add others. Deleted at step 6.
export const LEGACY_ENFORCED_SOURCES = Object.freeze({
  'default-src': ["'self'"],
  'script-src': ["'self'", 'https://js.stripe.com'],
  'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
  'img-src': ["'self'", 'data:', 'https:', 'blob:'],
  'connect-src': [
    "'self'",
    SUPABASE_PROJECT_ORIGIN,
    'https://brightpath-backend-delta.vercel.app',
    'https://api.stripe.com',
    'https://m.stripe.com',
    'https://checkout.stripe.com',
  ],
  'frame-src': ["'self'", 'https://js.stripe.com', 'https://hooks.stripe.com'],
  'worker-src': ["'self'", 'blob:'],
  'frame-ancestors': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'object-src': ["'none'"],
  'media-src': ["'self'"],
  'manifest-src': ["'self'"],
});

const CSP_KEY = 'content-security-policy';
const CSP_REPORT_ONLY_KEY = 'content-security-policy-report-only';

/**
 * Vercel route patterns that actually cover every page. A policy attached to a
 * path nothing requests must not count as the authoritative CSP: changing ONLY
 * the source to `/never-requested-path/(.*)` once still exited 0.
 */
const CATCH_ALL_SOURCES = new Set(['/(.*)', '/:path*', '/(.*)?', '/(.*)/?']);

const KEYWORD_SOURCES = new Set(["'self'", "'none'", "'strict-dynamic'", "'report-sample'"]);
const UNSAFE_SOURCES = new Set([
  "'unsafe-inline'",
  "'unsafe-eval'",
  "'wasm-unsafe-eval'",
  "'unsafe-hashes'",
  "'unsafe-allow-redirects'",
]);
const BROAD_SOURCES = new Set(['*', 'http:', 'https:', 'ws:', 'wss:']);
const PASSIVE_SCHEME_DIRECTIVES = new Set(['img-src', 'font-src', 'media-src']);
const REPORTING_DIRECTIVES = new Set(['report-uri', 'report-to']);
const NONCE_OR_HASH = /^'(nonce-[A-Za-z0-9+/=_-]+|sha(256|384|512)-[A-Za-z0-9+/=]+)'$/;

/** Every header entry with the given key, with the route source it is attached to. */
export function collectHeaders(config, key) {
  if (!config || !Array.isArray(config.headers)) return [];
  return config.headers.flatMap((route) => {
    if (!route || !Array.isArray(route.headers)) return [];
    return route.headers
      .filter((header) => typeof header?.key === 'string' && header.key.toLowerCase() === key)
      .map((header) => ({ source: route.source, value: header.value }));
  });
}

/** Parse a CSP value. A repeated directive is a malformed policy. */
export function parseDirectives(value) {
  const directives = new Map();
  const duplicates = [];
  for (const rawDirective of String(value).split(';')) {
    const [name, ...sources] = rawDirective.trim().split(/\s+/).filter(Boolean);
    if (!name) continue;
    const key = name.toLowerCase();
    if (directives.has(key)) duplicates.push(key);
    else directives.set(key, sources);
  }
  return { directives, duplicates };
}

function exactHttpsOrigin(source) {
  try {
    const url = new URL(source);
    if (url.protocol !== 'https:') return null;
    return url.origin === source ? url.origin : null;
  } catch {
    return null;
  }
}

/** The origins a profile admits as host sources. Unknown profile: null. */
export function admittedOrigins(profileName) {
  const profile = PROFILE_CSP_ORIGINS[profileName];
  if (!profile) return null;
  return new Set([...profile.backendApiOrigins, ...profile.providerOrigins]);
}

/**
 * The narrowed target policy (report-only in step 5, enforced in step 6) must
 * match the active profile exactly: 'self', the backend API host, and the
 * profile's provider origins; no wildcard, scheme-wide or unsafe source.
 */
export function auditTargetPolicy(label, value, profileName) {
  const errors = [];
  const admitted = admittedOrigins(profileName);
  if (!admitted) return [`unknown release profile "${profileName}" (fail closed)`];
  if (typeof value !== 'string' || value.trim() === '') return [`${label}: empty policy value`];

  const { directives, duplicates } = parseDirectives(value);
  for (const name of duplicates)
    errors.push(`${label}: directive ${name} is defined more than once`);

  const exactly = (name, expected) => {
    const sources = directives.get(name);
    if (!sources || sources.join(' ') !== expected) {
      errors.push(`${label}: ${name} must be exactly ${expected}`);
    }
  };
  exactly('default-src', "'self'");
  exactly('object-src', "'none'");
  exactly('frame-ancestors', "'none'");
  for (const name of ['script-src', 'base-uri', 'form-action']) {
    if (!directives.has(name)) errors.push(`${label}: missing ${name}`);
  }

  for (const [name, sources] of directives) {
    if (REPORTING_DIRECTIVES.has(name)) {
      errors.push(`${label}: ${name} is not permitted in the production policy (O-79-7)`);
      continue;
    }
    for (const source of sources) {
      const reason = targetSourceViolation(name, source, admitted);
      if (reason) errors.push(`${label}: ${name} ${source}: ${reason}`);
    }
  }
  return errors;
}

function targetSourceViolation(directive, source, admitted) {
  if (KEYWORD_SOURCES.has(source) || NONCE_OR_HASH.test(source)) return null;
  if (UNSAFE_SOURCES.has(source)) return 'unsafe source';
  if (BROAD_SOURCES.has(source)) return 'broad network wildcard';
  if (source.includes('*')) return 'wildcard source';
  if (source === 'data:' || source === 'blob:') {
    return PASSIVE_SCHEME_DIRECTIVES.has(directive)
      ? null
      : 'scheme source outside a passive directive';
  }
  const origin = exactHttpsOrigin(source);
  if (!origin) return 'not an exact https origin';
  return admitted.has(origin) ? null : `origin not listed by the active release profile`;
}

/**
 * Step 5: the enforced legacy policy stays singular and keeps its script and
 * framing boundary, and it may not gain a source outside its frozen legacy set
 * (or the target policy, toward which it may move).
 */
export function auditLegacyEnforcedPolicy(label, value, targetValue) {
  const errors = [];
  if (typeof value !== 'string' || value.trim() === '') return [`${label}: empty policy value`];
  const { directives, duplicates } = parseDirectives(value);
  for (const name of duplicates)
    errors.push(`${label}: directive ${name} is defined more than once`);
  const target = parseDirectives(targetValue ?? '').directives;

  const scripts = directives.get('script-src') ?? directives.get('default-src');
  if (!scripts) errors.push(`${label}: missing script-src`);
  for (const source of scripts ?? []) {
    if (UNSAFE_SOURCES.has(source))
      errors.push(`${label}: script-src contains an unsafe execution source`);
    if (BROAD_SOURCES.has(source) || source.includes('*')) {
      errors.push(`${label}: script-src contains a wildcard source`);
    }
  }
  if ((directives.get('object-src') ?? []).join(' ') !== "'none'") {
    errors.push(`${label}: object-src must be 'none'`);
  }
  const ancestors = (directives.get('frame-ancestors') ?? []).join(' ');
  if (ancestors !== "'none'" && ancestors !== "'self'") {
    errors.push(`${label}: frame-ancestors must be 'none' or 'self'`);
  }

  for (const [name, sources] of directives) {
    if (REPORTING_DIRECTIVES.has(name)) {
      errors.push(`${label}: ${name} is not permitted in the production policy (O-79-7)`);
      continue;
    }
    const ceiling = new Set([
      ...(LEGACY_ENFORCED_SOURCES[name] ?? []),
      ...(target.get(name) ?? []),
    ]);
    for (const source of sources) {
      if (!ceiling.has(source)) {
        errors.push(`${label}: ${name} gained ${source}, outside the frozen step-5 legacy set`);
      }
    }
  }
  return errors;
}

function publicPackageCdnHost(source) {
  try {
    const host = new URL(source).hostname.toLowerCase();
    return PUBLIC_PACKAGE_CDN_HOSTS.find((cdn) => host === cdn || host.endsWith(`.${cdn}`)) ?? null;
  } catch {
    return null;
  }
}

/**
 * INV-SEC-085, every rollout step: an enforced policy admits no source an
 * attacker can publish to. No public package CDN in a script directive, and no
 * wildcard host (`*`, `*.example`) in a directive a script can fetch or send
 * through.
 */
export function auditAttackerHostableSources(label, value) {
  const errors = [];
  const { directives } = parseDirectives(value ?? '');
  for (const [name, sources] of directives) {
    for (const source of sources) {
      if (
        (name === 'script-src' || name === 'script-src-elem' || name === 'default-src') &&
        publicPackageCdnHost(source)
      ) {
        errors.push(
          `${label}: ${name} ${source}: public package CDN serves attacker-published scripts (INV-SEC-085)`
        );
      }
      if (ACTIVE_FETCH_DIRECTIVES.has(name) && source.includes('*')) {
        errors.push(
          `${label}: ${name} ${source}: wildcard host admits attacker-registrable origins (INV-SEC-085)`
        );
      }
    }
  }
  return errors;
}

function auditSingleCatchAll(label, entries, kind, { required }) {
  const errors = [];
  if (required && entries.length !== 1) {
    errors.push(`${label}: expected exactly one ${kind} header, found ${entries.length}`);
  } else if (!required && entries.length !== 0) {
    errors.push(
      `${label}: expected no ${kind} header at rollout step ${CSP_ROLLOUT_STEP}, found ${entries.length}`
    );
  }
  for (const entry of entries) {
    if (!CATCH_ALL_SOURCES.has(entry.source)) {
      errors.push(
        `${label}: the ${kind} header is scoped to "${entry.source ?? '(no source)'}", not a catch-all route; most pages would receive no policy`
      );
    }
  }
  return errors;
}

/**
 * Pure audit of the portal header layers. `authoritative` is the parsed root
 * vercel.json; `nonAuthoritative` is a list of `{ path, config }`.
 */
export function auditPortalCsp({
  authoritative,
  nonAuthoritative = [],
  rolloutStep = CSP_ROLLOUT_STEP,
  profileName = ACTIVE_PROFILE,
}) {
  const errors = [];
  const label = AUTHORITATIVE_CONFIG;
  if (rolloutStep !== 5 && rolloutStep !== 6) {
    return [`unknown CSP rollout step ${rolloutStep} (fail closed)`];
  }

  // FR-010: exactly one header layer. Any header in another portal file is a
  // second layer that can intersect the first.
  for (const { path, config } of nonAuthoritative) {
    if (config && Array.isArray(config.headers) && config.headers.length > 0) {
      errors.push(
        `${path}: defines response headers; ${AUTHORITATIVE_CONFIG} is the only portal header layer`
      );
    }
  }

  const enforced = collectHeaders(authoritative, CSP_KEY);
  const reportOnly = collectHeaders(authoritative, CSP_REPORT_ONLY_KEY);
  errors.push(
    ...auditSingleCatchAll(label, enforced, 'Content-Security-Policy', { required: true })
  );
  errors.push(
    ...auditSingleCatchAll(label, reportOnly, 'Content-Security-Policy-Report-Only', {
      required: rolloutStep === 5,
    })
  );

  if (rolloutStep === 5) {
    const target = reportOnly[0]?.value;
    errors.push(
      ...auditTargetPolicy(`${label} Content-Security-Policy-Report-Only`, target, profileName)
    );
    errors.push(
      ...auditLegacyEnforcedPolicy(`${label} Content-Security-Policy`, enforced[0]?.value, target)
    );
  } else {
    errors.push(
      ...auditTargetPolicy(`${label} Content-Security-Policy`, enforced[0]?.value, profileName)
    );
  }
  for (const entry of enforced) {
    errors.push(...auditAttackerHostableSources(`${label} Content-Security-Policy`, entry.value));
  }
  return errors;
}

// LB-26 / OWNER-TELEMETRY-001 (Option A): no browser telemetry host may appear in
// any header file that ships a CSP, including the Cloudflare Pages copy, which
// the JSON audit does not parse (INV-SEC-055).
export const TELEMETRY_HOSTS = ['posthog.com', 'sentry.io', 'ingest.sentry'];

export function auditTelemetryHosts(path, raw) {
  return TELEMETRY_HOSTS.filter((host) => raw.includes(host)).map(
    (host) => `${path}: names browser telemetry host "${host}" (telemetry is off)`
  );
}

async function readJson(path, errors) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    errors.push(`cannot read strict JSON from ${path}: ${error.message}`);
    return null;
  }
}

async function main() {
  const errors = [];
  const authoritative = await readJson(AUTHORITATIVE_CONFIG, errors);
  const nonAuthoritative = [];
  for (const path of NON_AUTHORITATIVE_CONFIGS) {
    nonAuthoritative.push({ path, config: await readJson(path, errors) });
  }
  if (authoritative) errors.push(...auditPortalCsp({ authoritative, nonAuthoritative }));
  errors.push(...inventoryErrors());

  for (const headerPath of [
    AUTHORITATIVE_CONFIG,
    ...NON_AUTHORITATIVE_CONFIGS,
    PAGES_HEADERS_PATH,
  ]) {
    try {
      errors.push(...auditTelemetryHosts(headerPath, await readFile(headerPath, 'utf8')));
    } catch (error) {
      errors.push(`cannot read ${headerPath}: ${error.message}`);
    }
  }

  for (const error of errors) console.error(`FAIL: portal CSP: ${error}`);
  if (errors.length > 0) {
    process.exitCode = 1;
    return;
  }
  console.log(
    `PASS: portal CSP is singular in ${AUTHORITATIVE_CONFIG} (rollout step ${CSP_ROLLOUT_STEP}), ` +
      `the target policy matches profile ${ACTIVE_PROFILE}, and no other portal header layer exists`
  );
}

/**
 * `--selftest` (INV-VERIFY-001): the audit must reject each hostile header
 * layer below and accept the clean ones; the gate runs this before the real
 * read. Returns the names of the cases that were classified wrongly.
 */
export function selftest() {
  const failures = [];
  const origin = PROFILE_CSP_ORIGINS[ACTIVE_PROFILE].backendApiOrigins[0];
  const target =
    `default-src 'self'; script-src 'self'; connect-src 'self' ${origin}; ` +
    "base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'";
  const legacy = Object.entries(LEGACY_ENFORCED_SOURCES)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
  const layer = (headers) => ({ headers: [{ source: '/(.*)', headers }] });
  const csp = (value) => ({ key: 'Content-Security-Policy', value });
  const reportOnly = (value) => ({ key: 'Content-Security-Policy-Report-Only', value });
  const audit = (authoritative, extra = {}) => auditPortalCsp({ authoritative, ...extra }).length;
  const expect = (name, ok) => ok || failures.push(name);

  expect(
    'a narrowed enforced policy at step 6 is clean',
    audit(layer([csp(target)]), { rolloutStep: 6 }) === 0
  );
  expect(
    'the frozen legacy policy plus the report-only target at step 5 is clean',
    audit(layer([csp(legacy), reportOnly(target)]), { rolloutStep: 5 }) === 0
  );
  expect(
    'unsafe-inline in script-src fails',
    audit(layer([csp(target.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'"))]), {
      rolloutStep: 6,
    }) > 0
  );
  expect(
    'a public package CDN in script-src fails',
    audit(
      layer([
        csp(target.replace("script-src 'self'", "script-src 'self' https://cdn.jsdelivr.net")),
      ]),
      { rolloutStep: 6 }
    ) > 0
  );
  expect(
    'a wildcard connect-src host fails',
    audit(layer([csp(target.replace('connect-src', 'connect-src https://*.supabase.co'))]), {
      rolloutStep: 6,
    }) > 0
  );
  expect(
    'an origin the profile does not list fails',
    audit(layer([csp(target.replace('connect-src', 'connect-src https://evil.example'))]), {
      rolloutStep: 6,
    }) > 0
  );
  expect(
    'a legacy policy that gains a script source fails at step 5',
    audit(
      layer([
        csp(legacy.replace("script-src 'self'", "script-src 'self' https://evil.example")),
        reportOnly(target),
      ]),
      { rolloutStep: 5 }
    ) > 0
  );
  expect(
    'a policy scoped to a path nothing requests fails',
    audit(
      { headers: [{ source: '/never-requested/(.*)', headers: [csp(target)] }] },
      { rolloutStep: 6 }
    ) > 0
  );
  expect(
    'a second CSP header fails',
    audit(layer([csp(target), csp(target)]), { rolloutStep: 6 }) > 0
  );
  expect(
    'a duplicated directive fails',
    audit(layer([csp(`${target}; object-src 'none'`)]), { rolloutStep: 6 }) > 0
  );
  expect(
    'a report-uri directive fails',
    audit(layer([csp(`${target}; report-uri https://x.example/r`)]), { rolloutStep: 6 }) > 0
  );
  expect(
    'a header layer in the non-authoritative file fails',
    audit(layer([csp(target)]), {
      rolloutStep: 6,
      nonAuthoritative: [{ path: 'apps/portal/vercel.json', config: layer([csp(target)]) }],
    }) > 0
  );
  expect(
    'an unknown release profile fails closed',
    audit(layer([csp(target)]), { rolloutStep: 6, profileName: 'NOPE' }) > 0
  );
  expect(
    'an unknown rollout step fails closed',
    audit(layer([csp(target)]), { rolloutStep: 9 }) > 0
  );
  expect(
    'a telemetry host in a header file is reported',
    auditTelemetryHosts('x', 'connect-src https://o.sentry.io').length === 1
  );
  return failures;
}

// Run as the gate whenever this file is the entry script. The basename test is
// deliberate: comparing import.meta.url with argv[1] differs under a symlinked
// checkout, and a gate that silently skips itself would exit 0 (false green).
// A test that imports the pure audit functions has a different entry script.
if (process.argv[1] && basename(process.argv[1]) === 'check-portal-csp.mjs') {
  if (process.argv.includes('--selftest')) {
    const failures = selftest();
    for (const name of failures) console.error(`portal-csp: SELFTEST FAIL ${name}`);
    if (failures.length > 0) process.exit(1);
    console.log('portal-csp: SELFTEST PASS 15 hostile and clean header layers classified');
    const selfhost = spawnSync(
      process.execPath,
      [fileURLToPath(new URL('./selfhost-portal-policy-selftest.mjs', import.meta.url))],
      { stdio: 'inherit', timeout: 90000 }
    );
    if (selfhost.status !== 0) process.exit(1);
    const inputs = spawnSync(
      process.execPath,
      [
        '--test',
        '--test-concurrency=1',
        fileURLToPath(new URL('./selfhost-portal-policy-inputs.test.mjs', import.meta.url)),
      ],
      { stdio: 'inherit', timeout: 180000 }
    );
    if (inputs.status !== 0) process.exit(1);
  } else {
    await main();
  }
}
