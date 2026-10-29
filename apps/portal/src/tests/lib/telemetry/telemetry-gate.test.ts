/**
 * INV-SEC-032 — the telemetry gate permits a provider only when the recorded
 * owner decision permits it AND the build explicitly enables it.
 *
 * Every negative case is paired with a positive one (INV-SEC-003): a gate that
 * denied everything would pass the negatives and silently turn telemetry off
 * for good, so the permitted path is asserted too.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TELEMETRY_CSP_ORIGINS,
  TELEMETRY_ENABLE_FLAGS,
  decisionPermits,
  isTelemetryPermitted,
  permittedTelemetryOrigins,
  readTelemetryBuildFlags,
  telemetryProviderOfCspSource,
  type TelemetryBuildFlags,
} from '@/lib/telemetry/telemetry-gate';
import {
  TELEMETRY_DECISION,
  TELEMETRY_DECISION_PACKET,
  TELEMETRY_PROVIDERS,
  type TelemetryDecision,
} from '@/lib/telemetry/telemetry-decision';
import { double } from '../../helpers/test-double';

const ENABLED: TelemetryBuildFlags = { sentry: 'true', posthog: 'true' };
const DISABLED: TelemetryBuildFlags = { sentry: undefined, posthog: undefined };
const PENDING: TelemetryDecision = { status: 'PENDING' };
const SENTRY_ONLY: TelemetryDecision = { status: 'DECIDED', permitted: ['sentry'] };
const POSTHOG_ONLY: TelemetryDecision = { status: 'DECIDED', permitted: ['posthog'] };
const BOTH: TelemetryDecision = { status: 'DECIDED', permitted: ['sentry', 'posthog'] };

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the shipped decision record', () => {
  it('is pending, so no provider is permitted whatever the build enables', () => {
    expect(TELEMETRY_DECISION).toEqual({ status: 'PENDING' });
    for (const provider of TELEMETRY_PROVIDERS) {
      expect(isTelemetryPermitted(provider, ENABLED)).toBe(false);
      expect(decisionPermits(provider)).toBe(false);
    }
    expect(permittedTelemetryOrigins('script-src')).toEqual([]);
    expect(permittedTelemetryOrigins('connect-src')).toEqual([]);
  });

  it('names its decision packet and nothing else about the question', () => {
    expect(TELEMETRY_DECISION_PACKET).toBe(
      'docs/product/owner-decisions/LB-26-TELEMETRY.md',
    );
  });
});

describe('isTelemetryPermitted', () => {
  it.each(TELEMETRY_PROVIDERS)(
    'permits %s only with a decision that lists it AND the exact build flag',
    (provider) => {
      expect(isTelemetryPermitted(provider, ENABLED, BOTH)).toBe(true);
      expect(isTelemetryPermitted(provider, ENABLED, PENDING)).toBe(false);
      expect(isTelemetryPermitted(provider, DISABLED, BOTH)).toBe(false);
    },
  );

  it('does not let a decision for one provider permit the other', () => {
    expect(isTelemetryPermitted('sentry', ENABLED, SENTRY_ONLY)).toBe(true);
    expect(isTelemetryPermitted('posthog', ENABLED, SENTRY_ONLY)).toBe(false);
    expect(isTelemetryPermitted('posthog', ENABLED, POSTHOG_ONLY)).toBe(true);
    expect(isTelemetryPermitted('sentry', ENABLED, POSTHOG_ONLY)).toBe(false);
  });

  it('does not let one provider\'s build flag enable the other', () => {
    expect(
      isTelemetryPermitted('posthog', { sentry: 'true', posthog: undefined }, BOTH),
    ).toBe(false);
    expect(
      isTelemetryPermitted('sentry', { sentry: undefined, posthog: 'true' }, BOTH),
    ).toBe(false);
  });

  it.each([undefined, '', 'false', 'TRUE', 'True', '1', 'yes', 'on', ' true', 'true '])(
    'treats the build flag value %j as not enabled',
    (value) => {
      expect(
        isTelemetryPermitted('sentry', { sentry: value, posthog: value }, BOTH),
      ).toBe(false);
    },
  );

  it.each<[string, unknown]>([
    ['null', null],
    ['undefined', undefined],
    ['an empty object', {}],
    ['a decided record with no list', { status: 'DECIDED' }],
    ['a decided record with a string list', { status: 'DECIDED', permitted: 'sentry' }],
    ['a decided record with an empty list', { status: 'DECIDED', permitted: [] }],
    ['a lower-case status', { status: 'decided', permitted: ['sentry', 'posthog'] }],
    ['a pending record that carries a list', { status: 'PENDING', permitted: ['sentry', 'posthog'] }],
  ])('permits nothing under %s', (_label, decision) => {
    for (const provider of TELEMETRY_PROVIDERS) {
      expect(
        isTelemetryPermitted(provider, ENABLED, decision as TelemetryDecision),
      ).toBe(false);
    }
  });

  it.each(['logrocket', 'datadog', 'bugsnag', 'Sentry', 'POSTHOG', '', 'constructor', '__proto__'])(
    'never permits the unknown provider %j',
    (provider) => {
      const flags = double<TelemetryBuildFlags>({ sentry: 'true', posthog: 'true', [provider]: 'true' });
      const decision = double<TelemetryDecision>({
        status: 'DECIDED',
        permitted: ['sentry', 'posthog', provider],
      });
      expect(isTelemetryPermitted(provider, flags, decision)).toBe(false);
      expect(decisionPermits(provider, decision)).toBe(false);
    },
  );
});

describe('readTelemetryBuildFlags', () => {
  it('reads exactly the documented per-provider flags', () => {
    expect(TELEMETRY_ENABLE_FLAGS).toEqual({
      sentry: 'VITE_TELEMETRY_SENTRY_ENABLED',
      posthog: 'VITE_TELEMETRY_POSTHOG_ENABLED',
    });
    vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', 'true');
    vi.stubEnv('VITE_TELEMETRY_POSTHOG_ENABLED', 'false');
    expect(readTelemetryBuildFlags()).toEqual({ sentry: 'true', posthog: 'false' });
  });

  it('does not treat a credential as an enable flag', () => {
    vi.stubEnv('VITE_SENTRY_DSN', 'https://abc@o1.ingest.sentry.io/1');
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_example');
    vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', '');
    vi.stubEnv('VITE_TELEMETRY_POSTHOG_ENABLED', '');
    const flags = readTelemetryBuildFlags();
    expect(isTelemetryPermitted('sentry', flags, BOTH)).toBe(false);
    expect(isTelemetryPermitted('posthog', flags, BOTH)).toBe(false);
  });

  it('defaults to a build that enables nothing', () => {
    vi.stubEnv('VITE_TELEMETRY_SENTRY_ENABLED', undefined);
    vi.stubEnv('VITE_TELEMETRY_POSTHOG_ENABLED', undefined);
    const flags = readTelemetryBuildFlags();
    expect(flags).toEqual({ sentry: undefined, posthog: undefined });
    expect(isTelemetryPermitted('sentry', flags, BOTH)).toBe(false);
    expect(isTelemetryPermitted('posthog', flags, BOTH)).toBe(false);
  });
});

describe('CSP origins', () => {
  it('lists origins only for providers the decision permits', () => {
    expect(permittedTelemetryOrigins('connect-src', PENDING)).toEqual([]);
    expect(permittedTelemetryOrigins('connect-src', SENTRY_ONLY)).toEqual([
      ...TELEMETRY_CSP_ORIGINS.sentry['connect-src'],
    ]);
    expect(permittedTelemetryOrigins('script-src', SENTRY_ONLY)).toEqual([]);
    expect(permittedTelemetryOrigins('script-src', POSTHOG_ONLY)).toEqual([
      ...TELEMETRY_CSP_ORIGINS.posthog['script-src'],
    ]);
    expect(permittedTelemetryOrigins('connect-src', BOTH)).toEqual([
      ...TELEMETRY_CSP_ORIGINS.sentry['connect-src'],
      ...TELEMETRY_CSP_ORIGINS.posthog['connect-src'],
    ]);
  });

  it('attributes every origin a provider needs to that provider', () => {
    const needed = TELEMETRY_PROVIDERS.flatMap((provider) =>
      (['script-src', 'connect-src'] as const).flatMap((directive) =>
        TELEMETRY_CSP_ORIGINS[provider][directive].map((origin) => ({ provider, origin })),
      ),
    );
    expect(needed.length).toBeGreaterThanOrEqual(5);
    expect(needed.map(({ origin }) => telemetryProviderOfCspSource(origin))).toEqual(
      needed.map(({ provider }) => provider),
    );
  });

  it.each([
    ['https://sentry.io', 'sentry'],
    ['https://*.sentry.io', 'sentry'],
    ['https://o4.ingest.us.sentry.io', 'sentry'],
    ['HTTPS://US.I.POSTHOG.COM', 'posthog'],
    ['https://us-assets.i.posthog.com/static/x.js', 'posthog'],
    ["'self'", null],
    ['https://js.stripe.com', null],
    ['https://notsentry.io', null],
    ['https://sentry.io.evil.example', null],
    ['data:', null],
  ])('classifies the CSP source %s as %s', (source, provider) => {
    expect(telemetryProviderOfCspSource(source)).toBe(provider);
  });
});
