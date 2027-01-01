/** Feature 16 AC-J082-3: the staff the holder of the exit-read grant can pick from. */
import { backendApi } from '@/lib/api/backend-api-client';

export interface ExitSubject {
  id: string;
  staff_number: string;
  full_name: string;
}

export interface ExitSubjectPage {
  items: ExitSubject[];
  next_cursor: string | null;
}

export async function listExitSubjects(cursor?: string): Promise<ExitSubjectPage> {
  const { data } = await backendApi.get<ExitSubjectPage>(
    '/employment-exit/staff',
    cursor ? { params: { cursor } } : undefined,
  );
  if (!Array.isArray(data?.items)) throw new Error('Staff list is not available.');
  return data;
}
