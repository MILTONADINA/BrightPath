import { createHash } from 'crypto';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { stableStringify } from '../common/release-manifest-validation.helper';

/** DI token: the typed catalogue entries in force for this artifact. */
export const RELEASE_CATALOGUE_ENTRIES_TOKEN = Symbol(
  'RELEASE_CATALOGUE_ENTRIES',
);
/** DI token: content digest of those entries (bound into manifests). */
export const RELEASE_CATALOGUE_DIGEST = Symbol('RELEASE_CATALOGUE_DIGEST');
/** DI token: the artifact members this build contains. */
export const RELEASE_ARTIFACT_MEMBERS = Symbol('RELEASE_ARTIFACT_MEMBERS');

/**
 * Deterministic content digest: entries sorted by (id, binding), keys sorted.
 * A manifest bound to another digest admits nothing in this artifact.
 */
export function catalogueDigest(entries: readonly CatalogueEntry[]): string {
  const sorted = [...entries].sort((a, b) =>
    a.catalogue_operation_id === b.catalogue_operation_id
      ? a.binding < b.binding
        ? -1
        : a.binding > b.binding
          ? 1
          : 0
      : a.catalogue_operation_id < b.catalogue_operation_id
        ? -1
        : 1,
  );
  return `sha256:${createHash('sha256').update(stableStringify(sorted)).digest('hex')}`;
}
