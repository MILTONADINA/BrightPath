import type { QueryClient } from "@tanstack/react-query";

export const FINANCE_AUTHORITY_CHANGED_EVENT =
  "brightpath:finance-authority-changed";

/**
 * Role-row and organization scope are server-only. Query roots are currently
 * decentralized and some authority-sensitive records use generic names such
 * as `households`, `message-templates`, and `students`. Therefore a root-name
 * allowlist cannot prove complete eviction. An authority transition is rare;
 * remove every derived server snapshot and mutation result so no cache entry
 * survives under the previous role-row, organization, impersonation, tenant,
 * or family scope. AuthProvider also remounts its content to reset mounted
 * observers, whose last result otherwise survives cache removal.
 */
export function clearFinanceAuthorityQueries(queryClient: QueryClient): void {
  queryClient.clear();
}

/** Notify the mounted AuthProvider after impersonation storage changes. */
export function notifyFinanceAuthorityChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(FINANCE_AUTHORITY_CHANGED_EVENT));
  }
}
