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
  file_url: string | null;
  external_url: string | null;
  file_size_bytes: number | null;
  duration_seconds: number | null;
  uploaded_by: string;
  visibility: string;
  display_order: number | null;
  created_at: Date;
  updated_at: Date;
  courses: { name: string; code: string } | null;
  category: string | null;
  publication_state: string;
  external_resource_state: 'available' | 'unavailable' | 'none';
  alternative_url: string | null;
}
