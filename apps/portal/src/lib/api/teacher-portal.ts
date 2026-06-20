/**
 * Teacher Portal Service - Backend-First Architecture
 * 
 * All data access goes through the NestJS backend API.
 */

import { backendApi } from './backendApi';

// ============= INTERFACES =============

export interface TeacherClass {
  id: string;
  name: string;
  gradeLevel?: string;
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
  async getTeacherClasses(_staffId: string, _tenantId: string): Promise<TeacherClass[]> {
    // Backend derives the teacher from the JWT (req.user.sub); no staffId segment.
    const { data } = await backendApi.get<TeacherClass[]>('/teacher/classes');
    return data;
  },

  /**
   * Get class roster (students)
   */
  async getClassRoster(classId: string, _tenantId: string): Promise<TeacherStudent[]> {
    const { data } = await backendApi.get<TeacherStudent[]>(`/teacher/classes/${classId}/roster`);
    return data;
  },

  /**
   * Get current term
   */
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
   * Get LMS statistics for teacher
   */
  async getLMSStats(userId: string, _tenantId: string): Promise<{
    totalAssignments: number;
    pendingSubmissions: number;
    gradedSubmissions: number;
    totalForums: number;
    totalMaterials: number;
    recentActivity: number;
  }> {
    const { data } = await backendApi.get<{
      totalAssignments: number;
      pendingSubmissions: number;
      gradedSubmissions: number;
      totalForums: number;
      totalMaterials: number;
      recentActivity: number;
    }>(`/teacher/${userId}/lms-stats`);
    return data;
  },

  /**
   * Get recent LMS assignments
   */
  async getRecentLMSAssignments(userId: string, _tenantId: string, limit = 5): Promise<{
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
    }[]>(`/assignments/lms/recent`, { params: { createdBy: userId, limit } });
    return data;
  },

  /**
   * Get forum activity
   */
  async getForumActivity(userId: string, _tenantId: string, limit = 5): Promise<{
    id: string;
    title: string;
    post_count: number;
    last_activity: string;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      title: string;
      post_count: number;
      last_activity: string;
    }[]>(`/communication/forums/activity`, { params: { userId, limit } });
    return data;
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
   * Get teacher's class-subject combinations
   */
  async getTeacherClassSubjects(_staffId: string): Promise<{
    classId: string;
    className: string;
    courseId: string;
    courseName: string;
    courseCode: string;
  }[]> {
    // Backend derives the teacher from the JWT; no staffId segment, plural path.
    const { data } = await backendApi.get<{
      classId: string;
      className: string;
      courseId: string;
      courseName: string;
      courseCode: string;
    }[]>('/teacher/classes-subjects');
    return data;
  }
};
