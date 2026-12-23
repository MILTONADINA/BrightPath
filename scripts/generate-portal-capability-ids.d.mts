/** The closed tenant owner list (feature 41 FR-009b). */
export function ownerOperationIdsFrom(ownerText: string): string[];
/** The generated shared module the portal imports the owner ids from. */
export function ownerModuleFrom(ownerText: string): string;
/** The sorted capability ids the three backend source texts declare. */
export function capabilityIdsFrom(catalogueText: string, routesText: string, ownerText: string): string[];
