export type AuthPrincipal =
  | 'default'
  | 'admin'
  | 'teacher'
  | 'parent'
  | 'student'
  | 'finance'
  | 'financeApprover'
  | 'stepup'
  | 'operator'
  | 'gradeApprover'
  | 'guardian'
  | 'payer'
  | 'relationshipAdmin'
  | 'seededAdmin'
  | 'learner';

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
 * Principals whose every journey is about the ceremony itself: they always sign in afresh, so an elevation
 * answered by one journey never carries into the next. `stepup` answers the sign-in challenge and elevates
 * (BP-IDENTITY-MFA-001, BP-SESSION-ELEVATE-001); `operator` elevates a platform grant issue and removal.
 */
export const FRESH_SIGN_IN_PRINCIPALS: ReadonlySet<AuthPrincipal> = new Set<AuthPrincipal>([
  'stepup',
  'operator',
]);

/**
 * Whether a journey may reuse the session its worker already established for `principal`, instead of signing
 * that principal in again.
 *
 * The backend charges a durable password-login budget (FR-002: 5 sign-ins per identity per 900 s, answering a
 * generic 429) and a TOTP code cannot be replayed inside its 30 s step, so signing a shared principal in once
 * per journey exhausts the budget and fails later journeys at "Two-step sign-in" or with 429 on
 * /auth/web-session/login. Reuse is therefore the default. `journeySignsInFresh` is the `freshSignIn` fixture
 * option: a journey that tests signing in, MFA, a step-up, a session revocation the principal suffers or a
 * sign-out must never take the shared session, because the session it ends would be the one the next journey
 * tries to restore.
 *
 * `readOnlyJourneys` is the fixture option of a describe whose journeys only read: they never elevate and never
 * end the session, so a FRESH_SIGN_IN_PRINCIPALS principal may reuse its session there too (the operator's
 * read-only console journeys in full-commercial-platform.spec.ts). It never overrides `journeySignsInFresh`.
 */
export function usesSharedSession(
  principal: AuthPrincipal,
  journeySignsInFresh: boolean,
  readOnlyJourneys = false,
): boolean {
  if (journeySignsInFresh) return false;
  return readOnlyJourneys || !FRESH_SIGN_IN_PRINCIPALS.has(principal);
}

/**
 * Principals the BACKEND challenges at a password sign-in, i.e. the ones whose recorded factor is spent during
 * login (mfa-policy.guard.ts `mfaStillRequired` over `principalRequiresMfa`, plus a tenant's require_mfa).
 *
 * Today that is exactly the platform-operator and school-administrator population
 * (backend/src/auth/mfa-required-principal.helper.ts: platform_admin, super_admin, admin/school_admin,
 * principal, owner/school_owner, org_admin). A recorded `totpSecret` is NOT the same thing as a challenge:
 * seed/e2e-principals.mjs enrols one factor for every synthetic principal it creates, including the P3 guardian
 * and payer, whose `parent` label is outside that population. Journeys that treat a missing challenge as a
 * pending ceremony therefore ask this set, never the presence of a secret.
 */
export const SIGN_IN_CHALLENGE_PRINCIPALS: ReadonlySet<AuthPrincipal> = new Set<AuthPrincipal>([
  'admin',
  'relationshipAdmin',
  'seededAdmin',
  'stepup',
  'operator',
  'gradeApprover',
]);

/** True when `principal` answers the portal's two-step sign-in step as part of signing in. */
export function answersSignInChallenge(principal: AuthPrincipal): boolean {
  return SIGN_IN_CHALLENGE_PRINCIPALS.has(principal);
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
  // An explicitly supplied administrator (for example the invited first school
  // administrator) brings its own enrolled factor; it never borrows the seed's.
  if (environment.E2E_ADMIN_TOTP_SECRET)
    return { ...fromEnvironment, totpSecret: environment.E2E_ADMIN_TOTP_SECRET };
  const seeded = seed.SYNTH_ADMIN_EMAIL && seed.SYNTH_ADMIN_TOTP_SECRET;
  return seeded && seed.SYNTH_ADMIN_EMAIL === fromEnvironment.email
    ? { ...fromEnvironment, totpSecret: seed.SYNTH_ADMIN_TOTP_SECRET }
    : fromEnvironment;
}

/**
 * A role principal of seed.sh: E2E_<ROLE>_* still wins; without it the seeded
 * pair in the local accounts file is used (seed.sh writes it, mode 600).
 */
