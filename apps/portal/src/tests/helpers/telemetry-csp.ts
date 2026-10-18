/**
 * INV-SEC-032 — compare a Content-Security-Policy with the telemetry decision.
 *
 * Two directions, because either one alone is a hole:
 *  - a policy must not admit the origin of a provider the decision does not
 *    permit (an origin no initialiser may use is only an exfiltration path);
 *  - when `requirePermitted` is set, a policy must carry every origin a
 *    permitted provider needs, or recording the decision silently breaks it.
 */
import {
  TELEMETRY_CSP_ORIGINS,
  decisionPermits,
  telemetryProviderOfCspSource,
  type TelemetryCspDirective,
} from '@/lib/telemetry/telemetry-gate';
import {
  TELEMETRY_PROVIDERS,
  type TelemetryDecision,
} from '@/lib/telemetry/telemetry-decision';

export function parseCspDirectives(policy: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const raw of policy.split(';')) {
    const [name, ...sources] = raw.trim().split(/\s+/).filter(Boolean);
    if (name) directives.set(name, [...(directives.get(name) ?? []), ...sources]);
  }
  return directives;
}

export function telemetryCspProblems(
  policy: string,
  decision: TelemetryDecision,
  options: { requirePermitted: boolean },
): string[] {
  const problems: string[] = [];
  const directives = parseCspDirectives(policy);

  for (const [directive, sources] of directives) {
    for (const source of sources) {
      const provider = telemetryProviderOfCspSource(source);
      if (provider && !decisionPermits(provider, decision)) {
        problems.push(
          `${directive} admits ${source}, but the telemetry decision does not permit ${provider}`,
        );
      }
    }
  }

  if (options.requirePermitted) {
    for (const provider of TELEMETRY_PROVIDERS) {
      if (!decisionPermits(provider, decision)) continue;
      for (const directive of ['script-src', 'connect-src'] as TelemetryCspDirective[]) {
        const present = directives.get(directive) ?? [];
        for (const origin of TELEMETRY_CSP_ORIGINS[provider][directive]) {
          if (!present.includes(origin)) {
            problems.push(
              `${directive} lacks ${origin}, which permitted provider ${provider} needs`,
            );
          }
        }
      }
    }
  }

  return problems;
}
