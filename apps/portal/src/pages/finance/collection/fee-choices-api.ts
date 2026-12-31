/**
 * The one read behind the fee screens (FR-015), admitted by the stored draft
 * or publish grant at the school. No general school, academic or fee list is
 * called, so a grant holder with no role label can fill the screens.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { isUuid } from './collection-ids';
import type { Choice } from './use-fee-choices';

export interface FeeChoiceStructure extends Choice {
  category: string;
  academic_year_id: string;
  grade_level_id: string | null;
  grade_name: string | null;
  is_active: boolean;
}

export interface FeeChoices {
  schools: Array<Choice & { currency: string | null }>;
  academic_years: Choice[];
  terms: Array<Choice & { academic_year_id: string }>;
  grade_levels: Choice[];
  fee_structures: FeeChoiceStructure[];
}

const inFlight = new Map<string, Promise<FeeChoices>>();

/** Lists that ask for the same school and year together share one request. */
export function readFeeChoices(
  session: string,
  school: string,
  year: string,
): Promise<FeeChoices> {
  const key = JSON.stringify([session, school, year]);
  const pending = inFlight.get(key);
  if (pending) return pending;
  const params = new URLSearchParams();
  if (isUuid(school)) params.set('organization_id', school);
  if (isUuid(year)) params.set('academic_year_id', year);
  const query = params.toString();
  const request = backendApi
    .get<FeeChoices>(`/finance/fee-policy-choices${query ? `?${query}` : ''}`)
    .then(({ data }) => data)
    .finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}
