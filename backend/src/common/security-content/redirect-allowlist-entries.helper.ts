import { versionRefusal } from './governed-record.helper';
import {
  isWellFormedAllowlistEntry,
  type RedirectSurface,
} from './redirect-allowlist.helper';

export interface RedirectVersionEntry {
  origin: string;
  path_prefix: string;
}

/**
 * Exact means the stored text is what a URL parser makes of it: scheme, host,
 * port and path, with no pattern, query, fragment or dot segment.
 */
function isExactEntry(
  surface: RedirectSurface,
  { origin, path_prefix }: RedirectVersionEntry,
): boolean {
  if (
    !isWellFormedAllowlistEntry({ surface, origin, pathPrefix: path_prefix })
  ) {
    return false;
  }
  return new URL(`${origin}${path_prefix}`).pathname === path_prefix;
}

/**
 * The stored form of a draft: distinct entries in a stable order, as two
 * index-aligned lists. Any entry that is not exact refuses the whole draft.
 */
export function exactRedirectEntries(
  surface: RedirectSurface,
  entries: readonly RedirectVersionEntry[],
): { origins: string[]; path_prefixes: string[] } {
  const inexact = entries.filter((entry) => !isExactEntry(surface, entry));
  if (inexact.length > 0) {
    throw versionRefusal(
      'INVALID',
      'Every entry must be an exact origin and path',
      { field: 'entries', count: inexact.length },
    );
  }
  const distinct = [
    ...new Map(
      entries.map((entry) => [`${entry.origin} ${entry.path_prefix}`, entry]),
    ),
  ]
    .sort(([left], [right]) => (left < right ? -1 : 1))
    .map(([, entry]) => entry);
  return {
    origins: distinct.map((entry) => entry.origin),
    path_prefixes: distinct.map((entry) => entry.path_prefix),
  };
}
