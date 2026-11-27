import { backendApi } from './backendApi';
import { fetchAllNumberedRows } from './pagination';

export interface AcademicProgramRow {
  id: string;
  program_name?: string | null;
  name?: string | null;
}

export function fetchAllAcademicPrograms<T extends AcademicProgramRow = AcademicProgramRow>(
  organizationId?: string
): Promise<T[]> {
  return fetchAllNumberedRows<T>(
    (page) =>
      backendApi.get<T[]>('/academic/program-pages', {
        params: {
          ...(organizationId ? { organizationId } : {}),
          page,
          limit: 100,
        },
      }),
    { resource: 'Academic programs' }
  );
}

export interface AcademicCourseRefRow {
  id: string;
  course_code?: string | null;
  code?: string | null;
}

export function fetchAllAcademicCourseRefs(search?: string): Promise<AcademicCourseRefRow[]> {
  return fetchAllNumberedRows<AcademicCourseRefRow>(
    (page) =>
      backendApi.get<AcademicCourseRefRow[]>('/academic/courses', {
        params: {
          ...(search ? { search } : {}),
          page,
          limit: 100,
        },
      }),
    { resource: 'Academic course references' }
  );
}