function seededOrEnvironment(
  environment: AuthEnvironment,
  seed: AuthEnvironment,
  role: 'TEACHER' | 'FINANCE' | 'FINANCE_APPROVER',
  seedPrefix: 'TEACHER' | 'PREPARER' | 'APPROVER',
): AuthCredentials {
  return (
    credentials(environment[`E2E_${role}_EMAIL`], environment[`E2E_${role}_PASSWORD`]) ??
    credentials(seed[`SYNTH_${seedPrefix}_EMAIL`], seed[`SYNTH_${seedPrefix}_PASSWORD`])
  );
}

/**
 * A P3 guardian, payer or learner: E2E_<ROLE>_* wins (plus E2E_<ROLE>_TOTP_SECRET when that account has a factor);
 * otherwise the seed's triple from the local accounts file. The seeded factor is never borrowed by another
 * address, and a missing secret only means the sign-in expects no challenge (see answersSignInChallenge).
 */
function p3PrincipalCredentials(
  environment: AuthEnvironment,
  seed: AuthEnvironment,
  role: 'GUARDIAN' | 'PAYER' | 'STUDENT',
  seedPrefix: 'GUARDIAN' | 'PAYER' | 'LEARNER',
): AuthCredentials {
  const fromEnvironment = credentials(environment[`E2E_${role}_EMAIL`], environment[`E2E_${role}_PASSWORD`]);
  if (fromEnvironment) {
    const totpSecret = environment[`E2E_${role}_TOTP_SECRET`];
    return totpSecret ? { ...fromEnvironment, totpSecret } : fromEnvironment;
  }
  return totpCredentials(
    seed[`SYNTH_${seedPrefix}_EMAIL`],
    seed[`SYNTH_${seedPrefix}_PASSWORD`],
    seed[`SYNTH_${seedPrefix}_TOTP_SECRET`],
  );
}

