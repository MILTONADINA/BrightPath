/**
 * Institution API — Secondary Prefect Duty body mapper.
 *
 * Extracted from secondary.ts to keep that module under the portal file-size limit.
 * The backend POST /institution/secondary/prefect-duty-roster validates an
 * AssignPrefectDutyDto ({ prefect_id, duty, duty_date, shift?, notes? }) — the portal's
 * PrefectDutyAssignment shape uses duty_type/time_slot, so map onto the DTO here.
 */

import type { PrefectDutyAssignment } from './secondary';

export type PrefectDutyInput = Omit<
  PrefectDutyAssignment,
  'id' | 'tenant_id' | 'created_at' | 'prefect'
>;

export interface AssignPrefectDutyBody {
  prefect_id: string;
  duty: string;
  duty_date: string;
  shift?: string;
  notes?: string;
}

export function mapDutyToDto(input: PrefectDutyInput): AssignPrefectDutyBody {
  return {
    prefect_id: input.prefect_id,
    duty: input.duty_type,
    duty_date: input.duty_date,
    shift: input.time_slot,
    notes: input.notes,
  };
}
