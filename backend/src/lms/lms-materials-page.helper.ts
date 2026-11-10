import type { ExternalResourceState } from '../common/graph-lms-content-policy-helper';
import type { CourseMaterialWithDetails } from './lms-materials-types';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';

/** Hard ceiling and default for every materials page (INV-TRUTH-004). */
export const MATERIAL_MAX_PAGE_SIZE = 100;

export function clampMaterialLimit(limit?: number): number {
  return Math.min(Math.max(1, limit ?? MATERIAL_MAX_PAGE_SIZE), 100);
}

/**
 * Prisma cursor arguments (`cursor`/`skip`) for `after` plus the clamped page
 * size; callers add `take: limit + 1` (the has-more probe row). The caller's orderBy MUST end in the unique,
 * non-null `id`. Nullable earlier keys (display_order) are safe: Prisma's cursor
 * compares NULLs correctly (proved against PostgreSQL 16, see PR body).
 */
export function materialPagingArgs(limit?: number, after?: string) {
  return {
    limit: clampMaterialLimit(limit),
    cursor: createdAtCursorArgs(decodeCreatedAtCursor(after)),
  };
}

export function emptyMaterialsPage(limit?: number) {
  return toCursorPage([], clampMaterialLimit(limit), 0);
}

// BigInt -> number (JSON cannot serialise BigInt), matching listDetailed.
export function toMaterialRow<T extends { file_size_bytes: bigint | null }>(
  row: T,
) {
  return {
    ...row,
    file_size_bytes:
      row.file_size_bytes == null ? null : Number(row.file_size_bytes),
  };
}

interface DetailedSourceRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  course_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  material_type: string;
  title: string;
  description: string | null;
  file_url: string | null;
  external_url: string | null;
  file_size_bytes: bigint | null;
  duration_seconds: number | null;
  uploaded_by: string;
  visibility: string | null;
  display_order: number | null;
  created_at: Date;
  updated_at: Date;
  category: string | null;
  publication_state: string;
  courses: { course_name: string; course_code: string } | null;
}

/**
 * Portal-facing detailed row. A learner is never sent to an external destination
 * that is no longer approved (it reads as unavailable with the approved
 * alternative); staff still see the stored link and the state.
 */
export function toDetailedMaterialRow(
  m: DetailedSourceRow,
  label: ExternalResourceState | undefined,
  staff: boolean,
): CourseMaterialWithDetails {
  return {
    id: m.id,
    tenant_id: m.tenant_id,
    organization_id: m.organization_id,
    course_id: m.course_id,
    subject_id: m.subject_id,
    class_id: m.class_id,
    material_type: m.material_type,
    title: m.title,
    description: m.description,
    file_url: m.file_url,
    external_url:
      !staff && label?.state === 'unavailable' ? null : m.external_url,
    file_size_bytes:
      m.file_size_bytes == null ? null : Number(m.file_size_bytes),
    duration_seconds: m.duration_seconds,
    uploaded_by: m.uploaded_by,
    visibility: m.visibility || 'students_only',
    display_order: m.display_order,
    created_at: m.created_at,
    updated_at: m.updated_at,
    courses: m.courses
      ? { name: m.courses.course_name, code: m.courses.course_code }
      : null,
    category: m.category,
    publication_state: m.publication_state,
    external_resource_state: label?.state ?? 'none',
    alternative_url: label?.alternative_url ?? null,
  };
}
