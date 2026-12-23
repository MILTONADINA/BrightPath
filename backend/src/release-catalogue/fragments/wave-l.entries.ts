import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

/** Wave l adds no HTTP route, job or other binding, so there is nothing to
 * list: publication is an internal service with no caller surface yet. The one
 * existing route J083 rides (platform audit logs) is not added here. Listing
 * would not enable anything, and nothing here is admitted.
 */
export const WAVE_L_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [];
