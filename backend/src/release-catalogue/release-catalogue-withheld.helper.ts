/**
 * CTO ruling 2026-12-18 (INV-AUTHZ-190, ADR-007): the release catalogue is the
 * ONE place that holds an operation back from every release. A `deny_only`
 * entry is withheld: ReleaseOperationGuard refuses its binding in a
 * release-restricted runtime, and profile-manifest admission refuses a
 * manifest that enables it (OPERATION_WITHHELD) through the measured
 * projection release-authority/withheld-operation-ids.projection.ts, which
 * the INV-AUTHZ-190 class test holds equal to this derivation. Pure data over
 * the typed catalogue; no Nest, no I/O.
 */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/** ADR-007 operation ids (`backend:<METHOD> <path>`) of the withheld entries. */
export function withheldOperationIds(
  entries: readonly CatalogueEntry[] = RELEASE_CATALOGUE_ENTRIES,
): ReadonlySet<string> {
  return new Set(
    entries
      .filter((entry) => entry.deny_only === true)
      .map((entry) => `backend:${entry.binding}`),
  );
}
