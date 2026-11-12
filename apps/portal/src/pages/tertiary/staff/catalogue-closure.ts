/**
 * Advisory closure diff for a catalogue manifest (FR-021). Mirrors the
 * client-checkable parts of the server closure validation: duplicates,
 * unreviewed items and dependencies missing from the manifest. Wrong leaf,
 * unknown drafts, publisher authority and concurrent supersession are only
 * known to the server, which refuses the whole manifest atomically.
 */
import type { CatalogueManifestItem } from '@/lib/api/tertiary-staff';

export const MANIFEST_MAX_ITEMS = 100;
export const DEPENDS_ON_MAX = 50;

export interface ClosureDiff {
  publishable: CatalogueManifestItem[];
  duplicates: string[];
  unreviewed: string[];
  missingDependencies: Array<{ item: string; missing: string[] }>;
  selfDependencies: string[];
  tooMany: boolean;
  empty: boolean;
  closed: boolean;
}

export const itemLabel = (item: Pick<CatalogueManifestItem, 'kind' | 'id'>) => `${item.kind}:${item.id}`;

export function closureDiff(items: CatalogueManifestItem[]): ClosureDiff {
  const keys = new Set(items.map((i) => i.id));
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const item of items) {
    const label = itemLabel(item);
    if (seen.has(label)) duplicates.push(label);
    seen.add(label);
  }
  const unreviewed = items.filter((i) => !i.reviewed).map(itemLabel);
  const missingDependencies = items
    .map((i) => ({ item: itemLabel(i), missing: i.depends_on.filter((d) => !keys.has(d)) }))
    .filter((m) => m.missing.length > 0);
  const selfDependencies = items.filter((i) => i.depends_on.includes(i.id)).map(itemLabel);
  const tooMany = items.length > MANIFEST_MAX_ITEMS || items.some((i) => i.depends_on.length > DEPENDS_ON_MAX);
  const empty = items.length === 0;
  const closed =
    !empty &&
    !tooMany &&
    duplicates.length === 0 &&
    unreviewed.length === 0 &&
    missingDependencies.length === 0 &&
    selfDependencies.length === 0;
  return {
    publishable: items.filter((i) => i.reviewed),
    duplicates,
    unreviewed,
    missingDependencies,
    selfDependencies,
    tooMany,
    empty,
    closed,
  };
}
