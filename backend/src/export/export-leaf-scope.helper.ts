import { ForbiddenException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { supabaseLeafFilter } from './cohort-totals.helper';
import type { PagedSelect } from './export-students-paging.helper';

/**
 * BPB-API-COHORT-EXPORT FR-001 (BP-BLUEPRINT-0395-001, ADR-006).
 *
 * Every export list carries the tenant AND school/leaf predicates INSIDE the database
 * query, before paging and before any count. The backend client is service-role (RLS is
 * bypassed), so these predicates are the only isolation. Post-fetch filtering is never
 * used: it leaks counts and breaks completeness.
 */

export type ExportLeaf = { kind: 'ALL' } | { kind: 'IN'; ids: string[] };

/** Fail closed: a caller with no school scope (or no resolved scope) reads nothing. */
export function requireExportLeaf(
  scope: ActorOrganizationScope | undefined,
): ExportLeaf {
  const leaf = supabaseLeafFilter(scope);
  if (leaf.kind === 'NONE') {
    throw new ForbiddenException('Your role is not scoped to any school');
  }
  return leaf;
}

export interface GradeExportFilters {
  studentId?: string;
  termId?: string;
}

/**
 * Grades carry no organization column; the school is the learner's school, so the leaf
 * predicate applies through an INNER embed of `students` (PostgREST drops the parent
 * row when the embedded filter fails, inside the query). Assessment and subject tenant
 * checks are inner-embed predicates too, replacing the former post-fetch filter.
 */
export const GRADE_EXPORT_SELECT = `
        marks_obtained,
        letter_grade,
        remarks,
        assessments:assessments!grades_assessment_id_fkey!inner(name, tenant_id),
        subjects:subjects!grades_subject_id_fkey!inner(name, tenant_id),
        students:students!grades_student_id_fkey!inner(organization_id, tenant_id)
      `;

export function gradeExportPage(
  client: SupabaseClient,
  tenantId: string,
  leaf: ExportLeaf,
  filters: GradeExportFilters,
): PagedSelect<Record<string, unknown>> {
  return (from, to) => {
    let query = client
      .from('grades')
      .select(GRADE_EXPORT_SELECT)
      .eq('tenant_id', tenantId)
      .eq('assessments.tenant_id', tenantId)
      .eq('subjects.tenant_id', tenantId)
      .eq('students.tenant_id', tenantId)
      // Soft-delete invariant: tombstoned grades never reach an official export.
      .is('deleted_at', null);
    if (leaf.kind === 'IN') {
      query = query.in('students.organization_id', leaf.ids);
    }
    if (filters.studentId) query = query.eq('student_id', filters.studentId);
    if (filters.termId) query = query.eq('term_id', filters.termId);
    // Deterministic order is required for range paging to be stable.
    return query.order('id', { ascending: true }).range(from, to);
  };
}
