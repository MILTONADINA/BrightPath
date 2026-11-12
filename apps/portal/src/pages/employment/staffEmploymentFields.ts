/**
 * Employment status and termination fields are never written from the staff
 * detail page (feature-16 Screen Requirements "Staff detail"): exits,
 * dismissals and restorations go only through their own protected workflows.
 * Any such key is stripped from an update payload before it is sent.
 */
export const PROTECTED_EMPLOYMENT_KEYS = ['employment_status', 'termination_date', 'termination_reason'] as const;

export function withoutProtectedEmploymentFields<T extends object>(input: T): Partial<T> {
  const copy: Record<string, unknown> = { ...input };
  for (const key of PROTECTED_EMPLOYMENT_KEYS) delete copy[key];
  return copy as Partial<T>;
}
