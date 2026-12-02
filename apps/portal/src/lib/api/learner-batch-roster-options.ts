/**
 * Feature 96 — roster choices for the learner batch screen (INV-AUTHZ-046).
 *
 * Split from learner-batches.ts (portal file limit); that module re-exports
 * everything here, so callers keep importing from '@/lib/api/learner-batches'.
 */
import { backendApi } from './backendApi';

const BASE = '/enrollments/batches';

export interface RosterOptions {
  academic_years: {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
  }[];
  class_sections: {
    id: string;
    name: string;
    grade_level_id: string | null;
    academic_year_id: string | null;
    capacity: number | null;
  }[];
  academic_years_truncated: boolean;
  class_sections_truncated: boolean;
}

/** Pages of sections followed before the page reports that choices were cut short (20 x 100). */
const ROSTER_SECTION_PAGE_LIMIT = 20;

type RosterOptionsPage = Omit<RosterOptions, 'class_sections_truncated'> & {
  class_sections_next_cursor: string | null;
};

/** Grant-scoped choices for the resolved school (INV-AUTHZ-046); a section list cut at the page limit is reported. */
export async function fetchRosterOptions(
  organizationId: string,
  academicYearId?: string
): Promise<RosterOptions> {
  const base = {
    organization_id: organizationId,
    ...(academicYearId ? { academic_year_id: academicYearId } : {}),
  };
  let page = (await backendApi.get<RosterOptionsPage>(`${BASE}/options`, { params: base })).data;
  const first = page;
  const sections = [...page.class_sections];
  for (
    let pages = 1;
    page.class_sections_next_cursor && pages < ROSTER_SECTION_PAGE_LIMIT;
    pages += 1
  ) {
    const params = { ...base, sections_after: page.class_sections_next_cursor };
    page = (await backendApi.get<RosterOptionsPage>(`${BASE}/options`, { params })).data;
    sections.push(...page.class_sections);
  }
  return {
    academic_years: first.academic_years,
    academic_years_truncated: first.academic_years_truncated,
    class_sections: sections,
    class_sections_truncated: page.class_sections_next_cursor !== null,
  };
}
