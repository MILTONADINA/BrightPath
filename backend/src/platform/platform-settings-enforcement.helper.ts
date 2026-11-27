/**
 * Legacy platform API-key records are metadata only. No request guard resolves
 * a presented secret against these rows, so the response must say so and must
 * never expose credential material persisted by an earlier release.
 */
export const PLATFORM_API_KEY_ENFORCEMENT = {
  authenticates_requests: false,
  notes: [
    'Platform API-key records are read-only metadata; no endpoint accepts them ' +
      'for authentication.',
    'Secret material is stripped from reads; only non-secret metadata such as ' +
      'key_prefix is returned.',
  ],
} as const;

const SECRET_FIELDS = [
  'key',
  'secret',
  'token',
  'api_key',
  'apiKey',
  'apiSecret',
  'api_secret',
  'plaintext_key',
  'raw_key',
] as const;

const SERVER_COMPUTED_FIELDS = ['authenticates_requests'] as const;

function safeMetadata(entry: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = { ...entry };
  for (const field of SECRET_FIELDS) delete safe[field];
  for (const field of SERVER_COMPUTED_FIELDS) delete safe[field];
  return safe;
}

export function presentApiKeys(
  keys: Array<Record<string, unknown>>,
): Array<Record<string, unknown>> {
  return keys.map((key) => ({
    ...safeMetadata(key),
    authenticates_requests: false,
  }));
}
