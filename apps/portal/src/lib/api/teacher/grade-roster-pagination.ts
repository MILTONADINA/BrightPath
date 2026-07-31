import { backendApi } from '../backendApi';

const ROSTER_PAGE_SIZE = 100;

export interface GradeRosterStudent {
  id: string;
  student_id: string;
  name: string;
  admission_number?: string;
  marks?: number;
  grade?: string;
}

export interface GradeRosterData {
  students: GradeRosterStudent[];
}

interface GradeRosterPage extends GradeRosterData {
  hasMore?: boolean;
  nextCursor?: string | null;
}

export async function fetchGradeRoster(
  _tenantId: string,
  assessmentId: string,
  _classId: string,
  _subjectId: string
): Promise<GradeRosterData> {
  const students: GradeRosterStudent[] = [];
  let after: string | undefined;

  for (;;) {
    const params = after ? { limit: ROSTER_PAGE_SIZE, after } : { limit: ROSTER_PAGE_SIZE };
    const { data } = await backendApi.get<GradeRosterPage>(
      `/teacher/assessments/${assessmentId}/roster`,
      { params }
    );
    students.push(...data.students);
    if (!data.hasMore) return { students };
    if (!data.nextCursor || data.nextCursor === after) {
      throw new Error('Assessment roster pagination returned an invalid cursor');
    }
    after = data.nextCursor;
  }
}
