/**
 * Provisional field checklist: the case elements this system holds. The spec
 * names no closed field list (open question).
 */
export const DISCLOSURE_FIELDS = [
  { code: 'case_status', label: 'Case status' },
  { code: 'support_plan_goals', label: 'Support plan goals' },
  { code: 'safety_actions', label: 'Safety actions taken' },
] as const;

export function disclosureReady(input: {
  reason: string;
  recipient: string;
  basis: string;
  fields: string[];
}): boolean {
  return Boolean(input.reason.trim() && input.recipient.trim() && input.basis && input.fields.length > 0);
}
