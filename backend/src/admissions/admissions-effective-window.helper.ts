/** Feature 04 FR-025: the window a published policy or capacity version runs in. */
export interface EffectiveWindow {
  effective_from?: Date | null;
  effective_to?: Date | null;
}

/**
 * The version itself while `now` is inside [effective_from, effective_to), and
 * nothing otherwise. A missing start counts as started (versions recorded before
 * publication), a missing end as open. Callers pass the highest version only, so
 * an earlier one never takes its place.
 */
export function inForce<T extends EffectiveWindow>(
  version: T | null,
  now: Date = new Date(),
): T | null {
  if (!version) return null;
  if (version.effective_from && version.effective_from > now) return null;
  if (version.effective_to && version.effective_to <= now) return null;
  return version;
}
