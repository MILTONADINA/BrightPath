/**
 * FR-005: BFF-mode `/auth/roles` read for the profile manager.
 *
 * The transitional path pins the roles read to a provider token that provably
 * belongs to `userId`. BFF mode has no provider token: the request is
 * same-origin with the HttpOnly session cookie and no Authorization header.
 * To keep the cross-user cache-poisoning defence, the live web-session
 * principal must match `userId` before the read; otherwise nothing is fetched
 * (and nothing is cached) so the next identity change re-reads.
 */
import { getBffAuthAdapter, type BffAuthAdapter } from "@/lib/bff/web-session/auth-adapter";
import { BFF_SAME_ORIGIN_API_BASE } from "@/lib/bff/bff-transport";

export class BffRolesPrincipalMismatchError extends Error {
  constructor() {
    super("No live web session matching the user; roles not fetched");
    this.name = "BffRolesPrincipalMismatchError";
  }
}

export async function assertBffPrincipalIs(
  userId: string,
  adapter: BffAuthAdapter = getBffAuthAdapter(),
): Promise<void> {
  const principal = await adapter.currentPrincipal();
  if (!principal || principal.userId !== userId) throw new BffRolesPrincipalMismatchError();
}

export async function fetchBffRoles(): Promise<{ data: unknown }> {
  const response = await fetch(`${BFF_SAME_ORIGIN_API_BASE}/auth/roles`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`/auth/roles ${response.status}`);
  const body = (await response.json()) as { data?: { roles: string[] } };
  return { data: body.data ?? body };
}
