/**
 * Feature 51 FR-007 / SC-004: credential-canary sweep over the server-side
 * surfaces a seeded fake credential must never reach: logs, error reports,
 * URLs and response bodies/headers. Findings name the canary LABEL, never its
 * value, so a failing sweep cannot itself leak the credential.
 */

export interface ApiAuthorityCanary {
  label: string;
  value: string;
}

export type ApiAuthorityCanarySurface =
  'log' | 'error_report' | 'url' | 'response_body' | 'response_header';

export interface ApiAuthorityCanaryFinding {
  surface: ApiAuthorityCanarySurface;
  index: number;
  canary: string;
}

/** Raw, percent-encoded, base64 and base64url spellings of one canary. */
function spellings(value: string): string[] {
  const bytes = Buffer.from(value, 'utf8');
  return [
    ...new Set([
      value,
      encodeURIComponent(value),
      bytes.toString('base64'),
      bytes.toString('base64url'),
    ]),
  ].filter((form) => form.length > 0);
}

export function sweepApiAuthorityCanaries(
  surfaces: Partial<Record<ApiAuthorityCanarySurface, readonly string[]>>,
  canaries: readonly ApiAuthorityCanary[],
): ApiAuthorityCanaryFinding[] {
  const findings: ApiAuthorityCanaryFinding[] = [];
  for (const [surface, texts] of Object.entries(surfaces) as [
    ApiAuthorityCanarySurface,
    readonly string[],
  ][]) {
    texts.forEach((text, index) => {
      for (const canary of canaries) {
        if (spellings(canary.value).some((form) => text.includes(form))) {
          findings.push({ surface, index, canary: canary.label });
        }
      }
    });
  }
  return findings;
}
