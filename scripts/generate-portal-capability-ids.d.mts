/** The sorted capability ids the two backend source texts declare. */
export function capabilityIdsFrom(catalogueText: string, routesText: string): string[];

/** What a non-restricted stack publishes to each role. */
export function stagingIdsFrom(read: (file: string) => string): Record<string, string[]>;

/** What each role of the catalogue holds. */
export function roleIdsFrom(catalogueText: string): Record<string, string[]>;
