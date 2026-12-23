/**
 * The families this screen can name, with the words shown for each. The wire
 * values are feature-30's closed list; another module adds its own here.
 */
export const APPROVER_FAMILIES = [
  { family: 'admissions.evidence_criteria', label: 'Admissions evidence criteria' },
  { family: 'admissions.offer_terms', label: 'Offer terms' },
  { family: 'admissions.expiry', label: 'Offer and waiting-list expiry' },
  { family: 'admissions.capacity', label: 'Programme and period capacity' },
] as const;

export type ApproverFamily = (typeof APPROVER_FAMILIES)[number]['family'];

export function familyLabel(family: string): string {
  return APPROVER_FAMILIES.find((entry) => entry.family === family)?.label ?? family;
}
