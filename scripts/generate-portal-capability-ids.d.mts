/** FR-009d: the pending admissions. */
export function admissionsFrom(admissionsText: string): {
  pending_admissions: Record<string, { id: string; role: string }>;
  /** FR-009e: the approve duties published for named-approver families. */
  approver_duties: Record<string, string>;
};
/** The closed tenant owner list (feature 41 FR-009d). */
export function ownerOperationIdsFrom(ownerText: string): string[];

/** The generated shared module the portal imports the owner ids from. */
export function ownerModuleFrom(ownerText: string): string;
/** The sorted capability ids the backend source texts declare. */
export function capabilityIdsFrom(catalogueText: string, routesText: string, admissionsText: string, ownerText: string, schoolText: string, approversText: string, relationshipText: string): string[];
/** The closed list of ids a live relationship holds (feature 30 FR-102). */
export function relationshipIdsFrom(relationshipText: string): string[];

/** The holders no role names: school grant holders and school-named approvers. */
export function holderIdsFrom(read: (file: string) => string): Record<'school_grant_holder' | 'school_named_approver' | 'relationship_holder', string[]>;

/** What a non-restricted stack publishes to each role. */
export function stagingIdsFrom(read: (file: string) => string): Record<string, string[]>;

/** What each role of the catalogue holds. */
export function roleIdsFrom(catalogueText: string): Record<string, string[]>;
