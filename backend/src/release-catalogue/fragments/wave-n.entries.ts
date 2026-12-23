/**
 * Wiring wave n (J165, feature-22 FR-012 publication): the release catalogue
 * entries of this wave's routes. Listing is not enabling.
 *
 * There are none. No row of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv
 * describes publishing a progression policy: the BP-PROGRESSION-* rows describe
 * learner transitions. An entry needs its own row, so each route is listed below
 * as "no row". A route without an entry is UNMAPPED and refused with
 * RELEASE.OPERATION.DISABLED in a release-restricted runtime.
 *
 * Type imports and literal data only, as scripts/check-release-catalogue.mjs
 * requires of catalogue sources.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

export const WAVE_N_RELEASE_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [];

export const WAVE_N_ROUTES_WITHOUT_REGISTER_ROW: readonly string[] = [
  'POST /api/v1/progression/policy-versions',
  'POST /api/v1/progression/policy-versions/:id/approve',
  'GET /api/v1/progression/policy-versions',
  'GET /api/v1/progression/policy-versions/:id',
];
