-- Create storage bucket for course materials
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'course-materials',
  'course-materials',
  false,
  20971520, -- 20MB limit
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'image/jpeg',
    'image/png',
    'image/gif'
  ]
);

-- Create table for course materials metadata
CREATE TABLE public.course_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  class_section_id UUID REFERENCES class_sections(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_type TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('notes', 'assignment', 'past_paper', 'reference', 'other')),
  term_id UUID REFERENCES terms(id) ON DELETE SET NULL,
  is_published BOOLEAN DEFAULT false,
  published_at TIMESTAMP WITH TIME ZONE,
  download_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.course_materials ENABLE ROW LEVEL SECURITY;

-- RLS Policies for course_materials table
CREATE POLICY "Teachers can manage materials for their courses"
  ON public.course_materials
  FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid()) AND
    (has_role(auth.uid(), 'teacher') OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal') OR has_role(auth.uid(), 'hod'))
  );

CREATE POLICY "Students can view published materials for their classes"
  ON public.course_materials
  FOR SELECT
  USING (
    is_published = true AND
    class_section_id IN (
      SELECT class_section_id FROM enrollments 
      WHERE student_id IN (
        SELECT id FROM students WHERE profile_id = auth.uid()
      )
    )
  );

-- Storage policies for course-materials bucket
CREATE POLICY "Teachers can upload course materials"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'course-materials' AND
    (SELECT has_role(auth.uid(), 'teacher') OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal') OR has_role(auth.uid(), 'hod'))
  );

CREATE POLICY "Teachers can update their course materials"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'course-materials' AND
    (SELECT has_role(auth.uid(), 'teacher') OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal') OR has_role(auth.uid(), 'hod'))
  );

CREATE POLICY "Teachers can delete their course materials"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'course-materials' AND
    (SELECT has_role(auth.uid(), 'teacher') OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal') OR has_role(auth.uid(), 'hod'))
  );

CREATE POLICY "Students can download published materials"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'course-materials' AND
    name IN (
      SELECT file_path FROM course_materials 
      WHERE is_published = true AND
      class_section_id IN (
        SELECT class_section_id FROM enrollments 
        WHERE student_id IN (
          SELECT id FROM students WHERE profile_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "Teachers can view all course materials"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'course-materials' AND
    (SELECT has_role(auth.uid(), 'teacher') OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal') OR has_role(auth.uid(), 'hod'))
  );

-- Trigger for updated_at
CREATE TRIGGER update_course_materials_updated_at
  BEFORE UPDATE ON public.course_materials
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Index for performance
CREATE INDEX idx_course_materials_tenant ON course_materials(tenant_id);
CREATE INDEX idx_course_materials_course ON course_materials(course_id);
CREATE INDEX idx_course_materials_class ON course_materials(class_section_id);
CREATE INDEX idx_course_materials_published ON course_materials(is_published, published_at);