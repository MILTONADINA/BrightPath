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

/** Maximum (and default) page size of every material list read. */
export const MATERIAL_PAGE_CAP = 100;
/** Page size of the detailed (portal list) read. */
export const MATERIAL_DETAIL_CAP = 100;
