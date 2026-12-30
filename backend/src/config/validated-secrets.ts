/**
 * Feature 80 FR-020 (INV-SEC-005): one accessor for server secrets.
 *
 * `validateAppEnv` captures the validated values once at startup; helpers
 * call `validatedSecret(name)` instead of reading `process.env` themselves.
 * Outside a booted app (a script or a unit test) the accessor applies the
 * same rule to the environment value before returning it, so no caller ever
 * receives an absent or too-short secret. Errors name the variable only,
 * never the value (code SECRET_NOT_CONFIGURED).
 *
 * The configured values are also handed to log redaction so a secret or an
 * encoding of it never survives into a log line.
 */

/**
 * Same presence rule as the Joi schema in app-env-validation.ts (non-empty).
 * FR-005: SUPABASE_JWT_SECRET is deliberately absent; provider JWT material is
 * never handed out as an application key root.
 */
export const SERVER_SECRET_RULES = Object.freeze({
  ENCRYPTION_KEY: { minLength: 1 },
  EVENT_FEED_CURSOR_SECRET: { minLength: 1 },
  SUPABASE_SERVICE_ROLE_KEY: { minLength: 1 },
} as const);

export type ServerSecretName = keyof typeof SERVER_SECRET_RULES;

export class SecretNotConfiguredError extends Error {
  readonly code = 'SECRET_NOT_CONFIGURED' as const;
  constructor(readonly secretName: string) {
    super(`SECRET_NOT_CONFIGURED: ${secretName}`);
    this.name = 'SecretNotConfiguredError';
  }
}

let captured: Readonly<Partial<Record<ServerSecretName, string>>> | null = null;

function check(name: ServerSecretName, value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.length < SERVER_SECRET_RULES[name].minLength
  )
    throw new SecretNotConfiguredError(name);
  return value;
}

/** Called by validateAppEnv with the validated environment. */
export function captureValidatedSecrets(env: Record<string, unknown>): void {
  const out: Partial<Record<ServerSecretName, string>> = {};
  for (const name of Object.keys(SERVER_SECRET_RULES) as ServerSecretName[]) {
    const value = env[name];
    if (typeof value === 'string' && value) out[name] = value;
  }
  captured = Object.freeze(out);
}

export function validatedSecret(name: ServerSecretName): string {
  const value = captured?.[name] ?? process.env[name];
  return check(name, value);
}

/** Configured secret values for log redaction only; never serialised. */
export function configuredSecretValues(): string[] {
  const values = captured ? Object.values(captured) : [];
  return values.filter(
    (v): v is string => typeof v === 'string' && v.length >= 8,
  );
}

/** Test seam: forget the captured values. */
export function resetValidatedSecretsForTest(): void {
  captured = null;
}
