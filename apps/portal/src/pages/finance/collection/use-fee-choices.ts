import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { authorizedSchoolsOf } from '@/lib/auth/current-school';
import { readFeeChoices } from './fee-choices-api';
import { isUuid } from './collection-ids';
import { collectionRead } from './collection-online-only';

export type Choice = { id: string; name: string };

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

export const listed = (list: FeeList, id: string) =>
  list.status === 'ready' && list.rows.some((row) => row.id === id);

export function useFeeChoices(
  session: ReturnType<typeof useFeeSession>,
  school: string,
  year: string,
  needGrades: boolean,
  needTerms: boolean,
) {
  const key = session.key;
  const loadSchools = useCallback(async () => (await readFeeChoices(key, '', '')).schools, [key]);
  const loadYears = useCallback(async () => (await readFeeChoices(key, '', '')).academic_years, [key]);
  const loadGrades = useCallback(
    async (id: string) => (await readFeeChoices(key, id, '')).grade_levels,
    [key],
  );
  const loadTerms = useCallback(async (parameter: string) => {
    const [id, chosen] = JSON.parse(parameter) as [string, string];
    const { terms } = await readFeeChoices(key, id, chosen);
    return terms.filter((term) => term.academic_year_id === chosen);
  }, [key]);
  const schools = useFeeList(key, '', loadSchools);
  const years = useFeeList(key, '', loadYears);
  const grades = useFeeList(key, needGrades ? school : null, loadGrades);
  const terms = useFeeList(
    key,
    needTerms && listed(years, year) ? JSON.stringify([school, year]) : null,
    loadTerms,
  );
  return { schools, years, grades, terms };
}

// Draft create/update validate fee_structure_ids against active fee_structures,
// not the separate version IDs returned by the fee item list.
export function useFeeStructures(
  session: string,
  year: string | null,
  school: string | null,
  grade: string,
): FeeList {
  const load = useCallback(async (parameter: string) => {
    const [id, chosen] = JSON.parse(parameter) as [string, string];
    return (await readFeeChoices(session, id, chosen)).fee_structures;
  }, [session]);
  const list = useFeeList(
    session,
    year === null ? null : JSON.stringify([school ?? '', year]),
    load,
  );
  return {
    ...list,
    rows: list.rows.filter((fee) =>
      fee.is_active && fee.academic_year_id === year &&
      (!grade || !fee.grade_level_id || fee.grade_level_id === grade)
    ).map((fee) => ({
      id: fee.id,
      name: [fee.name, fee.grade_name].filter(Boolean).join(' · '),
    })),
  };
}

export function useFeeItems(
  session: string,
  year: string | null,
  school: string | null,
  grade: string,
): FeeList {
  const load = useCallback(async (parameter: string) => {
    const [id, chosen] = JSON.parse(parameter) as [string, string];
    return (await readFeeChoices(session, id, chosen)).fee_items;
  }, [session]);
  const list = useFeeList(
    session,
    year === null || !school ? null : JSON.stringify([school, year]),
    load,
  );
  return {
    ...list,
    rows: list.rows.filter((fee) =>
      fee.academic_year_id === year && (!grade || fee.grade_level_id === grade)
    ).map((fee) => ({
      id: fee.id,
      name: [fee.name, fee.grade_name].filter(Boolean).join(' · '),
    })),
  };
}
