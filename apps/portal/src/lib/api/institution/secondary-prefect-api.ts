/**
 * Institution API — Secondary School Prefect Board + Duty Roster.
 * Split out of secondary.ts to keep that file under the size limit.
 */

import { backendApi } from '../backendApi';
import { mapDutyToDto } from './secondary-prefect-duty';
import type { PrefectBoardMember, PrefectDutyAssignment } from './secondary';

// Backend embeds the student identity as `students` (plural); the page reads
// `student` (singular). Normalize so names/photos render.
function mapPrefect(row: Record<string, unknown>): PrefectBoardMember {
  const { students, ...rest } = row as { students?: Record<string, unknown> };
  return { ...rest, student: students } as unknown as PrefectBoardMember;
}

export async function fetchPrefectBoard(
  _tenantId: string,
  academicYearId: string,
  category?: PrefectBoardMember['category']
): Promise<PrefectBoardMember[]> {
  const { data } = await backendApi.get<Record<string, unknown>[]>(
    '/institution/secondary/prefect-board',
    { params: { academicYearId, category } }
  );
  return (Array.isArray(data) ? data : []).map(mapPrefect);
}

export async function appointPrefectBoardMember(
  _tenantId: string,
  input: Omit<PrefectBoardMember, 'id' | 'tenant_id' | 'created_at' | 'student'>
): Promise<PrefectBoardMember> {
  // AppointPrefectDto whitelist (a full-object POST trips forbidNonWhitelisted).
  const body = {
    student_id: input.student_id,
    position: input.position,
    appointment_date: input.appointed_date,
    category: input.category,
    house_name: input.house_name,
    responsibilities: input.responsibilities,
  };
  const { data } = await backendApi.post<Record<string, unknown>>('/institution/secondary/prefect-board', body);
  return mapPrefect(data);
}

export async function removePrefectBoardMember(
  prefectId: string
): Promise<void> {
  await backendApi.delete(`/institution/secondary/prefect-board/${prefectId}`);
}

export async function fetchPrefectDutyRoster(
  _tenantId: string,
  filters?: { startDate?: string; endDate?: string }
): Promise<PrefectDutyAssignment[]> {
  const { data } = await backendApi.get<Record<string, unknown>[]>(
    '/institution/secondary/prefect-duty-roster',
    { params: filters }
  );
  // Backend includes the prefect as `prefect_board`; the page reads `prefect`.
  return (Array.isArray(data) ? data : []).map((row) => {
    const { prefect_board, ...rest } = row as { prefect_board?: Record<string, unknown> };
    return { ...rest, prefect: prefect_board ? mapPrefect(prefect_board) : undefined } as unknown as PrefectDutyAssignment;
  });
}

export async function createPrefectDutyAssignment(
  _tenantId: string,
  input: Omit<PrefectDutyAssignment, 'id' | 'tenant_id' | 'created_at' | 'prefect'>
): Promise<PrefectDutyAssignment> {
  // Backend: POST /institution/secondary/prefect-duty-roster (AssignPrefectDutyDto).
  const { data } = await backendApi.post<PrefectDutyAssignment>(
    '/institution/secondary/prefect-duty-roster',
    mapDutyToDto(input)
  );
  return data;
}
