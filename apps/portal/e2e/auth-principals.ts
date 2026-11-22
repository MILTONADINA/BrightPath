export type AuthPrincipal =
  | 'default'
  | 'admin'
  | 'teacher'
  | 'parent'
  | 'student'
  | 'finance'
  | 'stepup'
  | 'operator';

/**
 * `totpSecret` (base32) is present only for the TOTP-enrolled synthetic
 * principals written by deploy/selfhost/seed/e2e-principals.mjs.
 */
export type AuthCredentials = { email: string; password: string; totpSecret?: string } | null;

type AuthEnvironment = Record<string, string | undefined>;

function credentials(email: string | undefined, password: string | undefined): AuthCredentials {
  return email && password ? { email, password } : null;
}

/** A TOTP principal is usable only with all three values: it cannot sign in without a code. */
function totpCredentials(
  email: string | undefined,
  password: string | undefined,
  totpSecret: string | undefined,
): AuthCredentials {
  return email && password && totpSecret ? { email, password, totpSecret } : null;
}

/**
 * The shared school administrator. On the self-hosted staging stack it is in
 * the MFA-required population, so seed/e2e-principals.mjs records a synthetic
 * TOTP factor for seed.sh's administrator (SYNTH_ADMIN_TOTP_SECRET, local
 * accounts file only). E2E_ADMIN_* still wins; the recorded secret is attached
 * only when those name the same seeded account, so another environment's
 * administrator never borrows it. Without E2E_ADMIN_* the seeded triple is used.
 */
function adminCredentials(environment: AuthEnvironment, seed: AuthEnvironment): AuthCredentials {
  const fromEnvironment = credentials(environment.E2E_ADMIN_EMAIL, environment.E2E_ADMIN_PASSWORD);
  if (!fromEnvironment) {
    return totpCredentials(seed.SYNTH_ADMIN_EMAIL, seed.SYNTH_ADMIN_PASSWORD, seed.SYNTH_ADMIN_TOTP_SECRET);
  }
  const seeded = seed.SYNTH_ADMIN_EMAIL && seed.SYNTH_ADMIN_TOTP_SECRET;
  return seeded && seed.SYNTH_ADMIN_EMAIL === fromEnvironment.email
    ? { ...fromEnvironment, totpSecret: seed.SYNTH_ADMIN_TOTP_SECRET }
    : fromEnvironment;
}

/**
 * The step-up and platform-operator principals come ONLY from the gitignored
 * local accounts file of the self-hosted staging stack
 * (deploy/selfhost/seed-credentials.local.env: written mode 600 by seed.sh and
 * extended by seed/e2e-principals.mjs). They are never read from the process
 * environment and never committed.
 */
export function resolvePrincipalCredentials(
  environment: AuthEnvironment,
  seedCredentials: AuthEnvironment = {},
): Record<AuthPrincipal, AuthCredentials> {
  return {
    default: credentials(environment.E2E_USER_EMAIL, environment.E2E_USER_PASSWORD),
    admin: adminCredentials(environment, seedCredentials),
    teacher: credentials(environment.E2E_TEACHER_EMAIL, environment.E2E_TEACHER_PASSWORD),
    parent: credentials(environment.E2E_PARENT_EMAIL, environment.E2E_PARENT_PASSWORD),
    student: credentials(environment.E2E_STUDENT_EMAIL, environment.E2E_STUDENT_PASSWORD),
    finance: credentials(environment.E2E_FINANCE_EMAIL, environment.E2E_FINANCE_PASSWORD),
    stepup: totpCredentials(
      seedCredentials.SYNTH_STEPUP_EMAIL,
      seedCredentials.SYNTH_STEPUP_PASSWORD,
      seedCredentials.SYNTH_STEPUP_TOTP_SECRET,
    ),
    operator: totpCredentials(
      seedCredentials.SYNTH_OPERATOR_EMAIL,
      seedCredentials.SYNTH_OPERATOR_PASSWORD,
      seedCredentials.SYNTH_OPERATOR_TOTP_SECRET,
    ),
  };
}

/** Parses the KEY=VALUE lines of the local accounts file; comments and blank lines are ignored. */
export function parseSeedCredentials(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split('\n')) {
    if (line.startsWith('#') || !line.includes('=')) continue;
    const at = line.indexOf('=');
    values[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return values;
}

const SEED_FILE = 'deploy/selfhost/seed-credentials.local.env (seed.sh, then seed/e2e-principals.mjs)';

export const requirementLabels: Record<AuthPrincipal, string> = {
  default: 'E2E_USER_EMAIL / E2E_USER_PASSWORD',
  admin: `E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD, or SYNTH_ADMIN_EMAIL / SYNTH_ADMIN_PASSWORD / SYNTH_ADMIN_TOTP_SECRET in ${SEED_FILE}`,
  teacher: 'E2E_TEACHER_EMAIL / E2E_TEACHER_PASSWORD',
  parent: 'E2E_PARENT_EMAIL / E2E_PARENT_PASSWORD',
  student: 'E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD',
  finance: 'E2E_FINANCE_EMAIL / E2E_FINANCE_PASSWORD',
  stepup: `SYNTH_STEPUP_EMAIL / SYNTH_STEPUP_PASSWORD / SYNTH_STEPUP_TOTP_SECRET in ${SEED_FILE}`,
  operator: `SYNTH_OPERATOR_EMAIL / SYNTH_OPERATOR_PASSWORD / SYNTH_OPERATOR_TOTP_SECRET in ${SEED_FILE}`,
};
