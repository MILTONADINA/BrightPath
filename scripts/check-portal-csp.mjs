#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import process from 'node:process';

// BOTH files, because auditing only one is how this gate spent its life
// reporting PASS while production served something else. `.vercel/project.json`
// at the repo ROOT is the linked project (`bright-path`) and apps/portal/.vercel
// is an empty directory, so the ROOT vercel.json is what Vercel actually
// applies — and it carried `script-src 'unsafe-inline'` (verified live with
// `curl -I https://bright-path-ten.vercel.app/`) while this gate happily
// audited apps/portal/vercel.json, which does not. apps/portal/vercel.json
// still matters as the fallback if the project's Root Directory is ever
// repointed, so both are held to the same policy.
const CONFIG_PATHS = ['vercel.json', 'apps/portal/vercel.json'];
const PAGES_HEADERS_PATH = 'apps/portal/cloudflare/_headers';

// BrightPath mounts Stripe's Payment Element and supports card redirects, but
// does not mount Stripe's optional Address Element or Link UI. Keep this list
// synchronized with Stripe's current Stripe.js CSP requirements:
// https://docs.stripe.com/security/guide#content-security-policy
const REQUIRED_STRIPE_SOURCES = new Map([
  ['script-src', new Set(['https://js.stripe.com'])],
  ['frame-src', new Set(['https://js.stripe.com', 'https://hooks.stripe.com'])],
  // m.stripe.com is Stripe.js's fraud-signal endpoint (Radar) and
  // checkout.stripe.com is the hosted-redirect origin; both are Stripe's own
  // documented Stripe.js/Checkout requirements, both are already served, and
  // dropping either degrades fraud detection or breaks the redirect flow.
  // Listed explicitly so they are documented rather than merely tolerated —
  // anything OTHER than these still fails as undocumented.
  [
    'connect-src',
    new Set([
      'https://api.stripe.com',
      'https://m.stripe.com',
      'https://checkout.stripe.com',
    ]),
  ],
]);

function fail(message) {
  console.error(`FAIL: portal CSP: ${message}`);
  process.exitCode = 1;
}

/**
 * Vercel route patterns that actually cover every page.
 *
 * The gate used to read `route.headers` and never `route.source`, so a policy
 * attached to a path nothing requests still counted as "the authoritative
 * CSP". Reproduced: changing ONLY the source to `/never-requested-path/(.*)`,
 * with the policy string byte-identical, still exited 0 — while in production
 * every page would have received no policy at all.
 */
const CATCH_ALL_SOURCES = new Set(['/(.*)', '/:path*', '/(.*)?', '/(.*)/?']);

function collectCspHeaders(config) {
  if (!Array.isArray(config.headers)) return [];

  return config.headers.flatMap((route) => {
    if (!Array.isArray(route.headers)) return [];
    return route.headers
      .filter(
        (header) =>
          typeof header?.key === 'string' &&
          header.key.toLowerCase() === 'content-security-policy',
      )
      .map((header) => ({ ...header, source: route.source }));
  });
}

function parseDirectives(value) {
  const directives = new Map();

  for (const rawDirective of value.split(';')) {
    const tokens = rawDirective.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;

    const [name, ...sources] = tokens;
    if (directives.has(name)) {
      fail(`directive ${name} is defined more than once`);
      continue;
    }
    directives.set(name, sources);
  }

  return directives;
}

function isStripeSource(source) {
  try {
    const hostname = new URL(source.replace('*.', 'wildcard.')).hostname;
    return hostname === 'stripe.com' || hostname.endsWith('.stripe.com');
  } catch {
    return false;
  }
}

async function auditConfig(CONFIG_PATH) {
let config;
try {
  config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
} catch (error) {
  fail(`cannot read strict JSON from ${CONFIG_PATH}: ${error.message}`);
  return;
}

const cspHeaders = collectCspHeaders(config);
if (cspHeaders.length !== 1) {
  fail(
    `expected exactly one authoritative Content-Security-Policy header in ${CONFIG_PATH}, found ${cspHeaders.length}`,
  );
}
if (cspHeaders.length === 1 && !CATCH_ALL_SOURCES.has(cspHeaders[0].source)) {
  fail(
    `the authoritative CSP is scoped to "${cspHeaders[0].source ?? '(no source)'}", ` +
      `not a catch-all route in ${CONFIG_PATH} — most pages would receive no policy`,
  );
}

const value = cspHeaders[0]?.value;
if (typeof value !== 'string' || value.trim() === '') {
  fail(`${CONFIG_PATH}: the authoritative header has no policy value`);
} else {
  const directives = parseDirectives(value);

  for (const [directive, requiredSources] of REQUIRED_STRIPE_SOURCES) {
    const sources = directives.get(directive);
    if (!sources) {
      fail(`${CONFIG_PATH}: missing ${directive}`);
      continue;
    }

    if (sources.includes('*') || sources.includes('http:') || sources.includes('https:')) {
      fail(`${CONFIG_PATH}: ${directive} contains a broad network wildcard`);
    }
    if (
      directive !== 'connect-src' &&
      sources.some((source) => source.includes('*'))
    ) {
      fail(`${CONFIG_PATH}: ${directive} contains a wildcard source`);
    }
    if (
      directive === 'script-src' &&
      sources.some((source) => source === "'unsafe-inline'" || source === "'unsafe-eval'")
    ) {
      fail(`${CONFIG_PATH}: script-src contains an unsafe execution source`);
    }

    for (const requiredSource of requiredSources) {
      if (!sources.includes(requiredSource)) {
        fail(`${CONFIG_PATH}: ${directive} is missing ${requiredSource}`);
      }
    }

    const actualStripeSources = new Set(sources.filter(isStripeSource));
    const unexpectedStripeSources = [...actualStripeSources].filter(
      (source) => !requiredSources.has(source),
    );
    if (unexpectedStripeSources.length > 0) {
      fail(
        `${CONFIG_PATH}: ${directive} contains undocumented Stripe source(s): ${unexpectedStripeSources.join(', ')}`,
      );
    }
  }
}

}

for (const configPath of CONFIG_PATHS) {
  await auditConfig(configPath);
}

// LB-26 / OWNER-TELEMETRY-001 (Option A): no browser telemetry host may appear in
// any header file that ships a CSP, including the Cloudflare Pages copy, which
// the JSON audit above does not parse.
const TELEMETRY_HOSTS = ['posthog.com', 'sentry.io', 'ingest.sentry'];
for (const headerPath of [...CONFIG_PATHS, PAGES_HEADERS_PATH]) {
  const raw = await readFile(headerPath, 'utf8');
  for (const host of TELEMETRY_HOSTS) {
    if (raw.includes(host)) {
      fail(`${headerPath}: names browser telemetry host "${host}" (telemetry is off)`);
    }
  }
}

if (process.exitCode) process.exit();
console.log(
  `PASS: portal CSP has one policy and the exact Stripe Payment Element origins in ${CONFIG_PATHS.join(' and ')}`,
);
