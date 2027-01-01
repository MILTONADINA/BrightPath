/**
 * b0101 (INV-AUTHZ-614): the pick lists of the fee-drafting forms, one narrow
 * read each under the stored fee-drafting grant of the named school. Id and
 * name only, 100 a page. Online-only, like every collection read.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionRead } from './collection-online-only';

export type FeeChoiceList =
  | 'schools'
  | 'academic-years'
  | 'terms'
  | 'grade-levels'
  | 'fee-structures';

export interface FeeChoiceScope {
  organization_id?: string;
  academic_year_id?: string;
}

export interface FeeChoicePage {
  data: { id: string; name: string }[];
  next_cursor: string | null;
}

export async function listFeeChoices(
  list: FeeChoiceList,
  scope: FeeChoiceScope,
  cursor: string | null,
): Promise<FeeChoicePage> {
  const params = { ...scope, limit: 100, ...(cursor ? { cursor } : {}) };
  const { data } = await collectionRead(() =>
    backendApi.get<FeeChoicePage>(`/finance/fee-choices/${list}`, { params }),
  );
  return data;
}
