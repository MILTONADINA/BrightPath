/** Categories a protected complaint may be filed under (feature-16 FR-003). */
export const EMPLOYMENT_COMPLAINT_CATEGORIES = [
  'workplace_grievance',
  'conduct_concern',
] as const;
export type EmploymentComplaintCategory =
  (typeof EMPLOYMENT_COMPLAINT_CATEGORIES)[number];

/**
 * The permitted minimum an ordinary supervisor sees (FR-003, US-16.1). Category,
 * allegation reference and complainant identity are withheld from this view.
 */
export function supervisorMinimumView(row: {
  id: string;
  received_on: Date;
  status: string;
}) {
  return {
    id: row.id,
    received_on: row.received_on.toISOString().slice(0, 10),
    status: row.status,
  };
}
