/**
 * INV-SEC-032 — the single gate every optional browser telemetry initialiser
 * consults before it loads or starts a provider SDK.
 *
 * A provider may start only when BOTH hold:
 *   1. the committed owner decision (`telemetry-decision.ts`) permits it, and
 *   2. this build explicitly enables it with `<flag>=true` (an exact string;
 *      a credential such as a DSN or key never enables anything by itself).
 *
 * Anything else — a pending, malformed or partial decision, an unknown
 * provider, a missing or non-exact flag — permits nothing. This module is pure
 * and imports no SDK so it is safe to call from the entry point.
 */
import {
  TELEMETRY_DECISION,
  TELEMETRY_PROVIDERS,
  type TelemetryDecision,
  type TelemetryProvider,
} from './telemetry-decision';

/** The Vite flag that explicitly enables each provider in one build. */
export const TELEMETRY_ENABLE_FLAGS: Readonly<Record<TelemetryProvider, string>> = {
  sentry: 'VITE_TELEMETRY_SENTRY_ENABLED',
  posthog: 'VITE_TELEMETRY_POSTHOG_ENABLED',
};

export type TelemetryBuildFlags = Readonly<
  Record<TelemetryProvider, string | undefined>
>;

/** Read each flag by name so Vite can inline it in a production build. */
export function readTelemetryBuildFlags(): TelemetryBuildFlags {
  return {
    sentry: import.meta.env.VITE_TELEMETRY_SENTRY_ENABLED as string | undefined,
    posthog: import.meta.env.VITE_TELEMETRY_POSTHOG_ENABLED as
      | string
      | undefined,
  };
}

function isTelemetryProvider(value: unknown): value is TelemetryProvider {
  return (
    typeof value === 'string' &&
    (TELEMETRY_PROVIDERS as readonly string[]).includes(value)
  );
}

/** Whether the recorded decision permits this provider (build flags ignored). */
export function decisionPermits(
  provider: string,
  decision: TelemetryDecision = TELEMETRY_DECISION,
): boolean {
  if (!isTelemetryProvider(provider)) return false;
  if ((decision as { status?: unknown } | null)?.status !== 'DECIDED') {
    return false;
  }
  const permitted: unknown = (decision as { permitted?: unknown }).permitted;
  return Array.isArray(permitted) && permitted.includes(provider);
}

/** Whether this provider may load or start in this build. */
export function isTelemetryPermitted(
  provider: string,
  flags: TelemetryBuildFlags = readTelemetryBuildFlags(),
  decision: TelemetryDecision = TELEMETRY_DECISION,
): boolean {
  if (!isTelemetryProvider(provider)) return false;
  return decisionPermits(provider, decision) && flags[provider] === 'true';
}

export type TelemetryCspDirective = 'script-src' | 'connect-src';

/** The origins each provider needs, for the CSP of a build that permits it. */
export const TELEMETRY_CSP_ORIGINS: Readonly<
  Record<TelemetryProvider, Readonly<Record<TelemetryCspDirective, readonly string[]>>>
> = {
  sentry: {
    'script-src': [],
    'connect-src': [
      'https://sentry.io',
      'https://*.sentry.io',
      'https://*.ingest.us.sentry.io',
      'https://*.ingest.sentry.io',
    ],
  },
  posthog: {
    'script-src': ['https://us-assets.i.posthog.com'],
    'connect-src': [
      'https://us.i.posthog.com',
      'https://us-assets.i.posthog.com',
    ],
  },
};

/** Host suffixes that identify a CSP source as belonging to a provider. */
const TELEMETRY_HOST_SUFFIXES: Readonly<Record<TelemetryProvider, readonly string[]>> = {
  sentry: ['sentry.io'],
  posthog: ['posthog.com'],
};

/** The telemetry provider a CSP source token belongs to, if any. */
export function telemetryProviderOfCspSource(
  source: string,
): TelemetryProvider | null {
  const host = source
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/[/:?#].*$/, '');
  for (const provider of TELEMETRY_PROVIDERS) {
    if (
      TELEMETRY_HOST_SUFFIXES[provider].some(
        (suffix) => host === suffix || host.endsWith(`.${suffix}`),
      )
    ) {
      return provider;
    }
  }
  return null;
}

/** The telemetry origins a CSP directive may carry under a decision. */
export function permittedTelemetryOrigins(
  directive: TelemetryCspDirective,
  decision: TelemetryDecision = TELEMETRY_DECISION,
): string[] {
  return TELEMETRY_PROVIDERS.filter((provider) =>
    decisionPermits(provider, decision),
  ).flatMap((provider) => [...TELEMETRY_CSP_ORIGINS[provider][directive]]);
}
