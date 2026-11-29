/**
 * ADR-007 section 6, T3 (ii)/(iii): "the baseline and every cohort manifest
 * each list all three". A manifest's enabled set names each operation by its
 * execution id (`backend:<binding>`: the build catalogue's id and the
 * execution registry's `executionOperationId`), not by catalogue id. These are
 * the execution ids of the catalogue vocabulary's closed `PRE_PRINCIPAL` list
 * (sign-in, refresh, logout), derived from it and never listed a second time.
 * An id without exactly one catalogue entry maps to an id that no manifest can
 * list, so every baseline is then refused (fail closed).
 */
import { PRE_PRINCIPAL_OPERATION_IDS } from '../common/release-operation-authentication-class.helper';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

export function prePrincipalManifestIds(
  entries: readonly CatalogueEntry[],
): readonly string[] {
  return Object.freeze(
    PRE_PRINCIPAL_OPERATION_IDS.map((id) => {
      const rows = entries.filter((e) => e.catalogue_operation_id === id);
      return rows.length === 1
        ? `backend:${rows[0].binding}`
        : `unresolved-pre-principal:${id}`;
    }),
  );
}

export const PRE_PRINCIPAL_MANIFEST_IDS: readonly string[] =
  prePrincipalManifestIds(RELEASE_CATALOGUE_ENTRIES);
