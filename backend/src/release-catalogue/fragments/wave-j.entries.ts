import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

/**
 * Wave j release catalogue fragment (feature 04, FR-024).
 *
 * Empty on purpose. The twelve policy set-up routes (FR-026) are listed in
 * release-catalogue.entries.ts; no profile admits them. The publications of evidence
 * criteria, offer terms, expiry and capacity, and the authorship record, are
 * internal providers with no binding to list. Nothing is admitted.
 */
export const WAVE_J_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [];
