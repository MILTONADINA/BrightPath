/** FR-009e: the approve duties published for named-approver families. */
export function admissionsFrom(admissionsText: string): { approver_duties: Record<string, string> };
/** The sorted capability ids the backend source texts declare. */
export function capabilityIdsFrom(catalogueText: string, routesText: string, admissionsText: string): string[];

/** What a non-restricted stack publishes to each role. */
export function stagingIdsFrom(read: (file: string) => string): Record<string, string[]>;

/** What each role of the catalogue holds. */
export function roleIdsFrom(catalogueText: string): Record<string, string[]>;
