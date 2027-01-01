/** The record a staff choice holds, in the shape the employment tabs open. */
import type { HrEmploymentChoice } from '@/lib/api/hr-employment-choices';

export function recordOf(choice: HrEmploymentChoice | undefined) {
  const e = choice?.employment;
  if (!e) return null;
  return {
    id: e.id,
    version: {
      id: `${e.id}:${e.current_version}`,
      version: e.current_version,
      effective_from: e.effective_from,
      effective_to: e.effective_to,
      reason: null,
    },
    exit: e.exit ? { ...e.exit, employment_id: e.id } : null,
  };
}
