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

export interface FeeChoiceItem extends Choice {
  category: string;
  academic_year_id: string;
  grade_level_id: string;
  grade_name: string | null;
}

export interface FeeChoices {
  schools: Array<Choice & { currency: string | null }>;
  academic_years: Choice[];
  terms: Array<Choice & { academic_year_id: string }>;
  grade_levels: Choice[];
  fee_structures: FeeChoiceStructure[];
  fee_items: FeeChoiceItem[];
}

type ChoicePage = Omit<FeeChoices, 'fee_items'> & {
  fee_items?: FeeChoiceItem[];
  has_more?: boolean;
  next_cursor?: string | null;
};

/** A school with more pages than this is a fault, not a list to cut. */
const MAX_PAGES = 100;

/** FR-019.c: every page of every list, so no fee is out of reach. */
async function readAllPages(params: URLSearchParams): Promise<FeeChoices> {
  const all: FeeChoices = {
    schools: [], academic_years: [], terms: [], grade_levels: [], fee_structures: [], fee_items: [],
  };
  for (let page = 1; page <= MAX_PAGES; page++) {
    const query = params.toString();
    const { data } = await backendApi.get<ChoicePage>(
      `/finance/fee-policy-choices${query ? `?${query}` : ''}`,
    );
    all.schools.push(...data.schools);
    all.academic_years.push(...data.academic_years);
    all.terms.push(...data.terms);
    all.grade_levels.push(...data.grade_levels);
    all.fee_structures.push(...data.fee_structures);
    all.fee_items.push(...(data.fee_items ?? []));
    if (!data.has_more || !data.next_cursor) return all;
    params.set('cursor', data.next_cursor);
  }
  throw new Error('Too many fee choices to read');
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
  const request = readAllPages(params).finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}
