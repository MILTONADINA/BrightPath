import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, type Browser, type BrowserContext, type Page } from '@playwright/test';
import {
  answersSignInChallenge,
  parseSeedCredentials,
  requirementLabels,
  resolvePrincipalCredentials,
  usesSharedSession,
  type AuthCredentials,
  type AuthPrincipal,
} from './auth-principals';
import { freshTotp } from './totp';

/**
 * E2E auth fixtures sign in through the real portal form. This deliberately
 * avoids direct storage injection: the production client owns encrypted
 * persistence, auth-state listeners, refresh, and profile hydration.
 *
 * Used by the student-enrollment, tenant-isolation, and any other spec
 * that needs to exercise authenticated UI without going through the
 * actual login form on every test.
 *
 * Credentials MUST be supplied via the `E2E_USER_EMAIL` / `E2E_USER_PASSWORD`
 * env vars (a dedicated, low-privilege test account on a throwaway test
 * tenant — never the platform owner). There is intentionally no hardcoded
 * fallback: credentials must never live in the repo.
 */

/**
 * The gitignored local accounts file of the self-hosted staging stack (see
 * auth-principals.ts). BP_SEED_CREDENTIALS names another path, as it does for
 * the staging proofs. A missing file only leaves those principals unavailable.
 */
const SEED_CREDENTIALS_PATH =
  process.env.BP_SEED_CREDENTIALS ??
  resolve(dirname(fileURLToPath(import.meta.url)), '../../../deploy/selfhost/seed-credentials.local.env');
const SEED_CREDENTIALS = existsSync(SEED_CREDENTIALS_PATH)
  ? parseSeedCredentials(readFileSync(SEED_CREDENTIALS_PATH, 'utf8'))
  : {};

const PRINCIPAL_CREDENTIALS = resolvePrincipalCredentials(process.env, SEED_CREDENTIALS);

/** The credentials of one principal, or a clear error naming where they come from. */
export function credentialsOf(principal: AuthPrincipal): NonNullable<AuthCredentials> {
  const pair = PRINCIPAL_CREDENTIALS[principal];
  if (!pair) {
    throw new Error(
      `${requirementLabels[principal]} must be set with a dedicated test account; ` +
        'never use the platform owner.',
    );
  }
  return pair;
}

/** The portal sign-in challenge step (SignInMfaStep): heading "Two-step sign-in". */
export const signInMfaStep = (page: Page) => page.getByRole('region', { name: 'Two-step sign-in' });

export const authRequirements = Object.fromEntries(
  (Object.keys(PRINCIPAL_CREDENTIALS) as AuthPrincipal[]).map((principal) => [
    principal,
    {
      available: PRINCIPAL_CREDENTIALS[principal] !== null,
      notVerified:
        `NOT VERIFIED: the ${principal} authenticated Playwright journey did not run; ` +
        `${requirementLabels[principal]} are unset.`,
    },
  ]),
) as Record<AuthPrincipal, { available: boolean; notVerified: string }>;

/**
 * Sign in via the actual login form. Going through the UI ensures every
 * supabase-js side-effect (auth state change listeners, token refresh,
 * onauthchange callbacks) runs in the correct order. Direct localStorage
 * injection would skip that lifecycle and the AuthContext would render
 * with `user=null` even though the storage adapter shows a hydrated key.
 */
export async function submitPasswordSignIn(page: Page, principal: AuthPrincipal) {
  const pair = credentialsOf(principal);

  await page.goto('/auth', { waitUntil: 'domcontentloaded' });

  const emailInput = page.locator('#email-login, input[name="email"]').first();
  const passwordInput = page.locator('#password, input[type="password"]').first();
  const submitBtn = page.getByRole('button', { name: /^sign in$/i });

  await emailInput.waitFor({ timeout: 10_000 });
  await emailInput.fill(pair.email);
  await passwordInput.fill(pair.password);
  await submitBtn.click();
}

/**
 * A signed-in shell is mounted: both authenticated layouts (RoleBasedLayout's
 * AppHeader and DashboardLayout) carry the notifications button; the public
 * pages and the signed-out start screen at '/' do not.
 */
export const signedInShell = (page: Page) =>
  page.getByRole('button', { name: /notification/i }).first();

/**
 * Enters a fresh code from the principal's enrolled factor into the sign-in
 * challenge step, then waits for the post-MFA landing: off /auth* (the
 * ceremony page reloads /auth, which forwards to the role home) AND a
 * signed-in shell element. Returning on the click alone let a caller's next
 * page.goto race the in-flight challenge and that reload (measured on local
 * staging: it landed on '/').
 */
