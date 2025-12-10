-- =====================================================
-- Storage Buckets for Assignments and Submissions
-- =====================================================
-- This migration creates storage buckets for file uploads

-- Create assignments bucket (for teacher-uploaded materials)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'assignments',
  'assignments',
  false,
  52428800, -- 50MB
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
    'text/plain',
    'text/csv',
    'application/zip'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Create submissions bucket (for student uploads)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'submissions',
  'submissions',
  false,
  52428800, -- 50MB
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
    'text/plain',
    'text/csv',
    'application/zip'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- Storage RLS Policies for Assignments Bucket
-- =====================================================

-- Allow authenticated users to read assignment files (if they have access to the assignment)
CREATE POLICY "assignment_files_select" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'assignments' AND
  EXISTS (
    SELECT 1 FROM public.assignment_files af
    JOIN public.assignments a ON af.assignment_id = a.id
    WHERE af.storage_path = name
    AND (
      -- Teacher/admin access
      a.tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid())
      OR
      -- Student access (if assignment is published and they're in the class)
      (
        a.status = 'published' AND
        EXISTS (
          SELECT 1 FROM public.enrollments e
          JOIN public.students s ON e.student_id = s.id
          WHERE s.profile_id = auth.uid()
          AND e.class_section_id = a.class_section_id
          AND e.status = 'active'
        )
      )
    )
  )
);

-- Allow teachers to upload assignment files
CREATE POLICY "assignment_files_insert" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'assignments' AND
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
    AND ur.role IN ('teacher', 'hod', 'principal', 'admin', 'school_admin', 'exam_officer')
  )
);

-- Allow teachers to delete their own assignment files
CREATE POLICY "assignment_files_delete" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'assignments' AND
  EXISTS (
    SELECT 1 FROM public.assignment_files af
    JOIN public.assignments a ON af.assignment_id = a.id
    WHERE af.storage_path = name
    AND a.created_by = auth.uid()
  )
);

-- =====================================================
-- Storage RLS Policies for Submissions Bucket
-- =====================================================

-- Allow users to read submission files they have access to
CREATE POLICY "submission_files_select" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'submissions' AND
  EXISTS (
    SELECT 1 FROM public.submission_files sf
    JOIN public.assignment_submissions sub ON sf.submission_id = sub.id
    JOIN public.students s ON sub.student_id = s.id
    JOIN public.assignments a ON sub.assignment_id = a.id
    WHERE sf.storage_path = name
    AND (
      -- Student can view their own submissions
      s.profile_id = auth.uid()
      OR
      -- Teacher can view submissions for their assignments
      a.created_by = auth.uid()
      OR
      -- Admin access
      EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
        AND ur.role IN ('hod', 'principal', 'admin', 'school_admin', 'exam_officer')
        AND ur.tenant_id = sub.tenant_id
      )
    )
  )
);

-- Allow students to upload submission files
CREATE POLICY "submission_files_insert" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'submissions' AND
  EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.profile_id = auth.uid()
  )
);

-- Allow students to delete their own ungraded submission files
CREATE POLICY "submission_files_delete" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'submissions' AND
  EXISTS (
    SELECT 1 FROM public.submission_files sf
    JOIN public.assignment_submissions sub ON sf.submission_id = sub.id
    JOIN public.students s ON sub.student_id = s.id
    WHERE sf.storage_path = name
    AND s.profile_id = auth.uid()
    AND sub.status NOT IN ('graded', 'returned')
  )
);
