import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';
import type { ScheduleClass, ScheduleSubject, ScheduleTeacher } from './timetables';

async function fetchOptions<T>(
  resource: string,
  pageSize = 100,
  search?: string,
): Promise<T[]> {
  const normalizedSearch = search?.trim();
  return fetchAllRows<T>((after) =>
    backendApi.get<T[]>(`/timetables/options/${resource}`, {
      params: {
        limit: pageSize,
        ...(normalizedSearch ? { search: normalizedSearch } : {}),
        ...(after ? { after } : {}),
      },
    }),
    { resource: `Timetable ${resource} options` },
  );
}

export async function fetchTimetableOptionClasses(): Promise<ScheduleClass[]> {
  const rows = await fetchOptions<ScheduleClass>('classes');
  return rows.sort((left, right) => left.name.localeCompare(right.name));
}

export async function fetchTimetableOptionSubjects(): Promise<ScheduleSubject[]> {
  const rows = await fetchOptions<ScheduleSubject>('subjects');
  return rows.sort((left, right) => left.name.localeCompare(right.name));
}

export async function fetchTimetableOptionTeachers(
  search = '',
): Promise<ScheduleTeacher[]> {
  const rows = await fetchOptions<ScheduleTeacher>('teachers', 100, search);
  return rows.sort((left, right) =>
    (left.profiles?.full_name ?? '').localeCompare(right.profiles?.full_name ?? ''),
  );
}
