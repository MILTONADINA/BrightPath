/**
 * Server-owned identity-ceremony configuration (ADR-005 AUTH-WEB-AC-006,
 * INV-SEC-030). Every value is read from trusted process environment, bounded
 * here and frozen. As with the BFF session runtime there is no lifetime, limit
 * or origin default: an unset enable flag yields a disabled ceremony runtime
 * and an enabled one with any invalid value refuses to start. Error messages
 * name the variable, never its value. The bounds are safety rails, not approved
 * lifetimes; the approved values are release-profile evidence (OWNER-INVITE-001
 * and OWNER-IDENTITY-001 are open).
 */
export interface BffCeremonyConfig {
  recoveryLinkMs: number;
  setupLinkMs: number;
  issueWindowSeconds: number;
  issueLimit: number;
  claimAttempts: number;
  verificationWindowSeconds: number;
  verificationLimit: number;
}

export const BFF_CEREMONY_ENV = Object.freeze({
  enabled: 'BFF_CEREMONIES_ENABLED',
  recoveryLinkSeconds: 'BFF_RECOVERY_LINK_SECONDS',
  setupLinkSeconds: 'BFF_SETUP_LINK_SECONDS',
  issueWindowSeconds: 'BFF_CEREMONY_ISSUE_WINDOW_SECONDS',
  issueLimit: 'BFF_CEREMONY_ISSUE_LIMIT',
  claimAttempts: 'BFF_CEREMONY_CLAIM_ATTEMPTS',
  verificationWindowSeconds: 'BFF_VERIFICATION_WINDOW_SECONDS',
  verificationLimit: 'BFF_VERIFICATION_LIMIT',
});

const DAY = 24 * 3600;
type Env = Readonly<Record<string, string | undefined>>;

function refuse(variable: string): never {
  throw new Error(`Invalid BFF ceremony configuration: ${variable}`);
}

function integer(env: Env, variable: string, min: number, max: number) {
  const value = env[variable];
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 12 ||
    !/^\d+$/.test(value)
  )
    refuse(variable);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max)
    refuse(variable);
  return parsed;
}

/** Enabled only when the flag is exactly `true`; anything else is disabled. */
export function isBffCeremoniesEnabled(env: Env): boolean {
  return env[BFF_CEREMONY_ENV.enabled] === 'true';
}

export function loadBffCeremonyConfig(env: Env): BffCeremonyConfig | null {
  if (!isBffCeremoniesEnabled(env)) return null;
  const e = BFF_CEREMONY_ENV;
  return Object.freeze({
    recoveryLinkMs: integer(env, e.recoveryLinkSeconds, 60, 7 * DAY) * 1000,
    setupLinkMs: integer(env, e.setupLinkSeconds, 60, 30 * DAY) * 1000,
    issueWindowSeconds: integer(env, e.issueWindowSeconds, 60, DAY),
    issueLimit: integer(env, e.issueLimit, 1, 20),
    claimAttempts: integer(env, e.claimAttempts, 1, 10),
    verificationWindowSeconds: integer(
      env,
      e.verificationWindowSeconds,
      60,
      DAY,
    ),
    verificationLimit: integer(env, e.verificationLimit, 1, 20),
  });
}
