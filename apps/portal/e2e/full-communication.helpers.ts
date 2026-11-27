import { expect, type Page } from '@playwright/test';
import { declareListAJourney, listAFixture } from './list-a-gate';
import type { AuthPrincipal } from './auth-principals';

/**
 * Helpers for e2e/full-communication.spec.ts (P7 #48, features/feature-09 and feature-15 US-15.5).
 *
 * Seeded values of this file are NON-SECRET ids read from the process environment or the seeded fixtures file; a missing one leaves the journey undeclared and reported NOT VERIFIED.
 */
export function commFixture(key: 'E2E_COMM_MESSAGE_ID'): string {
  return listAFixture(key);
}

/** Declares a journey only when list A's opt-in, loopback host, principals and the named values are all present. */
export function declareCommunicationJourney(
  title: string,
  principals: readonly AuthPrincipal[],
  seeded: Record<string, string | undefined>,
  declare: () => void,
): void {
  declareListAJourney(`communication: ${title}`, principals, seeded, declare);
}

/** One same-origin BFF read from the page's own session cookie; no credential is read or stored. */
export async function bffGet(page: Page, path: string): Promise<{ status: number; json: unknown }> {
  return page.evaluate(async (url) => {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
    let json: unknown = null;
    try {
      json = JSON.parse(await response.text());
    } catch {
      json = null;
    }
    return { status: response.status, json };
  }, `/api/v1${path}`);
}

/** The rows of a paged BFF body, however many times the backend enveloped it. */
export function rowsOf(json: unknown): Array<Record<string, unknown>> {
  let node: unknown = json;
  for (let depth = 0; depth < 3; depth += 1) {
    if (Array.isArray(node)) return node.filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null);
    if (typeof node !== 'object' || node === null) return [];
    node = (node as { data?: unknown }).data;
  }
  return [];
}

/** `YYYY-MM-DDTHH:mm` in the local zone, the value a datetime-local input takes. */
export function localInput(at: Date): string {
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/**
 * A MUI required field's accessible name carries the required marker ("Announcement *"), so an exact label match
 * never finds it. This matches the name with or without that marker, and nothing longer ("Announcement ID").
 */
export function fieldName(label: string): RegExp {
  return new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s*\\*)?$`);
}

/**
 * The portal turned `route` away for this principal: the role-label route guard (RBACRoute) either moved the page off
 * `route` or rendered its Access Denied screen, or the page itself rendered the communication denied state
 * (SafetyStates DeniedState). Waits for that answer, so the absence checks after it are never made mid-load.
 */
export async function expectTurnedAway(page: Page, route: string): Promise<void> {
  const deniedHeading = page.getByRole('heading', { name: /access denied/i });
  const deniedState = page.getByRole('alert').filter({ hasText: /You (do not have access to this area|are not a named emergency authority)/ });
  await expect
    .poll(
      async () =>
        new URL(page.url()).pathname !== route || (await deniedHeading.count()) > 0 || (await deniedState.count()) > 0,
      { message: `Expected ${route} to be refused (moved away, Access Denied, or the denied state).`, timeout: 15_000 },
    )
    .toBe(true);
}
