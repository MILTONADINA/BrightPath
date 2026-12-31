import { backendApi } from './backendApi';

interface OfferedProgramme {
  id: string;
  name: string;
  code: string;
  version_no: number | null;
  is_offered: boolean;
}

interface OfferedPage {
  items: OfferedProgramme[];
  next_cursor: string | null;
}

export async function offeredProgrammes(organization_id: string) {
  const choices: OfferedProgramme[] = [];
  let cursor: string | null = null;
  const seen = new Set<string>();
  do {
    const page: { data: OfferedPage } = await backendApi.get<OfferedPage>(
      '/university/programmes', { params: { organization_id, limit: 100, cursor: cursor ?? undefined } }
    );
    choices.push(...page.data.items.filter((item) => item.is_offered && item.version_no != null));
    cursor = page.data.next_cursor;
    if (cursor && seen.has(cursor)) throw new Error('Programme page repeated');
    if (cursor) seen.add(cursor);
  } while (cursor);
  return choices;
}
