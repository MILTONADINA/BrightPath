import { expect, type Page } from '@playwright/test';

/**
 * Browser-side helpers of list-a-recovery-acceptance.spec.ts: the ADR-005 BFF
 * cookie contract and a plain sign-in for an account the journey itself created
 * (it is in no accounts file, so auth.fixture's submitPasswordSignIn, which
 * reads a named principal, cannot be used).
 */
export const SESSION_COOKIE = '__Host-bp_session';

/** A request to the identity provider or Supabase: the portal must never make one (ADR-005, INV-SEC). */
export function isProviderUrl(url: string): boolean {
  return url.includes('/auth/v1/') || /supabase\.co\//.test(url);
}

/** Records every provider call the page makes; the journeys assert the list is empty. */
export function watchProviderCalls(page: Page): string[] {
  const calls: string[] = [];
  page.on('request', (request) => {
    if (isProviderUrl(request.url())) calls.push(request.url());
  });
  return calls;
}

/**
 * The BFF session contract: an opaque, HttpOnly, Secure `__Host-` cookie and no
 * provider token or credential readable by page script. `secrets` are values the
 * journey typed (passwords); only a boolean is ever reported, never the value.
 */
export async function expectBffSessionContract(page: Page, secrets: readonly string[]): Promise<void> {
  const cookies = await page.context().cookies();
  const session = cookies.find((cookie) => cookie.name === SESSION_COOKIE);
  expect(session, 'the opaque __Host- session cookie must be set').toBeDefined();
  expect(session?.httpOnly, 'the session cookie must be HttpOnly').toBe(true);
  expect(session?.secure, 'the session cookie must be Secure').toBe(true);
  expect(session?.path, 'the session cookie path must be /').toBe('/');

  const readable = await page.evaluate(
    () => JSON.stringify({ cookie: document.cookie, local: { ...localStorage }, session: { ...sessionStorage } }),
  );
  expect(readable.includes(SESSION_COOKIE), 'script must not see the session cookie').toBe(false);
  expect(/access_token|refresh_token|sb-[a-z0-9-]*auth-token/i.test(readable), 'no provider token in browser storage').toBe(false);
  for (const secret of secrets) {
    expect(readable.includes(secret), 'a typed credential must not be kept in browser storage').toBe(false);
  }
}

/** The portal's own sign-in form for an arbitrary account; resolves once the form is submitted. */
export async function submitSignInForm(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/auth', { waitUntil: 'domcontentloaded' });
  const emailInput = page.locator('#email-login, input[name="email"]').first();
  await emailInput.waitFor({ timeout: 10_000 });
  await emailInput.fill(email);
  await page.locator('#password, input[type="password"]').first().fill(password);
  await page.getByRole('button', { name: /^sign in$/i }).click();
}

/**
 * What the live cookie session reads from GET /auth/roles, through a genuine same-origin browser request: `roles` are
 * the legacy user_roles labels; `grantSchools` are the leaf schools of the principal's CURRENT school role grants
 * (ADR-006, backend current-user-authority.helper.ts). An accepted invitation shows only in `grantSchools`: feature 21
 * FR-019 makes its outcome one scoped grant, never a role label.
 */
export async function readSessionRoles(
  page: Page,
): Promise<{ status: number; roles: string[]; grantSchools: string[]; code: string | null }> {
  return page.evaluate(async () => {
    const response = await fetch('/api/v1/auth/roles', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    const body: unknown = await response.json().catch(() => null);
    const root = (body ?? {}) as {
      data?: { roles?: unknown; grant_schools?: unknown; code?: unknown };
      error?: { code?: unknown };
      code?: unknown;
    };
    const strings = (value: unknown): string[] =>
      Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
    const code = [root.error?.code, root.code, root.data?.code].find((c): c is string => typeof c === 'string');
    return { status: response.status, roles: strings(root.data?.roles), grantSchools: strings(root.data?.grant_schools), code: code ?? null };
  });
}
