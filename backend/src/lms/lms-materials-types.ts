import { Logger } from '@nestjs/common';

// Raw column names mirroring the portal's CourseMaterialWithDetails (the old
// shape renamed material_type→type / display_order→order + dropped file_size).
export interface CourseMaterialWithDetails {
  id: string;
  tenant_id: string;
  organization_id: string;
  course_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  material_type: string;
  title: string;
  description: string | null;
  /** Always null: the stored key never leaves the backend (INV-STORAGE-006). */
  file_url: null;
  /** A stored file exists — download it via GET /lms/materials/:id/download. */
  has_file: boolean;
  external_url: string | null;
  file_size_bytes: number | null;
  duration_seconds: number | null;
  uploaded_by: string;
  visibility: string;
  display_order: number | null;
  created_at: Date;
  updated_at: Date;
  courses?: { name: string; code: string } | null;
}

/** Row cap for a single class/course-set material read. */
export const MATERIAL_PAGE_CAP = 500;
/** Row cap for the detailed (portal list) read. */
export const MATERIAL_DETAIL_CAP = 100;

const logger = new Logger('LmsMaterials');

/**
 * R78: these reads are bounded by a fixed `take` (no cursor) because materials
 * per class/course-set are pedagogically far below the cap — the truncation
 * trigger is not reachable in the domain, so full pagination would be
 * disproportionate. What is NOT acceptable is truncating SILENTLY: if a tenant
 * ever does hit the cap, the caller sees a short list with no signal. Log a
 * warning when a read returns EXACTLY the cap so the (unexpected) case is
 * visible in Loki/Grafana instead of invisible. Returns rows unchanged.
 */
export function warnIfCapped<T>(rows: T[], cap: number, context: string): T[] {
  if (rows.length === cap) {
    logger.warn(
      `${context}: returned exactly the ${cap}-row cap — results may be truncated`,
    );
  }
  return rows;
}
