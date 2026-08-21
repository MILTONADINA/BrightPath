/**
 * Teacher Portal Service - Backend-First Architecture
 * 
 * All data access goes through the NestJS backend API.
 */

import { backendApi } from './backendApi';
import { fetchMappedTeacherClasses } from './teacher-classes.fetch';

// ============= INTERFACES =============

export interface TeacherClass {
  id: string;
  name: string;
  gradeLevel?: string;
  /**
   * The grade level under the name My Classes reads it by. Kept alongside
   * `gradeLevel` because the page filters and renders `program`; declaring
   * only `gradeLevel` is what let `classData.program` compile as an error the
   * vacuous typecheck never surfaced.
   */
  program?: string;
  subject?: string;
  subjectCode?: string;
  courses: {
    id: string;
    name: string;
    code: string;
  }[];
  studentCount: number;
}

export interface TeacherStudent {
  id: string;
  admission_number: string;
  profiles?: {
    full_name?: string;
    email?: string;
  } | null;
}

// ============= BACKEND-FIRST SERVICE =============

export const teacherPortalService = {
  /**
   * Get staff ID for a user
   */
  async getStaffId(userId: string): Promise<string | null> {
    const { data } = await backendApi.get<{ id: string } | null>(`/staff/by-user/${userId}`);
    return data?.id || null;
  },

  /**
   * Get classes taught by a teacher
   */
  // Backend derives the teacher from the JWT; the endpoint returns raw
  // `timetable_entries` rows, not class-shaped objects (see the mapper).
  async getTeacherClasses(_s: string, _t: string): Promise<TeacherClass[]> {
    return fetchMappedTeacherClasses();
  },

  /** Get class roster (students) */
  async getClassRoster(classId: string, _tenantId: string): Promise<TeacherStudent[]> {
    const { data } = await backendApi.get<TeacherStudent[]>(`/teacher/classes/${classId}/roster`);
    return data;
  },

  /** Get current term */
  async getCurrentTerm(_tenantId: string): Promise<{ id: string; name: string } | null> {
    const { data } = await backendApi.get<{ id: string; name: string } | null>('/teacher/term');
    return data;
  },

  /**
   * Get assessments for a term
   */
  async getTermAssessments(_tenantId: string, termId: string): Promise<{
    id: string;
    name: string;
    type: string;
    max_marks: number;
    due_date: string | null;
    is_published: boolean;
    terms?: { id: string; name: string } | null;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      name: string;
      type: string;
      max_marks: number;
      due_date: string | null;
      is_published: boolean;
      terms?: { id: string; name: string } | null;
    }[]>(`/assessments`, { params: { termId } });
    return data;
  },

  /**
   * Get grade counts by assessment
   */
  async getGradeCountsByAssessment(
    _tenantId: string,
    classSectionId: string,
    subjectId: string
  ): Promise<Map<string, number>> {
    const { data } = await backendApi.get<Record<string, number>>(
      `/grades/counts`,
      { params: { classSectionId, subjectId } }
    );
    return new Map(Object.entries(data));
  },

  /**
   * Get student count for a class
   */
  async getClassStudentCount(_tenantId: string, classSectionId: string): Promise<number> {
    const { data } = await backendApi.get<{ count: number }>(
      `/teacher/classes/${classSectionId}/count`
    );
    return data.count;
  },

  /**
   * Get courses available for teacher
   */
  async getTeacherCourses(_tenantId: string): Promise<{
    id: string;
    name: string;
    code: string;
    classes: { id: string; name: string }[];
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      name: string;
      code: string;
      classes: { id: string; name: string }[];
    }[]>('/academic/courses');
    return data;
  },

  /**
   * Get all terms
   */
  async getTerms(_tenantId: string): Promise<{ id: string; name: string; is_current: boolean }[]> {
    const { data } = await backendApi.get<{ id: string; name: string; is_current: boolean }[]>('/academic/terms');
    return data;
  },

  /**
   * Get LMS statistics for teacher.
   * Backend derives the teacher from the JWT; no userId segment. The API returns
   * { assignments, pendingSubmissions, forumPosts, materials } — map it into the
   * LMSStats shape the dashboard consumes (graded/recentActivity not tracked yet).
   */
  async getLMSStats(_userId: string, _tenantId: string): Promise<{
    totalAssignments: number;
    pendingSubmissions: number;
    gradedSubmissions: number;
    totalForums: number;
    totalMaterials: number;
    recentActivity: number;
  }> {
    const { data } = await backendApi.get<{
      assignments: number;
      pendingSubmissions: number;
      forumPosts: number;
      materials: number;
    }>('/teacher/lms/stats');
    return {
      totalAssignments: data.assignments ?? 0,
      pendingSubmissions: data.pendingSubmissions ?? 0,
      gradedSubmissions: 0,
      totalForums: data.forumPosts ?? 0,
      totalMaterials: data.materials ?? 0,
      recentActivity: 0,
    };
  },

  /**
   * Get recent LMS assignments. Backend derives the teacher from the JWT.
   */
  async getRecentLMSAssignments(_userId: string, _tenantId: string, limit = 5): Promise<{
    id: string;
    title: string;
    due_date: string | null;
    is_published: boolean;
    created_at: string;
    max_score: number;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      title: string;
      due_date: string | null;
      is_published: boolean;
      created_at: string;
      max_score: number;
    }[]>('/teacher/assignments/recent', { params: { limit } });
    return data;
  },

  /**
   * Get forum activity. No forums controller exists backend-side yet, so this
   * degrades gracefully to an empty list instead of 404-ing the dashboard.
   */
  async getForumActivity(_userId: string, _tenantId: string, _limit = 5): Promise<{
    id: string;
    title: string;
    post_count: number;
    last_activity: string;
  }[]> {
    return [];
  },

  /**
   * Get teacher assignment statistics
   */
  async getTeacherAssignmentStats(userId: string, _tenantId: string): Promise<{
    total: number;
    graded: number;
    pending: number;
    submitted: number;
    overdue: number;
  }> {
    const { data } = await backendApi.get<{
      total: number;
      graded: number;
      pending: number;
      submitted: number;
      overdue: number;
    }>(`/teacher/${userId}/assignment-stats`);
    return data;
  },

  /**
   * Get class enrollments
   */
  async getClassEnrollments(classSectionId: string): Promise<{ student_id: string }[]> {
    const { data } = await backendApi.get<{ student_id: string }[]>(
      `/teacher/classes/${classSectionId}/enrollments`
    );
    return data;
  },

  /**
   * Get assessments list
   */
  async getAssessments(_tenantId: string): Promise<{ id: string; max_marks: number }[]> {
    const { data } = await backendApi.get<{ id: string; max_marks: number }[]>('/assessments');
    return data;
  },

  /**
   * Get grades for assessments
   */
  async getGradesForAssessments(
    assessmentIds: string[]
  ): Promise<{ score: number | null; assessment_id: string }[]> {
    if (assessmentIds.length === 0) return [];
    const { data } = await backendApi.get<{ score: number | null; assessment_id: string }[]>(
      '/grades/by-assessments',
      { params: { assessmentIds: assessmentIds.join(',') } }
    );
    return data;
  },

  /**
   * Get teacher's class-subject combinations.
   *
   * Uses /teacher/analytics/classes, which returns real distinct (class, subject)
   * PAIRS. The older /teacher/classes-subjects returns a {classes, subjects}
   * object with no pairing — consumers that iterate combos (TeacherAnalytics)
   * would crash on it. Backend derives the teacher from the JWT.
   * (courseCode isn't carried by this endpoint yet — left blank until the
   * backend analytics payload includes a subject code.)
   */
  async getTeacherClassSubjects(_staffId: string): Promise<{
    classId: string;
    className: string;
    courseId: string;
    courseName: string;
    courseCode: string;
  }[]> {
    const { data } = await backendApi.get<{
      class_id: string;
      class_name: string | null;
      subject_id: string;
      subject_name: string | null;
    }[]>('/teacher/analytics/classes');
    return data.map((e) => ({
      classId: e.class_id,
      className: e.class_name ?? '',
      courseId: e.subject_id,
      courseName: e.subject_name ?? '',
      courseCode: '',
    }));
  }
};