/** seed.sh's school administrator (live `admin` user_roles row), from the local accounts file only. */
function seededAdminCredentials(seed: AuthEnvironment): AuthCredentials {
  return totpCredentials(seed.SYNTH_ADMIN_EMAIL, seed.SYNTH_ADMIN_PASSWORD, seed.SYNTH_ADMIN_TOTP_SECRET);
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
    teacher: seededOrEnvironment(environment, seedCredentials, 'TEACHER', 'TEACHER'),
    parent: credentials(environment.E2E_PARENT_EMAIL, environment.E2E_PARENT_PASSWORD),
    // The `student` journeys (full-school-ops-a clinical, counselling and boarding welfare audience; full-lms learner
    // journeys) sign in as the only seeded `student` account: the synthetic learner seed/e2e-principals.sql writes
    // (SYNTH_LEARNER_*, local accounts file). E2E_STUDENT_* still wins, exactly as it does for `learner`.
    student: p3PrincipalCredentials(environment, seedCredentials, 'STUDENT', 'LEARNER'),
    // The finance PREPARER, not the approver: the statement journey opens
    // /finance/reports, which the portal offers to the preparer's `finance`
    // label but not to the approver's `bursar` label, and only the preparer
    // holds BP-INVOICE-ISSUE-001 for the invoice a statement reads (both hold
    // BP-STATEMENT-VIEW-001 in first-school-role.catalogue.ts).
    finance: seededOrEnvironment(environment, seedCredentials, 'FINANCE', 'PREPARER'),
    financeApprover: seededOrEnvironment(environment, seedCredentials, 'FINANCE_APPROVER', 'APPROVER'),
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
    // Feature 21 staff journeys (P3): always the seeded school administrator, which holds a live `admin`
    // user_roles row. The learner-relationship routes are role-guarded and the Q-09 staging grant is keyed on
    // that label, so a grant-only administrator (E2E_ADMIN_* in list A) is refused there by design until the
    // school-role catalogue carries the relationship operations (OWNER-GRANT-001). Never overridden by E2E_*.
    relationshipAdmin: seededAdminCredentials(seedCredentials),
    // The full-*.spec.ts staff journeys: the same seeded, role-holding school administrator, read only from the
    // local accounts file. The runner's E2E_ADMIN_* names the invited step-up administrator, which holds a role
    // GRANT but no user_roles row, so the portal's role-label route allowlist refuses it before the screen the
    // journey proves; a denial observed with it would prove nothing. Never overridden by E2E_*.
    seededAdmin: seededAdminCredentials(seedCredentials),
    // FR-010 separation of duties: a second school administrator, invited by the operator in
    // seed/e2e-principals.mjs and a different person from the list A admin. Only the seeded account.
    gradeApprover: totpCredentials(
      seedCredentials.SYNTH_GRADE_APPROVER_EMAIL,
      seedCredentials.SYNTH_GRADE_APPROVER_PASSWORD,
      seedCredentials.SYNTH_GRADE_APPROVER_TOTP_SECRET,
    ),
    // P3 matrix step 9 (G-04/G-06, P-02): the two synthetic guardian/payer accounts seed/e2e-principals.sql
    // writes as TEST DATA (the guardian invitation ceremony is unbuilt, Q-08). They sign in as `parent`.
    guardian: p3PrincipalCredentials(environment, seedCredentials, 'GUARDIAN', 'GUARDIAN'),
    payer: p3PrincipalCredentials(environment, seedCredentials, 'PAYER', 'PAYER'),
    // P3 matrix step 8 (S-01/S-02): the synthetic learner seed/e2e-principals.sql writes as TEST DATA, bound to
    // one learner by students.profile_id only (no relationship). E2E_STUDENT_* still wins, which also drops the
    // seeded E2E_STUDENT_LEARNER_ID (list-a-fixtures.ts). It signs in as `student`, password-only.
    learner: p3PrincipalCredentials(environment, seedCredentials, 'STUDENT', 'LEARNER'),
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
  admin: `E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD (optional E2E_ADMIN_TOTP_SECRET), or SYNTH_ADMIN_EMAIL / SYNTH_ADMIN_PASSWORD / SYNTH_ADMIN_TOTP_SECRET in ${SEED_FILE}`,
  teacher: `E2E_TEACHER_EMAIL / E2E_TEACHER_PASSWORD, or SYNTH_TEACHER_EMAIL / SYNTH_TEACHER_PASSWORD in ${SEED_FILE}`,
  parent: 'E2E_PARENT_EMAIL / E2E_PARENT_PASSWORD',
  student: `E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD, or SYNTH_LEARNER_EMAIL / SYNTH_LEARNER_PASSWORD / SYNTH_LEARNER_TOTP_SECRET in ${SEED_FILE}`,
  finance: `E2E_FINANCE_EMAIL / E2E_FINANCE_PASSWORD, or SYNTH_PREPARER_EMAIL / SYNTH_PREPARER_PASSWORD in ${SEED_FILE}`,
  financeApprover: `E2E_FINANCE_APPROVER_EMAIL / E2E_FINANCE_APPROVER_PASSWORD, or SYNTH_APPROVER_EMAIL / SYNTH_APPROVER_PASSWORD in ${SEED_FILE}`,
  stepup: `SYNTH_STEPUP_EMAIL / SYNTH_STEPUP_PASSWORD / SYNTH_STEPUP_TOTP_SECRET in ${SEED_FILE}`,
  operator: `SYNTH_OPERATOR_EMAIL / SYNTH_OPERATOR_PASSWORD / SYNTH_OPERATOR_TOTP_SECRET in ${SEED_FILE}`,
  gradeApprover: `SYNTH_GRADE_APPROVER_EMAIL / SYNTH_GRADE_APPROVER_PASSWORD / SYNTH_GRADE_APPROVER_TOTP_SECRET in ${SEED_FILE}`,
  guardian: `E2E_GUARDIAN_EMAIL / E2E_GUARDIAN_PASSWORD, or SYNTH_GUARDIAN_EMAIL / SYNTH_GUARDIAN_PASSWORD / SYNTH_GUARDIAN_TOTP_SECRET in ${SEED_FILE}`,
  payer: `E2E_PAYER_EMAIL / E2E_PAYER_PASSWORD, or SYNTH_PAYER_EMAIL / SYNTH_PAYER_PASSWORD / SYNTH_PAYER_TOTP_SECRET in ${SEED_FILE}`,
  relationshipAdmin: `SYNTH_ADMIN_EMAIL / SYNTH_ADMIN_PASSWORD / SYNTH_ADMIN_TOTP_SECRET in ${SEED_FILE} (never E2E_ADMIN_*)`,
  seededAdmin: `SYNTH_ADMIN_EMAIL / SYNTH_ADMIN_PASSWORD / SYNTH_ADMIN_TOTP_SECRET in ${SEED_FILE} (never E2E_ADMIN_*)`,
  learner: `E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD, or SYNTH_LEARNER_EMAIL / SYNTH_LEARNER_PASSWORD / SYNTH_LEARNER_TOTP_SECRET in ${SEED_FILE}`,
};
