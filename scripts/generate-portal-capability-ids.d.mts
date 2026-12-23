/** FR-009d and FR-009e: the pending admissions and the approve duties published. */
export function admissionsFrom(admissionsText: string): {
  pending_admissions: Record<string, { id: string; role: string }>;
  approver_duties: Record<string, string>;
};
/** The sorted capability ids the backend source texts declare. */
export function capabilityIdsFrom(catalogueText: string, routesText: string, admissionsText: string): string[];
