import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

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
  const students = await fetchAllRows<GradeRosterStudent>(async (after) => {
    const params = after ? { limit: ROSTER_PAGE_SIZE, after } : { limit: ROSTER_PAGE_SIZE };
    const { data } = await backendApi.get<GradeRosterPage>(
      `/teacher/assessments/${assessmentId}/roster`,
      { params }
    );
    return {
      data: data.students,
      meta: { hasMore: data.hasMore, nextCursor: data.nextCursor },
    };
  }, { resource: 'Assessment grade roster' });
  return { students };
}
