/**
 * INV-SEC-029 — the portal CSP admits a telemetry provider's origins exactly
 * while the recorded decision permits that provider.
 *
 * The deployed policies are static JSON/TOML, so nothing but this test ties
 * them to the decision. It reads every file that carries a portal CSP and
 * compares it with the shipped decision, then proves the comparison itself can
 * say NO by running it over mutated policies.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEVELOPMENT_CSP, PRODUCTION_CSP, generateCSPHeader } from '@/lib/security/cspPolicy';
import {
  TELEMETRY_DECISION,
  type TelemetryDecision,
} from '@/lib/telemetry/telemetry-decision';
import { TELEMETRY_CSP_ORIGINS } from '@/lib/telemetry/telemetry-gate';
import { parseCspDirectives, telemetryCspProblems } from '../../helpers/telemetry-csp';

const REPO_ROOT = path.resolve(__dirname, '../../../../../..');

function readJsonCsp(relativePath: string): string {
  const config = JSON.parse(readFileSync(path.join(REPO_ROOT, relativePath), 'utf8')) as {
    headers?: { headers?: { key: string; value: string }[] }[];
  };
  const values = (config.headers ?? [])
    .flatMap((route) => route.headers ?? [])
    .filter((header) => header.key.toLowerCase() === 'content-security-policy')
    .map((header) => header.value);
  expect(values).toHaveLength(1);
  return values[0];
}

function readNetlifyCsp(): string {
  const text = readFileSync(path.join(REPO_ROOT, 'netlify.toml'), 'utf8');
  const match = text.match(/Content-Security-Policy\s*=\s*"([^"]+)"/);
  expect(match).not.toBeNull();
  return (match as RegExpMatchArray)[1];
}

const PENDING: TelemetryDecision = { status: 'PENDING' };
const SENTRY: TelemetryDecision = { status: 'DECIDED', permitted: ['sentry'] };
const POSTHOG: TelemetryDecision = { status: 'DECIDED', permitted: ['posthog'] };

describe('every deployed portal CSP matches the shipped telemetry decision', () => {
  it('is checked against a real, non-empty policy in each file', () => {
    for (const policy of [
      readJsonCsp('vercel.json'),
      readJsonCsp('apps/portal/vercel.json'),
      readNetlifyCsp(),
      generateCSPHeader(PRODUCTION_CSP),
      generateCSPHeader(DEVELOPMENT_CSP),
    ]) {
      const directives = parseCspDirectives(policy);
      expect(directives.get('default-src')).toEqual(["'self'"]);
      expect((directives.get('connect-src') ?? []).length).toBeGreaterThan(1);
    }
  });

  it.each([
    ['vercel.json', () => readJsonCsp('vercel.json'), true],
    ['apps/portal/vercel.json', () => readJsonCsp('apps/portal/vercel.json'), true],
    ['netlify.toml', readNetlifyCsp, false],
    ['cspPolicy.ts PRODUCTION_CSP', () => generateCSPHeader(PRODUCTION_CSP), true],
    ['cspPolicy.ts DEVELOPMENT_CSP', () => generateCSPHeader(DEVELOPMENT_CSP), true],
  ])('%s', (_name, read, requirePermitted) => {
    expect(
      telemetryCspProblems(read(), TELEMETRY_DECISION, { requirePermitted }),
    ).toEqual([]);
  });

  it('carries no Sentry or PostHog origin while the decision is pending', () => {
    expect(TELEMETRY_DECISION).toEqual(PENDING);
    for (const policy of [readJsonCsp('vercel.json'), readJsonCsp('apps/portal/vercel.json')]) {
      expect(policy).not.toMatch(/sentry|posthog/i);
    }
  });
});

describe('telemetryCspProblems can say no', () => {
  const base = readJsonCsp('vercel.json');
  const withConnect = (origins: string[]) =>
    base.replace(/connect-src ([^;]*)/, (_m, rest: string) => `connect-src ${rest} ${origins.join(' ')}`);
  const withScript = (origins: string[]) =>
    base.replace(/script-src ([^;]*)/, (_m, rest: string) => `script-src ${rest} ${origins.join(' ')}`);

  it('rejects a Sentry origin while the decision is pending', () => {
    const problems = telemetryCspProblems(withConnect(['https://*.sentry.io']), PENDING, {
      requirePermitted: true,
    });
    expect(problems).toEqual([
      'connect-src admits https://*.sentry.io, but the telemetry decision does not permit sentry',
    ]);
  });

  it('rejects a PostHog origin in any directive, not only script and connect', () => {
    const policy = base.replace(/img-src ([^;]*)/, 'img-src $1 https://us-assets.i.posthog.com');
    const problems = telemetryCspProblems(policy, PENDING, { requirePermitted: true });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('img-src admits https://us-assets.i.posthog.com');
  });

  it('rejects a provider\'s origins when the decision permits only the other provider', () => {
    const problems = telemetryCspProblems(
      withConnect([...TELEMETRY_CSP_ORIGINS.sentry['connect-src']]),
      POSTHOG,
      { requirePermitted: false },
    );
    expect(problems.length).toBe(TELEMETRY_CSP_ORIGINS.sentry['connect-src'].length);
    expect(problems.every((p) => p.includes('does not permit sentry'))).toBe(true);
  });

  it('rejects a policy that lacks the origins a permitted provider needs', () => {
    const problems = telemetryCspProblems(base, POSTHOG, { requirePermitted: true });
    expect(problems).toEqual([
      "script-src lacks https://us-assets.i.posthog.com, which permitted provider posthog needs",
      'connect-src lacks https://us.i.posthog.com, which permitted provider posthog needs',
      'connect-src lacks https://us-assets.i.posthog.com, which permitted provider posthog needs',
    ]);
  });

  it('accepts a policy that carries exactly what a permitted provider needs', () => {
    const policy = withScript([...TELEMETRY_CSP_ORIGINS.posthog['script-src']]).replace(
      /connect-src ([^;]*)/,
      (_m, rest: string) =>
        `connect-src ${rest} ${TELEMETRY_CSP_ORIGINS.posthog['connect-src'].join(' ')}`,
    );
    expect(telemetryCspProblems(policy, POSTHOG, { requirePermitted: true })).toEqual([]);
    expect(
      telemetryCspProblems(
        withConnect([...TELEMETRY_CSP_ORIGINS.sentry['connect-src']]),
        SENTRY,
        { requirePermitted: true },
      ),
    ).toEqual([]);
  });

  it('does not require origins of a provider the decision does not permit', () => {
    expect(telemetryCspProblems(base, PENDING, { requirePermitted: true })).toEqual([]);
    expect(telemetryCspProblems(base, SENTRY, { requirePermitted: false })).toEqual([]);
  });
});
