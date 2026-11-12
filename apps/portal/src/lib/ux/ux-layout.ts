/**
 * Feature 40 FR-017 / FR-015: approved layout widths, text scales, list
 * bounds and the PWA journey subset for FIRST_SCHOOL_PORTAL_V1 (pure).
 */

/** Phone, tablet and portal widths named by the spec (CSS px). */
export const UX_APPROVED_WIDTHS = [360, 768, 1280] as const;
/** 100 percent and 200 percent text scale. */
export const UX_TEXT_SCALES = [1, 2] as const;
/** Lists are bounded at 100 rows per page (NFR Scale). */
export const UX_MAX_LIST_ROWS = 100;

/**
 * The PWA exposes no journey subset in the first profile (O-27-2: no caching
 * or intercepting service worker; PWA subset not claimed).
 */
export const UX_PWA_JOURNEY_SUBSET_FIRST_PROFILE: readonly string[] = Object.freeze([]);

/** Manifest members that would expose a journey entry point outside the portal. */
export const UX_PWA_JOURNEY_MANIFEST_MEMBERS = ['shortcuts', 'share_target', 'protocol_handlers', 'file_handlers'] as const;

/** Names returned by the manifest members above (empty when compliant). */
export function manifestJourneyEntryPoints(manifest: Record<string, unknown>): string[] {
  return UX_PWA_JOURNEY_MANIFEST_MEMBERS.filter((m) => {
    const v = manifest[m];
    if (v === undefined || v === null) return false;
    return Array.isArray(v) ? v.length > 0 : true;
  });
}

/** Names above this length are truncated in lists (Edge Cases: over 100 characters). */
export const UX_LIST_NAME_VISIBLE_CHARS = 100;

/**
 * A visible label for a list cell plus the full accessible name. The full
 * name always stays in the accessibility tree; the visible part is cut on a
 * code-point boundary so scripts with astral characters are not split.
 */
export function listName(full: string, max = UX_LIST_NAME_VISIBLE_CHARS): { visible: string; accessible: string; truncated: boolean } {
  const chars = Array.from(full);
  if (chars.length <= max) return { visible: full, accessible: full, truncated: false };
  return { visible: `${chars.slice(0, max - 1).join('')}…`, accessible: full, truncated: true };
}