export async function answerSignInChallenge(page: Page, principal: AuthPrincipal) {
  const { totpSecret } = credentialsOf(principal);
  if (!totpSecret) throw new Error(`${principal} has no enrolled TOTP factor in the local accounts file.`);
  const step = signInMfaStep(page);
  const codeInput = step.getByLabel('6-digit code from your authenticator app');
  const verify = step.getByRole('button', { name: 'Verify code' });
  const code = await freshTotp(totpSecret);
  // The step can re-render once its challenge resolves and clear an early entry (measured on staging run-041550:
  // empty field, disabled button, fixture timeout). Re-enter the same unspent code until the button accepts it.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await codeInput.fill(code);
    if (await verify.isEnabled({ timeout: 5_000 }).catch(() => false)) break;
  }
  await verify.click();
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 30_000 });
  await signedInShell(page).waitFor({ state: 'visible', timeout: 30_000 });
}

async function loginViaUI(page: Page, principal: AuthPrincipal) {
  await submitPasswordSignIn(page, principal);
  // A principal the backend challenges answers the step first; a recorded factor alone is not a challenge
  // (auth-principals.ts answersSignInChallenge: the P3 guardian/payer hold one but are password-only).
  if (answersSignInChallenge(principal)) {
    await signInMfaStep(page).waitFor({ timeout: 30_000 });
    await answerSignInChallenge(page, principal);
  }

  // Wait until we leave /auth — successful sign-in triggers a route
  // change to either / or a role-based home (/dashboard, /admin, etc.).
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), {
    timeout: 30_000,
  });
}

type AuthFixtures = {
  authedPage: Page;
  adminPage: Page;
  teacherPage: Page;
  parentPage: Page;
  studentPage: Page;
  financePage: Page;
  financeApproverPage: Page;
  stepupPage: Page;
  operatorPage: Page;
  /** FR-010: an independent approver in its own browser context, so the admin's session in `page` is untouched. */
  gradeApproverPage: Page;
  /**
   * The shared school administrator in its OWN browser context: a journey that drives another principal in the
   * default `page` (P3 G-04 revoke: the guardian must stay signed in while staff revoke) needs both alive at once.
   */
  adminSeparatePage: Page;
  relationshipAdminSeparatePage: Page;
  /**
   * The full-*.spec.ts staff journeys: seed.sh's role-holding school administrator (SYNTH_ADMIN_* in the local
   * accounts file, never E2E_ADMIN_*; auth-principals.ts `seededAdmin`), signed in on the test's own page.
   */
  seededAdminPage: Page;
  /** P3 G-04/G-06: the synthetic guardian (one live GUARDIAN relationship), signed in as `parent`. */
  guardianPage: Page;
  /** P3 P-02: the synthetic payer (one live PAYER relationship, no guardian one), signed in as `parent`. */
  payerPage: Page;
  /** P3 S-01/S-02: the synthetic learner (bound to one learner by students.profile_id), signed in as `student`. */
  learnerPage: Page;
};

/**
 * One password sign-in per principal per worker. The backend charges a durable password-login budget
 * (FR-002: 5 per identifier per 900 s, answering a generic 429), and a list A run would otherwise sign the
 * shared administrator in more often than that. Later journeys restore the session cookie into their own fresh
 * context; the portal re-reads its in-memory CSRF proof from GET /auth/web-session/status on load
 * (lib/web-session/csrf-proof.ts), which restoredSession() triggers the same way a user's own load does by
 * navigating to /auth. The policy (which principals share, and which journeys opt out) lives in
 * auth-principals.ts (usesSharedSession).
 *
 * The reused state is the browser's own cookie jar, held in this worker's memory: no credential, cookie or
 * storage-state file is ever written to the repo, the output dir or a log, so teardown has nothing to delete.
 * A restored session that the server no longer accepts (revoked, expired) falls back to a fresh sign-in.
 *
 * One worker is one spec file, so the count that matters is the number of FILES that use a principal, not the
 * number of journeys: a list A run that gave every journey its own file would spend one sign-in per file and
 * exhaust the budget. That is why a principal's list A journeys are grouped into few files (list-a-audit.ts
 * and list-a-sessions.ts are declared by list-a-attendance.spec.ts and list-a-learners.spec.ts), and why
 * `harness.check.ts` fails when a fourth file starts signing the shared administrator in.
 */
type SessionCookies = Awaited<ReturnType<BrowserContext['cookies']>>;
const sessionByPrincipal = new Map<AuthPrincipal, SessionCookies>();

