/**
 * Primary School API Service
 *
 * Handles primary school reading levels and assessments.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface ReadingStudentData {
  id: string;
  first_name: string;
  last_name: string;
  class_id: string;
  classes?: { name: string };
  reading_level: string;
  fluency_wpm: number | null;
  accuracy_percent: number | null;
  last_assessment: string | null;
}

// ============================================================================
// API Functions
// ============================================================================

/**
 * Fetch reading level data for students
 */
export async function fetchReadingLevelsWithStudents(
  _tenantId?: string,
  classId?: string
): Promise<ReadingStudentData[]> {
  const { data } = await backendApi.get<ReadingStudentData[]>('/primary/reading-levels', {
    params: { classId },
  });
  return data;
}

/**
 * Record reading assessment for a student
 */
export async function recordReadingAssessment(
  studentId: string,
  assessment: {
    reading_level: string;
    fluency_wpm?: number;
    accuracy_percent?: number;
  }
): Promise<void> {
  await backendApi.post(`/primary/students/${studentId}/reading-assessment`, assessment);
}

/**
 * Get reading level statistics for a class
 */
export async function getReadingLevelStats(classId?: string): Promise<{
  averageFluency: number;
  averageAccuracy: number;
  levelDistribution: Record<string, number>;
}> {
  const { data } = await backendApi.get<{
    averageFluency: number;
    averageAccuracy: number;
    levelDistribution: Record<string, number>;
  }>('/primary/reading-levels/stats', { params: { classId } });
  return data;
}
