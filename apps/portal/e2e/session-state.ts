import { chmodSync, existsSync, mkdirSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserContext, TestInfo } from '@playwright/test';
import type { AuthPrincipal } from './auth-principals';

/**
 * Where one principal's Playwright storage state lives for one spec file.
 *
 * Why a file and not only worker memory: Playwright throws a worker away after a failed test and starts a new one
 * for the rest of the file, so a session held in module memory died with every failure and the next journey signed
 * the principal in again. On the third staging run (docs/evidence/staging-journeys-20261127-run3.md) that spent the
 * seeded administrator's whole budget (5 sign-ins per identifier per 900 s, FR-002) inside full-school-ops-b and
 * starved nine journeys that were never evaluated.
 *
 * The file sits under the project's Playwright output directory (`--output`, default test-results/, git-ignored),
 * which Playwright empties at the start of every run, so a state lives for one run of one spec file. The directory
 * is keyed by the spec file (titlePath[0]: helpers such as full-school-ops-b-conduct.ts declare their journeys from
 * the spec, so testInfo.file would split one file's state), and the file by the principal: no state is shared
 * between principals, and a principal is one account in one tenant. The file holds the HttpOnly web-session
 * cookie, so it is written mode 600 and its path and contents are never printed.
 */
export function sessionStatePath(testInfo: TestInfo, principal: AuthPrincipal): string {
  const spec = (testInfo.titlePath[0] || 'unknown-spec').replace(/[^A-Za-z0-9._-]/g, '_');
  return join(testInfo.project.outputDir, '.auth', spec, `${principal}.json`);
}

/** The spec file a journey belongs to, for the run-log sign-in count (a file name, never a credential). */
export function specOf(testInfo: TestInfo): string {
  return testInfo.titlePath[0] || 'unknown-spec';
}

type StoredState = Awaited<ReturnType<BrowserContext['storageState']>>;

/** The stored cookies of `principal` for this spec file, or null when no state was kept (or it is unreadable). */
export function readSessionCookies(testInfo: TestInfo, principal: AuthPrincipal): StoredState['cookies'] | null {
  const path = sessionStatePath(testInfo, principal);
  if (!existsSync(path)) return null;
  try {
    const state = JSON.parse(readFileSync(path, 'utf8')) as Partial<StoredState>;
    return Array.isArray(state.cookies) && state.cookies.length > 0 ? state.cookies : null;
  } catch {
    return null;
  }
}

/** Keeps the context's storage state (cookie jar and origins) for the later journeys of this spec file. */
export async function keepSessionState(
  context: BrowserContext,
  testInfo: TestInfo,
  principal: AuthPrincipal,
): Promise<void> {
  const path = sessionStatePath(testInfo, principal);
  mkdirSync(join(path, '..'), { recursive: true, mode: 0o700 });
  await context.storageState({ path });
  chmodSync(path, 0o600);
}

/** Drops the kept state, so the next journey of this spec file signs `principal` in afresh. */
export function dropSessionState(testInfo: TestInfo, principal: AuthPrincipal): void {
  const path = sessionStatePath(testInfo, principal);
  if (existsSync(path)) unlinkSync(path);
}
