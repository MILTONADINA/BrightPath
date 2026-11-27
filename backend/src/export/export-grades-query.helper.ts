/**
 * FR-006 grade export read: paged to completeness, explicit tenant predicate
 * plus the school predicate through the learner (grades carry no
 * organization_id), soft-deleted grades excluded, joined rows re-checked for
 * tenant, and flattened to the file columns only.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  fetchPagesWithCompleteness,
  CompletePages,
} from './export-lifecycle.helper';

function asString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  return fallback;
}

export interface GradeExportFilters {
  studentId?: string;
  termId?: string;
}

export async function loadGradeExportRows(
  client: SupabaseClient,
  tenantId: string,
  organizationId: string,
  filters: GradeExportFilters,
): Promise<CompletePages<Record<string, unknown>>> {
  const result = await fetchPagesWithCompleteness<Record<string, unknown>>(
    (from, to) => {
      let query = client
        .from('grades')
        .select(
          `
        id,
        marks_obtained,
        letter_grade,
        remarks,
        assessments:assessments!grades_assessment_id_fkey(name, tenant_id),
        subjects:subjects!grades_subject_id_fkey(name, tenant_id),
        students:students!grades_student_id_fkey!inner(organization_id, tenant_id)
      `,
        )
        .eq('tenant_id', tenantId)
        .eq('students.organization_id', organizationId)
        // Tombstoned (corrected/removed) grades never appear in an official export.
        .is('deleted_at', null);
      if (filters.studentId) query = query.eq('student_id', filters.studentId);
      if (filters.termId) query = query.eq('term_id', filters.termId);
      return query.order('id', { ascending: true }).range(from, to);
    },
  );
  if (result.error || !result.data) return result;
  const rows = result.data
    .filter((g) => {
      const assessment = g.assessments as Record<string, unknown> | undefined;
      const subject = g.subjects as Record<string, unknown> | undefined;
      const student = g.students as Record<string, unknown> | undefined;
      return (
        (!assessment?.tenant_id || assessment.tenant_id === tenantId) &&
        (!subject?.tenant_id || subject.tenant_id === tenantId) &&
        student?.tenant_id === tenantId &&
        student?.organization_id === organizationId
      );
    })
    .map((g) => {
      const subjects = g.subjects as Record<string, unknown> | undefined;
      return {
        subject_name: asString(subjects?.name, 'N/A'),
        score: Number(g.marks_obtained) || 0,
        grade: (g.letter_grade as string) || 'N/A',
        comments: (g.remarks as string) || '',
      };
    });
  return { ...result, data: rows };
}
