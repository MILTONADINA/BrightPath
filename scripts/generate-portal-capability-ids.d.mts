/** The closed tenant owner list (feature 41 FR-009b). */
export function ownerOperationIdsFrom(ownerText: string): string[];
/** The generated shared module the portal imports the owner ids from. */
export function ownerModuleFrom(ownerText: string): string;
/** The sorted capability ids the three backend source texts declare. */
export function capabilityIdsFrom(catalogueText: string, routesText: string, ownerText: string): string[];

/** What a non-restricted stack publishes to each role. */
export function stagingIdsFrom(read: (file: string) => string): Record<string, string[]>;

/** What each role of the catalogue holds. */
export function roleIdsFrom(catalogueText: string): Record<string, string[]>;
