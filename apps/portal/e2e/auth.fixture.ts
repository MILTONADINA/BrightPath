import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  test as base,
  type Browser,
  type BrowserContext,
  type Page,
  type Request,
  type TestInfo,
} from '@playwright/test';
import {
  answersSignInChallenge,
  parseSeedCredentials,
  requirementLabels,
  resolvePrincipalCredentials,
  usesSharedSession,
  type AuthCredentials,
  type AuthPrincipal,
} from './auth-principals';
import { createSessionBook, sessionKeyOf } from './session-bookkeeping';
import { dropSessionState, keepSessionState, readSessionCookies, specOf } from './session-state';
import { freshTotp } from './totp';
import { observeSignIn, signInStage, waitForSignInLanding } from './sign-in-readiness';
import { shellReadEvidence } from './shell-read-evidence';
import { listASessionReadPause, THROTTLE_REREADS, throttleWait, type ObservedReadFailure } from './throttle-pacing';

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
  process.env.BP_SEED_CREDENTIALS ||
  resolve(
    dirname(fileURLToPath(import.meta.url)),
    '../../../deploy/selfhost/seed-credentials.local.env'
  );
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
        'never use the platform owner.'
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
  ])
) as Record<AuthPrincipal, { available: boolean; notVerified: string }>;

/**
 * Sign in via the actual login form. Going through the UI ensures every
 * supabase-js side-effect (auth state change listeners, token refresh,
 * onauthchange callbacks) runs in the correct order. Direct localStorage
 * injection would skip that lifecycle and the AuthContext would render
 * with `user=null` even though the storage adapter shows a hydrated key.
 */
export async function submitPasswordSignIn(page: Page, principal: AuthPrincipal, beforeSubmit?: () => void) {
  const pair = credentialsOf(principal);

  await page.goto('/auth', { waitUntil: 'domcontentloaded' });

  const emailInput = page.locator('#email-login, input[name="email"]').first();
  const passwordInput = page.locator('#password, input[type="password"]').first();
  const submitBtn = page.getByRole('button', { name: /^sign in$/i });

  // The first /auth load of a run builds the whole SPA cache; on a loaded host it took longer than 10 s (staging run 4,
  // full-admissions-academics run-105101), so the form gets the same 30 s budget as the other sign-in steps.
  await emailInput.waitFor({ timeout: 30_000 });
  await emailInput.fill(pair.email);
  await passwordInput.fill(pair.password);
  beforeSubmit?.();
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
  if (!totpSecret)
    throw new Error(`${principal} has no enrolled TOTP factor in the local accounts file.`);
  const step = signInMfaStep(page);
  const codeInput = step.getByLabel('6-digit code from your authenticator app');
  const verify = step.getByRole('button', { name: 'Verify code' });
  await codeInput.waitFor({ state: 'visible', timeout: 30_000 });
  const code = await freshTotp(totpSecret);
  // The step can re-render once its challenge resolves and clear an early entry (measured on staging run-041550:
  // empty field, disabled button, fixture timeout). Re-enter the same unspent code until the button accepts it.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await codeInput.fill(code);
    if (await verify.isEnabled({ timeout: 5_000 }).catch(() => false)) break;
  }
  const answered = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/auth/web-session/mfa/challenge'
  );
  await verify.click();
  const response = await answered;
  if (response.status() !== 200)
    throw new Error(
      `Sign-in factor challenge refused for ${principal}; status=${response.status()}.`
    );
  if ((await waitForSignInLanding(page, false)) !== 'landed')
    throw new Error(`Sign-in refused after the factor challenge for ${principal}.`);
  await signedInShell(page).waitFor({ state: 'visible', timeout: 30_000 });
}

/**
 * The landing of a password sign-in. The login POST itself is never throttled (it answered 200 when the session
 * exists), but the status read that follows it can answer 429 on a fast host (INV-SEC-197: a 429 is never a session
 * verdict). When the page has not landed and a read was throttled, the harness waits out the stated Retry-After and
 * reopens /auth ON THE SAME SESSION (it forwards a signed-in session to the role home), up to THROTTLE_REREADS times.
 * It never signs in again to get around a throttle; a sign-in whose session is really gone falls through to the
 * original 'refused' or timeout verdict.
 */
