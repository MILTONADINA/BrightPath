import { test, type APIResponse } from '@playwright/test';

/**
 * Shared handling for "the API was not reachable" in the security and
 * tenant-isolation suites.
 *
 * Every one of those tests used to do:
 *
 *   const response = await req.get(...).catch(() => null);
 *   if (!response) { test.skip(true, 'API not reachable — skipping'); return; }
 *
 * The CI e2e job starts only the Vite dev server (playwright.config webServer);
 * it never starts the NestJS backend and never sets API_URL, so
 * http://localhost:3000 is closed and EVERY auth-bypass, IDOR and
 * tenant-isolation assertion took the skip branch. The job then reported green
 * having verified nothing about the controls it is named after — the most
 * dangerous shape of green there is, because the suite's existence is what
 * makes people believe those controls are tested.
 *
 * Two behaviours, chosen explicitly rather than by accident:
 *
 *  - `E2E_REQUIRE_API=true` (what CI should set once a backend is available):
 *    an unreachable API is a FAILURE. The suite cannot silently degrade to
 *    asserting nothing.
 *  - Otherwise (a developer running the UI suite with no backend): skip, but
 *    with a message that says coverage is ABSENT rather than the reassuring
 *    "skipping", and annotate the result so it is visible in the report.
 *
 * Returns true when the caller should proceed.
 */
export const API_REQUIRED = process.env.E2E_REQUIRE_API === 'true';

export function requireApi(
  response: APIResponse | null | undefined,
  what: string,
): response is APIResponse {
  if (response) return true;

  const message =
    `NOT VERIFIED: ${what} — the API was unreachable, so this security ` +
    `assertion did not run. Set E2E_REQUIRE_API=true to make this a failure.`;

  if (API_REQUIRED) {
    throw new Error(
      `${what}: API unreachable and E2E_REQUIRE_API=true — refusing to report ` +
        `success for a security check that did not execute.`,
    );
  }
  test.info().annotations.push({ type: 'not-verified', description: message });
  test.skip(true, message);
  return false;
}
