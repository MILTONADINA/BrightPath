/** Lists the feature 88 staff screens pick from; the server decides who reads them. */
import { backendApi } from './backendApi';

export interface StaffChoice {
  id: string;
  label: string;
  version?: number;
  kind?: 'course' | 'programme';
  depends_on?: string[];
  drafted_by_you?: boolean;
  catalogue_version?: number;
}
export type StaffChoiceList = 'drafts' | 'catalogue-items' | 'offerings';

interface StaffChoicePage {
  data: StaffChoice[];
  next_cursor: string | null;
}

/** Every page of one list; a repeated cursor fails instead of looping. */
export async function fetchStaffChoices(
  list: StaffChoiceList,
  params: Record<string, string>,
): Promise<StaffChoice[]> {
  const choices: StaffChoice[] = [];
  const seen = new Set<string>();
  let cursor: string | null = null;
  do {
    const page: { data: StaffChoicePage } = await backendApi.get<StaffChoicePage>(`/tertiary/staff-choices/${list}`, {
      params: { ...params, limit: 100, ...(cursor ? { cursor } : {}) },
    });
    choices.push(...page.data.data);
    cursor = page.data.next_cursor;
    if (cursor && seen.has(cursor)) throw new Error('Choice page repeated');
    if (cursor) seen.add(cursor);
  } while (cursor);
  return choices;
}