async function landingAfterThrottle(
  page: Page,
  attempts: { beginAttempt: () => void; landingFailure: () => ObservedReadFailure | null }
): Promise<Awaited<ReturnType<typeof waitForSignInLanding>>> {
  let attempt = 0;
  for (;;) {
    let landing: Awaited<ReturnType<typeof waitForSignInLanding>> | 'unsettled' = 'unsettled';
    let failure: unknown = null;
    try {
      landing = await waitForSignInLanding(page);
    } catch (error) {
      failure = error;
    }
    if (landing === 'landed' || landing === 'challenged') return landing;
    // Only the landing read of THIS attempt that is a 429 qualifies; a non-429 or unobserved failure ends recovery.
    const seen = attempts.landingFailure();
    if (seen === null || seen.status !== 429 || attempt >= THROTTLE_REREADS) {
      if (landing === 'unsettled') throw failure;
      return landing;
    }
    const wait = throttleWait(seen.retryAfter, attempt);
    if (!wait.retry) throw new Error(`Sign-in read throttled: ${wait.message}; the session is kept and no further navigation was made.`);
    console.warn(`[sign-in-throttled] reopening /auth after the stated wait; attempt=${attempt + 1}`);
    await page.waitForTimeout(wait.waitMs);
    attempt += 1;
    attempts.beginAttempt();
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
  }
}

