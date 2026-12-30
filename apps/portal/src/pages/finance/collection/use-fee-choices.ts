import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { authorizedSchoolsOf } from '@/lib/auth/current-school';
import { fetchAcademicListPages, fetchAcademicYearRows } from '@/lib/api/academic-list-pages';
import { backendApi } from '@/lib/api/backend-api-client';
import { isUuid } from './collection-ids';
import { collectionRead } from './collection-online-only';

export type Choice = { id: string; name: string };
type Grade = Choice & { organization_id: string | null; is_active: boolean };
type Term = Choice & { academic_year_id: string; source_calendar_organization_id?: string | null };

export function useFeeSession() {
  const { profile, grantSchools, isLoading } = useAuth();
  const schools = authorizedSchoolsOf(profile, grantSchools ?? []);
  return {
    key: isLoading ? '' : JSON.stringify([profile?.tenant_id, profile?.id, schools]),
    schools,
    single: schools.length === 1 ? schools[0] : '',
  };
}

export type FeeList = {
  status: 'waiting' | 'loading' | 'failed' | 'ready';
  rows: Choice[];
  retry: () => void;
};

/** A changed session or parent choice invalidates the previous answer even before effects run. */
export function useFeeList<T extends Choice>(
  session: string,
  parameter: string | null,
  load: (parameter: string) => Promise<T[]>,
) {
  const [attempt, retry] = useState(0);
  const key = JSON.stringify([session, parameter, attempt]);
  const [answer, setAnswer] = useState<{ key: string; rows: T[] | null }>();
  useEffect(() => {
    if (!session || parameter === null) return;
    let active = true;
    void collectionRead(() => load(parameter)).then((rows) => {
      if (rows.some((row) => !isUuid(row.id) || !row.name.trim())) throw new Error('Invalid choice');
      if (active) setAnswer({ key, rows });
    }).catch(() => {
      if (active) setAnswer({ key, rows: null });
    });
    return () => { active = false; };
  }, [key, load, parameter, session]);
  const rows = answer?.key === key ? answer.rows : undefined;
  const status: FeeList['status'] = parameter === null ? 'waiting'
    : rows === undefined ? 'loading' : rows === null ? 'failed' : 'ready';
  return { status, rows: rows ?? [], retry: () => retry((n) => n + 1) };
}

async function loadSchools(ids: string) {
  if (!ids) return [];
  return Promise.all(ids.split(',').map(async (id) => {
    if (!isUuid(id)) throw new Error('Invalid school');
    const { data } = await backendApi.get<Choice>(`/organization/schools/${id}/basic`);
    if (data.id !== id) throw new Error('School mismatch');
    return { id, name: data.name };
  }));
}

const loadYears = () => fetchAcademicYearRows<Choice>();
const loadGrades = () => fetchAcademicListPages<Grade>('/academic/grade-levels');
const loadTerms = (year: string) => fetchAcademicListPages<Term>('/academic/terms', {
  academic_year_id: year,
});

export const listed = (list: FeeList, id: string) =>
  list.status === 'ready' && list.rows.some((row) => row.id === id);

export function useFeeChoices(
  session: ReturnType<typeof useFeeSession>,
  school: string,
  year: string,
  needGrades: boolean,
  needTerms: boolean,
) {
  const schools = useFeeList(session.key, session.schools.join(','), loadSchools);
  const years = useFeeList(session.key, '', loadYears);
  const levels = useFeeList(session.key, needGrades ? '' : null, loadGrades);
  const periods = useFeeList(session.key, needTerms && listed(years, year) ? year : null, loadTerms);
  const grades = {
    ...levels,
    rows: levels.rows.filter((g) => g.is_active && (g.organization_id === null || g.organization_id === school)),
  };
  const terms = {
    ...periods,
    rows: periods.rows.filter((t) => t.academic_year_id === year &&
      (!t.source_calendar_organization_id || t.source_calendar_organization_id === school)),
  };
  return { schools, years, grades, terms };
}
