/**
 * ADR-007 section 6, T3 (ii)/(iii): "the baseline and every cohort manifest
 * each list all three". A manifest's enabled set names each operation by its
 * execution id (`backend:<binding>`: the build catalogue's id and the
 * execution registry's `executionOperationId`), not by catalogue id.
 *
 * The three execution ids are data of the one measured leaf
 * (`common/release-pre-principal-ids`); admission reads them there, never
 * through the release catalogue entries. `prePrincipalManifestIds` derives the
 * same ids from a catalogue's entries so the census can prove the leaf and the
 * catalogue agree: an id without exactly one entry maps to an id that no
 * manifest can list (fail closed).
 */
import { PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';
import { PRE_PRINCIPAL_CATALOGUE_IDS as PRE_PRINCIPAL_OPERATION_IDS } from '../common/release-pre-principal-ids';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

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
  PRE_PRINCIPAL_EXECUTION_IDS;