/**
 * Drops the reused session of `principal`. A journey that ends that principal's sessions on the server (sign-out,
 * factor removal, "sign a person out everywhere") calls this once the end is proven, so the next journey signs in
 * fresh immediately instead of spending a restore attempt on a session the server has already ended.
 */
export function forgetSession(principal: AuthPrincipal): void {
  sessionByPrincipal.delete(principal);
}

async function restoredSession(page: Page, principal: AuthPrincipal): Promise<boolean> {
  const cookies = sessionByPrincipal.get(principal);
  if (!cookies) return false;
  await page.context().addCookies(cookies);
  // /auth forwards a signed-in session to the role home (the same landing a fresh sign-in waits for); '/' does not.
  await page.goto('/auth', { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 15_000 });
    await signedInShell(page).waitFor({ state: 'visible', timeout: 15_000 });
  } catch {
    // Evidence for the run log only: which principal and where the restore landed (no cookie, no credential).
    console.warn(`session restore refused for ${principal}; landed on ${new URL(page.url()).pathname}`);
    sessionByPrincipal.delete(principal);
    await page.context().clearCookies();
    return false;
  }
  return !new URL(page.url()).pathname.startsWith('/auth');
}

async function authenticatedPage(
  page: Page,
  use: (page: Page) => Promise<void>,
  principal: AuthPrincipal,
  journeySignsInFresh: boolean,
) {
  const reuse = usesSharedSession(principal, journeySignsInFresh);
  if (!(reuse && (await restoredSession(page, principal)))) {
    await loginViaUI(page, principal);
    if (reuse) sessionByPrincipal.set(principal, await page.context().cookies());
  }
  await use(page);
  // The BFF may rotate the session cookie during a journey (refresh); keep the latest one for the next journey.
  if (reuse && sessionByPrincipal.has(principal)) {
    const latest = await page.context().cookies().catch(() => null);
    if (latest && latest.length > 0) sessionByPrincipal.set(principal, latest);
  }
}

/**
 * A signed-in fixture has its own budget, separate from the test's. A principal with two-step sign-in waits for an
 * unspent TOTP window (totp.ts, up to one 30 s step) because the provider refuses a replayed code, so serial
 * journeys that sign the same principal in twice inside one window need sign-in time plus that wait.
 */
const SIGN_IN_FIXTURE_TIMEOUT_MS = 75_000;

/**
 * A principal signed in on a page of its OWN browser context.
 *
 * The `page` fixture is one page per test, so two principal fixtures that take it (adminPage + guardianPage, say)
 * would share one tab and the second sign-in would replace the first session. A journey that needs two principals
 * alive at the same time asks for one of the separate-context fixtures instead. A manual context does not inherit
 * the config's `use`; the staging TLS pin is a launch option, so it is shared.
 */
async function separateContextPage(
  browser: Browser,
  baseURL: string | undefined,
  freshSignIn: boolean,
  principal: AuthPrincipal,
  use: (page: Page) => Promise<void>,
): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    await authenticatedPage(await context.newPage(), use, principal, freshSignIn);
  } finally {
    await context.close();
  }
}

/**
 * `freshSignIn` opts one journey (or one describe) out of the shared session: it then signs in for itself and
 * never stores, replaces or ends the session the other journeys reuse. Journeys whose subject is the sign-in
 * ceremony declare it, e.g. `test.use({ freshSignIn: true })`.
 */
type AuthOptions = { freshSignIn: boolean };

export const test = base.extend<AuthFixtures & AuthOptions>({
  freshSignIn: [false, { option: true }],
  authedPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'default', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  adminPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'admin', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  teacherPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'teacher', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  parentPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'parent', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  studentPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'student', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  financePage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'finance', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  financeApproverPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'financeApprover', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  stepupPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'stepup', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  operatorPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'operator', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  guardianPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'guardian', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  payerPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'payer', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  learnerPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'learner', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  seededAdminPage: [async ({ page, freshSignIn }, use) => authenticatedPage(page, use, 'seededAdmin', freshSignIn), { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS }],
  adminSeparatePage: [
    async ({ browser, baseURL, freshSignIn }, use) =>
      separateContextPage(browser, baseURL, freshSignIn, 'admin', use),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  relationshipAdminSeparatePage: [
    async ({ browser, baseURL, freshSignIn }, use) =>
      separateContextPage(browser, baseURL, freshSignIn, 'relationshipAdmin', use),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  gradeApproverPage: [
    async ({ browser, baseURL, freshSignIn }, use) =>
      separateContextPage(browser, baseURL, freshSignIn, 'gradeApprover', use),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
});

export { expect } from '@playwright/test';
