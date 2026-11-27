/**
 * FR-005: BFF-mode `/auth/roles` read for the profile manager.
 *
 * The transitional path pins the roles read to a provider token that provably
 * belongs to `userId`. BFF mode has no provider token: the request is
 * same-origin with the HttpOnly session cookie and no Authorization header.
 * To keep the cross-user cache-poisoning defence, the live web-session
 * principal must match `userId` before the read; otherwise nothing is fetched
 * (and nothing is cached) so the next identity change re-reads.
 *
 * The read itself is the portal's ONE session-scoped roles read
 * (`lib/auth/session-roles`), so holding this helper as well as the profile
 * manager never doubles the `/auth/roles` traffic.
 */
import { readSessionRoles } from "@/lib/auth/session-roles";
import { getBffAuthAdapter, type BffAuthAdapter } from "@/lib/bff/web-session/auth-adapter";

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
  const snapshot = await readSessionRoles();
  return { data: { roles: snapshot.roles, authorityVersion: snapshot.authorityVersion } };
}