export async function loginViaUI(page: Page, principal: AuthPrincipal) {
  const diagnostic = observeSignIn(page, principal);
  try {
    diagnostic.stage('form-loading');
    await submitPasswordSignIn(page, principal, diagnostic.begin);
    diagnostic.stage('password-submitted');
    const landing = await landingAfterThrottle(page, diagnostic);
    diagnostic.stage(landing);
    if (landing === 'refused')
      throw new Error(
        `Sign-in refused for ${principal}; see sanitized sign-in-response diagnostics.`
      );
    if (answersSignInChallenge(landing)) await answerSignInChallenge(page, principal);
    await signedInShell(page).waitFor({ state: 'visible', timeout: 30_000 });
    diagnostic.stage('shell-ready');
  } catch (error) {
    diagnostic.stage(`failed-${await signInStage(page).catch(() => 'page-unavailable')}`);
    throw error;
  } finally {
    await diagnostic.stop();
  }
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
 * One password sign-in per principal per spec file. The backend charges a durable password-login budget
 * (FR-002: 5 per identifier per 900 s, answering a generic 429), and a run would otherwise sign the shared
 * administrator in more often than that. Later journeys restore the session cookie into their own fresh
 * context; the portal re-reads its in-memory CSRF proof from GET /auth/web-session/status on load
 * (lib/web-session/csrf-proof.ts), which restoredSession() triggers the same way a user's own load does by
 * navigating to /auth. The policy (which principals share, and which journeys opt out) lives in
 * auth-principals.ts (usesSharedSession).
 *
 * The reused state is held twice: in this worker's memory (sessionBook, keyed by spec file and principal) and as the principal's Playwright
 * storage state for this spec file under the Playwright output directory (session-state.ts). Playwright replaces
 * the worker after every failed test, so memory alone lost the session at each failure and the next journey signed
 * in again (third staging run: nine full-school-ops-b journeys starved). The new worker of the same file restores
 * the kept state instead. No credential, cookie or state path is ever printed; the output directory is git-ignored
 * and emptied by Playwright at the start of every run. A restored session that the server no longer accepts
 * (revoked, expired) is dropped and falls back to a fresh sign-in. The keep rules are in session-bookkeeping.ts:
 * the newest sign-in replaces the kept session, and a signed-out journey keeps nothing.
 *
 * Every sign-in this fixture performs prints one `[bff-login]` line per BFF login call (principal and spec file
 * only), so a run log counts the sign-ins per role per file.
 */
type SessionCookies = Awaited<ReturnType<BrowserContext['cookies']>>;
type SessionCookie = SessionCookies[number];
/** The kept session per spec file and principal; session-bookkeeping.ts holds the rules (pure, unit-tested). */
const sessionBook = createSessionBook<SessionCookie>();

/**
 * Drops the reused session of `principal`. A journey that ends that principal's sessions on the server (sign-out,
 * factor removal, "sign a person out everywhere") calls this once the end is proven, so the next journey signs in
 * fresh immediately instead of spending a restore attempt on a session the server has already ended.
 */
export function forgetSession(principal: AuthPrincipal): void {
  const info = base.info();
  sessionBook.forgotten(sessionKeyOf(specOf(info), principal));
  dropSessionState(info, principal);
}

function keptCookies(testInfo: TestInfo, principal: AuthPrincipal): SessionCookies | null {
  return (
    sessionBook.kept(sessionKeyOf(specOf(testInfo), principal)) ??
    readSessionCookies(testInfo, principal)
  );
}

/** Outcome of the two-step step a restored session may land on: answered with a code, not shown, or shown and failed. */
type StepUpOutcome = 'answered' | 'not-shown' | 'failed';

async function restoredSession(
  page: Page,
  principal: AuthPrincipal,
  testInfo: TestInfo
): Promise<boolean> {
  const cookies = keptCookies(testInfo, principal);
  if (!cookies) return false;
  await page.context().addCookies(cookies);
  // /auth forwards a signed-in session to the role home (the same landing a fresh sign-in waits for); '/' does not.
  await page.goto('/auth', { waitUntil: 'domcontentloaded' });
  // A restored session can land on the two-step step instead of the role home: the second-factor proof is bound to
  // the BFF session's generation and to 15 minutes after the challenge (mfa-session-proof.helper.ts
  // loadSessionElevation, bff-mfa-custody.helper.ts), and a refresh moves the generation. The journey answers that
  // step with a fresh code on the restored session, which is the product's second factor; it spends no password
  // sign-in, the budgeted FR-002 login this fixture exists to save.
  const stepUp = await answerRestoredStepUp(page, principal);
  console.log(`[restore-step-up] principal=${principal} outcome=${stepUp}`);
  const landing = await signedInAfterRestore(page);
  if (!landing.ok) {
    // Evidence for the run log only: which principal, where the restore landed and the BFF status probe (no cookie).
    console.warn(
      `session restore refused for ${principal}; landed on ${new URL(page.url()).pathname}; probe=${landing.probe}`
    );
    sessionBook.forgotten(sessionKeyOf(specOf(testInfo), principal));
    dropSessionState(testInfo, principal);
    await page.context().clearCookies();
    return false;
  }
  // The restored session is the kept one now; the cookies it ends with replace the stored state at journey end.
  await keepSignedInSession(page, principal, testInfo);
  return true;
}

/**
 * Success is a signed-in shell on a route off /auth. The shell is rendered only once the portal's own BFF status call
 * has answered 200 for the session, so it is the BFF's answer. A principal whose home route is absent from this build
 * (/parent/home, /student/home in a release build, release-profile-routes.ts) lands on the not-found page, which has
 * no shell while signed in; there the status probe answers instead. A 401 with no shell is a refused restore.
 */
async function signedInAfterRestore(page: Page): Promise<{ ok: boolean; probe: string }> {
  if (new URL(page.url()).pathname.startsWith('/auth')) return { ok: false, probe: 'on-auth' };
  const shell = await signedInShell(page)
    .waitFor({ state: 'visible', timeout: 5_000 })
    .then(
      () => true,
      () => false
    );
  if (shell) return { ok: true, probe: 'shell' };
  const status = await page
    .evaluate(
      async () =>
        (await fetch('/api/v1/auth/web-session/status', { credentials: 'same-origin' })).status
    )
    .catch((): 'error' => 'error');
  return { ok: status === 200, probe: String(status) };
}

/** Answers the two-step step of a restored session when the page shows it; reports whether the step was reached. */
async function answerRestoredStepUp(page: Page, principal: AuthPrincipal): Promise<StepUpOutcome> {
  const landing = await waitForSignInLanding(page).catch((): 'none' => 'none');
  if (landing !== 'challenged') return 'not-shown';
  return answerSignInChallenge(page, principal).then(
    (): StepUpOutcome => 'answered',
    (): StepUpOutcome => 'failed'
  );
}

/** Signs in through the form and prints one run-log line per BFF login call the sign-in makes. */
async function countedSignIn(page: Page, principal: AuthPrincipal, testInfo: TestInfo) {
  const spec = specOf(testInfo);
  const onRequest = (request: Request) => {
    if (
      request.method() === 'POST' &&
      new URL(request.url()).pathname.endsWith('/auth/web-session/login')
    ) {
      console.log(`[bff-login] principal=${principal} spec=${spec}`);
    }
  };
  page.on('request', onRequest);
  try {
    await loginViaUI(page, principal);
  } finally {
    page.off('request', onRequest);
  }
}

/** A sign-in or a restore in any context: its session becomes the kept one, replacing the older one. */
async function keepSignedInSession(page: Page, principal: AuthPrincipal, testInfo: TestInfo) {
  const key = sessionKeyOf(specOf(testInfo), principal);
  const cookies = await page
    .context()
    .cookies()
    .catch((): SessionCookies => []);
  sessionBook.replaced(key, cookies);
  await storeKeptState(page, principal, testInfo);
}

/** A journey that reuses the kept session keeps what it ends with; one that signed out keeps nothing. */
async function keepJourneyEnd(
  page: Page,
  principal: AuthPrincipal,
  testInfo: TestInfo,
  reuse: boolean
) {
  const key = sessionKeyOf(specOf(testInfo), principal);
  const cookies = await page
    .context()
    .cookies()
    .catch((): SessionCookies => []);
  sessionBook.journeyEnded(key, cookies, reuse);
  await storeKeptState(page, principal, testInfo);
}

async function storeKeptState(page: Page, principal: AuthPrincipal, testInfo: TestInfo) {
  if (sessionBook.kept(sessionKeyOf(specOf(testInfo), principal))) {
    await keepSessionState(page.context(), testInfo, principal).catch(() => undefined);
  } else {
    dropSessionState(testInfo, principal);
  }
}

async function authenticatedPage(
  page: Page,
  use: (page: Page) => Promise<void>,
  principal: AuthPrincipal,
  options: AuthOptions,
  testInfo: TestInfo
) {
  shellReadEvidence(page); // observe the shell's reads from before the first navigation of the journey
  const pauseMs = listASessionReadPause(process.env);
  if (pauseMs) {
    console.log(`[session-read-pacing] principal=${principal} wait_ms=${pauseMs} route=full-window-before-navigation`);
    await page.waitForTimeout(pauseMs);
  }
  const reuse = usesSharedSession(principal, options.freshSignIn, options.readOnlyJourneys);
  if (!(reuse && (await restoredSession(page, principal, testInfo)))) {
    await countedSignIn(page, principal, testInfo);
    await keepSignedInSession(page, principal, testInfo);
  }
  await use(page);
  // The BFF may rotate the session cookie during a journey (refresh); keep the latest one for the next journey.
  // A journey that signed out clears its cookies and keeps nothing; one that ended the sessions called forgetSession.
  await keepJourneyEnd(page, principal, testInfo, reuse);
}

/**
 * A signed-in fixture has its own budget, separate from the test's. A principal with two-step sign-in waits for an
 * unspent TOTP window (totp.ts, up to one 30 s step) because the provider refuses a replayed code, so serial
 * journeys that sign the same principal in twice inside one window need sign-in time plus that wait.
 */
// Two landing reads (30 s each), an unspent factor window (30 s), the
// challenge round-trip and shell (30 s), plus three throttled-read waits.
const SIGN_IN_FIXTURE_TIMEOUT_MS = 360_000;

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
  options: AuthOptions,
  principal: AuthPrincipal,
  use: (page: Page) => Promise<void>,
  testInfo: TestInfo
): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    await authenticatedPage(await context.newPage(), use, principal, options, testInfo);
  } finally {
    await context.close();
  }
}

