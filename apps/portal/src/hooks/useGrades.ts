/**
 * useGrades - Parent/Student-facing grade hooks
 * Re-exports and extends queries/useGrades with role-specific hooks
 */

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { 
  fetchStudentAcademicPerformance, 
  fetchStudentGPARecords, 
  fetchAssessmentDetailWithStats, 
  fetchAssessmentGradeStats 
} from '@/lib/api/grades';
import { fetchStudentAssignmentsWithSubmissions } from '@/lib/api/assignments';

// Re-export everything from queries/useGrades
export * from './queries/useGrades';

/**
 * Hook for fetching a student's academic performance summary
 * Used by parent dashboard to show overall grade and average
 */
export function useStudentAcademicPerformance(studentId: string, termId: string) {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;

  return useQuery({
    queryKey: ['student-academic-performance', studentId, termId],
    queryFn: () => {
      if (!tenantId) throw new Error('No tenant ID');
      return fetchStudentAcademicPerformance(studentId, termId, tenantId);
    },
    enabled: !!studentId && !!termId && !!tenantId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook for fetching student GPA records.
 * Feature 90 (US-90.12): AcademicStanding no longer reads GPA records; this hook
 * currently has no page consumer.
 */
export function useStudentGPARecords() {
  return useQuery({
    queryKey: ['gpa-records', 'me'],
    queryFn: () => fetchStudentGPARecords(),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook for fetching assessment details
 * Used by AssessmentDetail page
 */
export function useAssessmentDetail(assessmentId: string | undefined) {
  return useQuery({
    queryKey: ['assessment-detail', assessmentId],
    queryFn: async () => {
      if (!assessmentId) throw new Error('No assessment ID');
      const data = await fetchAssessmentDetailWithStats(assessmentId);
      return data;
    },
    enabled: !!assessmentId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook for fetching assessment grade statistics
 * Used by AssessmentDetail page
 */
export function useAssessmentGradeStats(assessmentId: string | undefined, passingMarks: number = 0) {
  return useQuery({
    queryKey: ['assessment-grade-stats', assessmentId],
    queryFn: () => fetchAssessmentGradeStats(assessmentId!, passingMarks),
    enabled: !!assessmentId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook for teacher assessment statistics
 * Used by Teacher Dashboard — fetches real data from backend
 */
export function useTeacherAssessmentStats(teacherId: string) {
  return useQuery({
    queryKey: ['teacher-assessment-stats', teacherId],
    queryFn: async () => {
      const { backendApi } = await import('@/lib/api/backend-api-client');
      const response = await backendApi.get(`/grades/teacher/${teacherId}/assessment-stats`);
      return response.data as {
        ungradedSubmissions: number;
        upcomingAssessments: number;
        totalAssessments: number;
        averageClassScore: number | null;
      };
    },
    enabled: !!teacherId,
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Hook for class performance overview
 * Used by Teacher Dashboard — fetches real data from backend
 */
export function useClassPerformanceOverview(teacherId: string) {
  return useQuery({
    queryKey: ['class-performance-overview', teacherId],
    queryFn: async () => {
      const { backendApi } = await import('@/lib/api/backend-api-client');
      const response = await backendApi.get(`/grades/teacher/${teacherId}/class-performance`);
      return response.data as Array<{
        classId: string;
        className: string;
        subjectName: string;
        averageScore: number;
        studentCount: number;
        passRate: number;
      }>;
    },
    enabled: !!teacherId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook for fetching student assignments
 * Used by Student Dashboard
 */
export function useStudentAssignments(studentId: string) {
  return useQuery({
    queryKey: ['student-assignments', studentId],
    queryFn: () => fetchStudentAssignmentsWithSubmissions(studentId),
    enabled: !!studentId,
  });
}
