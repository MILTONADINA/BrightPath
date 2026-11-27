const DISABLED_PROFILE_STATUSES = new Set([
  "suspended",
  "archived",
  "disabled",
]);

/** Mirrors the canonical Nest Supabase strategy without rejecting unknown states. */
export function isDisabledProfileStatus(status: unknown): boolean {
  return typeof status === "string" &&
    DISABLED_PROFILE_STATUSES.has(status.trim().toLowerCase());
}
