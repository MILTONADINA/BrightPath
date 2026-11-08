/**
 * INV-SEC-054 — LB-26 / OWNER-TELEMETRY-001 (Option A): the portal initialises
 * no product analytics, browser error-reporting or web-vitals beacon SDK.
 *
 * Fails if a portal source file imports or dynamically imports PostHog, Sentry,
 * LogRocket, Datadog RUM or Bugsnag, if the entry point initialises any of them,
 * or if their ingest hosts reappear in the deployed CSP.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { PRODUCTION_CSP, generateCSPHeader } from '@/lib/security/cspPolicy';

const PORTAL_ROOT = path.resolve(__dirname, '../../..');
const SRC_ROOT = path.join(PORTAL_ROOT, 'src');

const FORBIDDEN_PACKAGES = [
  'posthog-js',
  '@sentry/browser',
  '@sentry/react',
  '@sentry/core',
  'logrocket',
  '@datadog/browser-rum',
  '@bugsnag/js',
  '@bugsnag/plugin-react',
];

const FORBIDDEN_HOSTS = ['posthog.com', 'sentry.io', 'ingest.sentry'];

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (full === path.join(SRC_ROOT, 'tests')) continue;
      out.push(...listSourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

function importsOf(source: string): string[] {
  const specs: string[] = [];
  const pattern = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(pattern)) specs.push(match[1]);
  return specs;
}

describe('INV-SEC-054 telemetry-off (LB-26 / OWNER-TELEMETRY-001)', () => {
  it('no portal source file imports a product-analytics, error-reporting or RUM SDK', () => {
    const offenders: string[] = [];
    for (const file of listSourceFiles(SRC_ROOT)) {
      const specs = importsOf(readFileSync(file, 'utf8'));
      for (const spec of specs) {
        if (FORBIDDEN_PACKAGES.some((pkg) => spec === pkg || spec.startsWith(`${pkg}/`))) {
          offenders.push(`${path.relative(PORTAL_ROOT, file)} -> ${spec}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the entry point initialises no PostHog, Sentry, or web-vitals reporter', () => {
    const main = readFileSync(path.join(SRC_ROOT, 'main.tsx'), 'utf8');
    expect(main).not.toMatch(/initSentry|initPostHog|initWebVitals/);
    expect(main).not.toMatch(/VITE_SENTRY_DSN|VITE_POSTHOG_KEY/);
    expect(main).not.toMatch(/lib\/monitoring\/sentry|lib\/posthog|lib\/web-vitals-reporting/);
  });

  it('the production CSP allows no PostHog or Sentry host', () => {
    const csp = generateCSPHeader(PRODUCTION_CSP);
    for (const host of FORBIDDEN_HOSTS) {
      expect(csp).not.toContain(host);
    }
  });

  it('the deployed CSP header allows no PostHog or Sentry host', () => {
    const config = JSON.parse(readFileSync(path.join(PORTAL_ROOT, 'vercel.json'), 'utf8')) as {
      headers?: { headers?: { key: string; value: string }[] }[];
    };
    const csp = (config.headers ?? [])
      .flatMap((block) => block.headers ?? [])
      .find((header) => header.key === 'Content-Security-Policy')?.value ?? '';
    expect(csp).toContain("default-src 'self'");
    for (const host of FORBIDDEN_HOSTS) {
      expect(csp).not.toContain(host);
    }
  });
});
