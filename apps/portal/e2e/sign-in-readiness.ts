import { expect, type Page, type Response } from '@playwright/test';

export type SignInLanding = 'landed' | 'challenged' | 'refused';

/** Public UI states only: never include form values, response values or browser storage. */
export async function signInStage(page: Page): Promise<string> {
  if (await page.locator('[data-ux-preauth-error]').isVisible()) return 'refused';
  if (await page.getByRole('region', { name: 'Two-step sign-in' }).isVisible()) return 'challenged';
  if (!new URL(page.url()).pathname.startsWith('/auth')) return 'landed';
  return 'waiting-on-auth';
}

/** The portal renders the server's MFA decision; no principal/role allowlist belongs here. */
export async function waitForSignInLanding(
  page: Page,
  allowChallenge = true
): Promise<SignInLanding> {
  let stage = 'waiting-on-auth';
  await expect
    .poll(
      async () => {
        stage = await signInStage(page);
        return !allowChallenge && stage === 'challenged' ? 'waiting-after-challenge' : stage;
      },
      {
        timeout: 30_000,
        message: 'sign-in must land, show the server challenge, or show a public refusal',
      }
    )
    .toMatch(/^(landed|challenged|refused)$/);
  if (stage === 'challenged' || stage === 'refused') return stage;
  return 'landed';
}

function keyNames(body: unknown): string {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'non-object';
  const names = Object.keys(body)
    .filter((key) => /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(key))
    .sort();
  const nested = ['data', 'principal', 'error'].flatMap((key) => {
    const value: unknown = Reflect.get(body, key);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? [`${key}.{${keyNames(value)}}`]
      : [];
  });
  return [...names, ...nested].join(',');
}

/** Observe only auth endpoints. Bodies are reduced to status + key NAMES before logging. */
export function observeSignIn(
  page: Page,
  principal: string
): {
  stage: (name: string) => void;
  stop: () => Promise<void>;
  /** 429 answers seen on the observed reads so far, and the last Retry-After header value (seconds), if any. */
  throttle: () => { count: number; retryAfter: string | null };
} {
  const pending = new Set<Promise<void>>();
  const throttled = { count: 0, retryAfter: null as string | null };
  const stage = (name: string) => console.warn(`[sign-in] principal=${principal} stage=${name}`);
  const onResponse = (response: Response) => {
    const path = new URL(response.url()).pathname;
    if (
      !/^\/api\/v1\/auth\/(web-session\/(login|status|mfa\/factors|mfa\/challenge)|roles)$/.test(
        path
      )
    )
      return;
    if (response.status() === 429) {
      throttled.count += 1;
      throttled.retryAfter = response.headers()['retry-after'] ?? null;
    }
    const task = response
      .json()
      .catch((): null => null)
      .then((body: unknown) => {
        console.warn(
          `[sign-in-response] principal=${principal} endpoint=${path} status=${response.status()} keys=${keyNames(body)}`
        );
      });
    pending.add(task);
    void task.finally(() => pending.delete(task));
  };
  page.on('response', onResponse);
  return {
    stage,
    throttle: () => ({ ...throttled }),
    stop: async () => {
      page.off('response', onResponse);
      await Promise.all(pending);
    },
  };
}
