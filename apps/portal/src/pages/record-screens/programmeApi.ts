/** STRUCT-PROG-001..003: academic programme drafts, publication and list. */
import { callOperation, type Choice } from './recordApi';

export interface ProgrammeContent {
  code: string;
  name: string;
  program_type: string;
  duration_years: string;
  total_credits: number;
  description: string | null;
  requirements: string | null;
}
export interface ProgrammeItem extends ProgrammeContent {
  id: string;
  is_offered: boolean | null;
  version_no: number | null;
}
export interface ProgrammeDraftItem extends ProgrammeContent {
  id: string;
  published_version_no: number | null;
  effective_from: string;
  reason: string;
}
export interface ProgrammePage<T> {
  items: T[];
  next_cursor: string | null;
}

/** The school's programmes as choices (first 100). */
export async function programmeChoices(organizationId: string): Promise<Choice[]> {
  const page = await callOperation<ProgrammePage<ProgrammeItem>>('AcademicProgrammeController_list', {
    params: { organization_id: organizationId, limit: 100 },
  });
  return page.items.map((p) => ({ value: p.id, label: `${p.name} · ${p.code}` }));
}
