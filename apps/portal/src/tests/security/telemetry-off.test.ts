// INV-VERIFY-024-CLASS: Enumerates every portal source file (the sweeps) for the no-telemetry-SDK rule.
// INV-VERIFY-024-TOPOLOGY: Deploy, build, CSP and entry-point configuration wiring that no module can invoke.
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
const REPO_ROOT = path.resolve(PORTAL_ROOT, '../..');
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

// Option A: no third-party monitoring DSN is configurable and no browser sink
// reads a Sentry global or the Sentry DSN env var.
const FORBIDDEN_SOURCE_PATTERNS = [
  /monitoring_config/,
  /MonitoringSettings/,
  /VITE_SENTRY_DSN/,
  /window\.Sentry|"Sentry" in window/,
  /\bSentry\b/,
];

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

  it('no portal source names a monitoring DSN setting, a window.Sentry sink or the Sentry DSN env', () => {
    const offenders: string[] = [];
    for (const file of listSourceFiles(SRC_ROOT)) {
      const source = readFileSync(file, 'utf8');
      for (const pattern of FORBIDDEN_SOURCE_PATTERNS) {
        if (pattern.test(source)) {
          offenders.push(`${path.relative(PORTAL_ROOT, file)} -> ${pattern.source}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the entry point initialises no PostHog, Sentry, or web-vitals reporter', () => {
    const main = readFileSync(path.join(SRC_ROOT, 'main.tsx'), 'utf8');
    expect(main).not.toMatch(/initSentry|initPostHog|initWebVitals/);
    // Any Sentry or PostHog env read at all (DSN, key, host), not one spelling.
    expect(main).not.toMatch(/VITE_(?:SENTRY|POSTHOG)_\w*/);
    expect(main).not.toMatch(/lib\/monitoring\/sentry|lib\/posthog|lib\/web-vitals-reporting/);
    expect(main).not.toMatch(/^import .*(?:posthog|sentry|web-vitals)/im);
  });

  // Setting a PostHog key in the build environment cannot turn analytics on:
  // the only analytics call surface imports nothing and reads no env at all.
  it('the analytics call surface reads no build env and imports nothing, so no key enables it', () => {
    const surface = readFileSync(path.join(SRC_ROOT, 'lib', 'posthog.ts'), 'utf8');
    expect(surface).not.toMatch(/import\.meta\.env|process\.env/);
    expect(importsOf(surface)).toEqual([]);
  });

  it('the production CSP allows no PostHog or Sentry host', () => {
    const csp = generateCSPHeader(PRODUCTION_CSP);
    for (const host of FORBIDDEN_HOSTS) {
      expect(csp).not.toContain(host);
    }
  });

  it.each([
    ['vercel.json', path.join(REPO_ROOT, 'vercel.json')],
    ['apps/portal/vercel.json', path.join(PORTAL_ROOT, 'vercel.json')],
    ['apps/portal/cloudflare/_headers', path.join(PORTAL_ROOT, 'cloudflare', '_headers')],
  ])('the deployed header file %s names no PostHog or Sentry host anywhere', (_label, file) => {
    const raw = readFileSync(file, 'utf8');
    for (const host of FORBIDDEN_HOSTS) {
      expect(raw).not.toContain(host);
    }
  });

  // OWNER-TELEMETRY-001 Option A: no DSN is baked into the image, published to
  // runtime-config.js, or injected by a deploy workflow. Sentry and PostHog words
  // must not come back in the build/deploy wiring.
  it.each([
    ['apps/portal/Dockerfile', path.join(PORTAL_ROOT, 'Dockerfile')],
    ['apps/portal/docker-entrypoint.sh', path.join(PORTAL_ROOT, 'docker-entrypoint.sh')],
    ['.github/workflows/deploy-production.yml', path.join(REPO_ROOT, '.github', 'workflows', 'deploy-production.yml')],
    ['.github/workflows/deploy-staging.yml', path.join(REPO_ROOT, '.github', 'workflows', 'deploy-staging.yml')],
  ])('the build and deploy wiring in %s names no Sentry or PostHog setting', (_label, file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(/sentry|posthog/i);
  });

  it('the portal package declares no product-analytics, error-reporting or RUM SDK', () => {
    const pkg = JSON.parse(readFileSync(path.join(PORTAL_ROOT, 'package.json'), 'utf8')) as Record<
      string,
      Record<string, string> | undefined
    >;
    const declared = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']
      .flatMap((section) => Object.keys(pkg[section] ?? {}));
    expect(declared.filter((name) => FORBIDDEN_PACKAGES.includes(name))).toEqual([]);
  });

  it('the Vite dependency pre-bundle names no telemetry SDK', () => {
    const config = readFileSync(path.join(PORTAL_ROOT, 'vite.config.ts'), 'utf8');
    expect(config).not.toMatch(/["'`]@sentry\//);
    expect(config).not.toMatch(/["'`]posthog-js["'`]/);
  });

  it.each([
    ['vercel.json', path.join(REPO_ROOT, 'vercel.json'), 'json'],
    ['apps/portal/cloudflare/_headers', path.join(PORTAL_ROOT, 'cloudflare', '_headers'), 'pages'],
  ] as const)('the deployed CSP in %s is present and default-src self', (_label, file, kind) => {
    const csp = kind === 'json' ? vercelCsp(file) : pagesCsp(file);
    expect(csp).toContain("default-src 'self'");
  });
});

function vercelCsp(file: string): string {
  const config = JSON.parse(readFileSync(file, 'utf8')) as {
    headers?: { headers?: { key: string; value: string }[] }[];
  };
  return (config.headers ?? [])
    .flatMap((block) => block.headers ?? [])
    .find((header) => header.key === 'Content-Security-Policy')?.value ?? '';
}

function pagesCsp(file: string): string {
  const line = readFileSync(file, 'utf8')
    .split('\n')
    .find((candidate) => /^\s*Content-Security-Policy:/i.test(candidate));
  return line?.replace(/^\s*Content-Security-Policy:\s*/i, '') ?? '';
}