/**
 * `freshSignIn` opts one journey (or one describe) out of the shared session: it then signs in for itself. Its sign-in
 * becomes the kept session (the newest replaces the older one, so later journeys never restore a superseded session),
 * and a sign-out ends it. It never ends a session it did not sign in. Journeys whose subject is the sign-in
 * ceremony declare it, e.g. `test.use({ freshSignIn: true })`.
 *
 * `readOnlyJourneys` opts a describe IN for a principal that otherwise always signs in fresh (auth-principals.ts
 * FRESH_SIGN_IN_PRINCIPALS): its journeys only read, never elevate and never end the session, so no elevation can
 * carry from one into the next.
 */
type AuthOptions = { freshSignIn: boolean; readOnlyJourneys: boolean };

export const test = base.extend<AuthFixtures & AuthOptions>({
  freshSignIn: [false, { option: true }],
  readOnlyJourneys: [false, { option: true }],
  authedPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'default', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  adminPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'admin', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  teacherPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'teacher', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  parentPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'parent', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  studentPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'student', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  financePage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'finance', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  financeApproverPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'financeApprover', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  stepupPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'stepup', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  operatorPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'operator', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  guardianPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'guardian', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  payerPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'payer', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  learnerPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'learner', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  seededAdminPage: [
    async ({ page, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      authenticatedPage(page, use, 'seededAdmin', { freshSignIn, readOnlyJourneys }, testInfo),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  adminSeparatePage: [
    async ({ browser, baseURL, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      separateContextPage(
        browser,
        baseURL,
        { freshSignIn, readOnlyJourneys },
        'admin',
        use,
        testInfo
      ),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  relationshipAdminSeparatePage: [
    async ({ browser, baseURL, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      separateContextPage(
        browser,
        baseURL,
        { freshSignIn, readOnlyJourneys },
        'relationshipAdmin',
        use,
        testInfo
      ),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
  gradeApproverPage: [
    async ({ browser, baseURL, freshSignIn, readOnlyJourneys }, use, testInfo) =>
      separateContextPage(
        browser,
        baseURL,
        { freshSignIn, readOnlyJourneys },
        'gradeApprover',
        use,
        testInfo
      ),
    { timeout: SIGN_IN_FIXTURE_TIMEOUT_MS },
  ],
});

export { expect } from '@playwright/test';
