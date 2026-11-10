import { backendApi } from '../backendApi';
import type { EnterGradeInput, Grade } from './core';
import { writeGradeRowsInChunks } from './grade-write-chunks';

export interface BulkGradeUpdate {
  tenant_id: string;
  student_id: string;
  subject_id: string;
  assessment_id: string;
  term_id: string;
  class_id: string;
  marks_obtained: number;
  max_marks: number;
  letter_grade?: string;
  points?: number;
  remarks?: string;
  /** Required when the grade already exists (CTO answer 1); absent on a first save. */
  base_version?: string;
}

async function postBulkGradeChunks<T extends EnterGradeInput>(
  grades: T[]
): Promise<Grade[]> {
  const responses = await writeGradeRowsInChunks(
    grades,
    async (chunk) => {
      const { data } = await backendApi.post<Grade[]>('/grades/bulk-upsert', chunk);
      return data;
    },
    (saved) => saved.length
  );
  return responses.flat();
}

export async function bulkEnterGrades(
  grades: EnterGradeInput[]
): Promise<Grade[]> {
  return postBulkGradeChunks(grades);
}

export async function bulkUpsertGrades(
  grades: (EnterGradeInput & { tenant_id: string })[]
): Promise<Grade[]> {
  return postBulkGradeChunks(grades);
}

/**
 * Bulk save grades via POST /grades/bulk-upsert. The endpoint takes a bare
 * array of CreateGradeDto and returns the bare array of upserted grade rows.
 * Counts are aggregated from every bounded response.
 */
export async function bulkUpdateGrades(
  updates: BulkGradeUpdate[]
): Promise<{ success: number; failed: number }> {
  const responses = await writeGradeRowsInChunks(
    updates,
    async (chunk) => {
      const { data } = await backendApi.post<Grade[]>('/grades/bulk-upsert', chunk);
      return data;
    },
    (saved) => (Array.isArray(saved) ? saved.length : 0)
  );
  const saved = responses.reduce(
    (total, response) => total + (Array.isArray(response) ? response.length : 0),
    0
  );
  return { success: saved, failed: updates.length - saved };
}
