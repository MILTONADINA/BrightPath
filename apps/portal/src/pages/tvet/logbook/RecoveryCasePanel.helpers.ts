import type { PlacementCaseCatalogueEntry, PlacementCaseRoute } from './logbook-wire-types';

export function routesFor(
  catalogue: PlacementCaseCatalogueEntry[] | undefined,
  kind: string,
): PlacementCaseRoute[] {
  // Deny by default: a kind missing from the catalogue offers no route.
  return catalogue?.find((c) => c.kind === kind)?.recoveryRoutes ?? [];
}
