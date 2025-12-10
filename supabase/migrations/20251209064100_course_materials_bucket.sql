-- Add missing course-materials storage bucket
-- This bucket is used by useCourseMaterials.ts for teacher course resources

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'course-materials',
  'course-materials',
  false,
  104857600, -- 100MB for course materials
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    'video/mp4',
    'video/webm',
    'audio/mpeg',
    'audio/wav',
    'text/plain',
    'text/csv',
    'text/markdown',
    'application/zip',
    'application/x-rar-compressed'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Schema updates for RLS
ALTER TABLE "public"."course_materials" ADD COLUMN IF NOT EXISTS "storage_path" text;
ALTER TABLE "public"."course_materials" ADD COLUMN IF NOT EXISTS "is_published" boolean DEFAULT false;
ALTER TABLE "public"."course_materials" ADD COLUMN IF NOT EXISTS "class_section_id" uuid REFERENCES "public"."class_sections"("id") ON DELETE SET NULL;

-- RLS Policies for course-materials bucket

-- Teachers and admins can upload course materials
CREATE POLICY "course_materials_insert" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
    AND ur.role IN ('teacher', 'principal', 'admin', 'platform_admin')
  )
);

-- Teachers can view their own materials, students can view published
CREATE POLICY "course_materials_select" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'course-materials' AND
  (
    -- Staff can view all materials in their tenant
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
      AND ur.role IN ('teacher', 'principal', 'admin', 'platform_admin')
    )
    OR
    -- Students can view published materials
    EXISTS (
      SELECT 1 FROM public.course_materials cm
      WHERE cm.storage_path = name
      AND cm.is_published = true
      AND EXISTS (
        SELECT 1 FROM public.enrollments e
        JOIN public.students s ON e.student_id = s.id
        WHERE s.profile_id = auth.uid()
        AND e.class_section_id = cm.class_section_id
        AND e.status = 'active'
      )
    )
  )
);

-- Teachers can update their own materials
CREATE POLICY "course_materials_update" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.course_materials cm
    WHERE cm.storage_path = name
    AND cm.created_by = auth.uid()
  )
);

-- Teachers can delete their own materials
CREATE POLICY "course_materials_delete" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'course-materials' AND
  EXISTS (
    SELECT 1 FROM public.course_materials cm
    WHERE cm.storage_path = name
    AND cm.created_by = auth.uid()
  )
);
