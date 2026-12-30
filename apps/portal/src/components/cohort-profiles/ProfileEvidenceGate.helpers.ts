/** Profile line shown above an evidence list. */
export function profileLine(
  profile: { profile_key: string; version: number } | null,
): string {
  return profile
    ? `Release profile ${profile.profile_key}, version ${profile.version}.`
    : "No active signed release profile: every item is not yet available.";
}
