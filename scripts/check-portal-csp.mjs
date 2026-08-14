#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import process from 'node:process';

const CONFIG_PATH = 'apps/portal/vercel.json';

// BrightPath mounts Stripe's Payment Element and supports card redirects, but
// does not mount Stripe's optional Address Element or Link UI. Keep this list
// synchronized with Stripe's current Stripe.js CSP requirements:
// https://docs.stripe.com/security/guide#content-security-policy
const REQUIRED_STRIPE_SOURCES = new Map([
  ['script-src', new Set(['https://js.stripe.com'])],
  ['frame-src', new Set(['https://js.stripe.com', 'https://hooks.stripe.com'])],
  ['connect-src', new Set(['https://api.stripe.com'])],
]);

function fail(message) {
  console.error(`FAIL: portal CSP: ${message}`);
  process.exitCode = 1;
}

function collectCspHeaders(config) {
  if (!Array.isArray(config.headers)) return [];

  return config.headers.flatMap((route) => {
    if (!Array.isArray(route.headers)) return [];
    return route.headers.filter(
      (header) =>
        typeof header?.key === 'string' &&
        header.key.toLowerCase() === 'content-security-policy',
    );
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

let config;
try {
  config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
} catch (error) {
  fail(`cannot read strict JSON from ${CONFIG_PATH}: ${error.message}`);
  process.exit();
}

const cspHeaders = collectCspHeaders(config);
if (cspHeaders.length !== 1) {
  fail(
    `expected exactly one authoritative Content-Security-Policy header in ${CONFIG_PATH}, found ${cspHeaders.length}`,
  );
}

const value = cspHeaders[0]?.value;
if (typeof value !== 'string' || value.trim() === '') {
  fail('the authoritative header has no policy value');
} else {
  const directives = parseDirectives(value);

  for (const [directive, requiredSources] of REQUIRED_STRIPE_SOURCES) {
    const sources = directives.get(directive);
    if (!sources) {
      fail(`missing ${directive}`);
      continue;
    }

    if (sources.includes('*') || sources.includes('http:') || sources.includes('https:')) {
      fail(`${directive} contains a broad network wildcard`);
    }
    if (
      directive !== 'connect-src' &&
      sources.some((source) => source.includes('*'))
    ) {
      fail(`${directive} contains a wildcard source`);
    }
    if (
      directive === 'script-src' &&
      sources.some((source) => source === "'unsafe-inline'" || source === "'unsafe-eval'")
    ) {
      fail('script-src contains an unsafe execution source');
    }

    for (const requiredSource of requiredSources) {
      if (!sources.includes(requiredSource)) {
        fail(`${directive} is missing ${requiredSource}`);
      }
    }

    const actualStripeSources = new Set(sources.filter(isStripeSource));
    const unexpectedStripeSources = [...actualStripeSources].filter(
      (source) => !requiredSources.has(source),
    );
    if (unexpectedStripeSources.length > 0) {
      fail(
        `${directive} contains undocumented Stripe source(s): ${unexpectedStripeSources.join(', ')}`,
      );
    }
  }
}

if (process.exitCode) process.exit();
console.log('PASS: portal CSP has one policy and the exact Stripe Payment Element origins');
