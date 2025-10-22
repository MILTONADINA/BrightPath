-- Fix CRITICAL tenant isolation issues across all tables
-- This migration ensures complete data isolation between schools

-- =============================================================================
-- 1. FIX STUDENTS TABLE - Add proper tenant filtering via profiles
-- =============================================================================

DROP POLICY IF EXISTS "Staff view students" ON public.students;
DROP POLICY IF EXISTS "Staff manage students" ON public.students;

-- Students must be filtered by tenant through profiles
CREATE POLICY "Staff view students in their tenant" 
ON public.students 
FOR SELECT 
USING (
  profile_id IN (
    SELECT id FROM public.profiles 
    WHERE tenant_id = get_user_tenant(auth.uid())
  )
  AND (
    has_role(auth.uid(), 'teacher'::app_role) 
    OR has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'principal'::app_role)
  )
);

CREATE POLICY "Admins manage students in their tenant" 
ON public.students 
FOR ALL 
USING (
  profile_id IN (
    SELECT id FROM public.profiles 
    WHERE tenant_id = get_user_tenant(auth.uid())
  )
  AND (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'principal'::app_role)
  )
);

-- =============================================================================
-- 2. FIX ATTENDANCE_RECORDS - Add tenant_id column and proper isolation
-- =============================================================================

-- Add tenant_id to attendance_records if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'attendance_records' AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE public.attendance_records ADD COLUMN tenant_id UUID;
    
    -- Populate tenant_id from student's profile
    UPDATE public.attendance_records ar
    SET tenant_id = (
      SELECT p.tenant_id 
      FROM public.students s
      JOIN public.profiles p ON s.profile_id = p.id
      WHERE s.id = ar.student_id
    );
    
    -- Make it NOT NULL after populating
    ALTER TABLE public.attendance_records ALTER COLUMN tenant_id SET NOT NULL;
    
    -- Add foreign key
    ALTER TABLE public.attendance_records 
    ADD CONSTRAINT attendance_records_tenant_id_fkey 
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
    
    -- Add index for performance
    CREATE INDEX idx_attendance_records_tenant ON public.attendance_records(tenant_id);
  END IF;
END $$;

-- Update RLS policies for attendance_records
DROP POLICY IF EXISTS "Staff view attendance records" ON public.attendance_records;
DROP POLICY IF EXISTS "Teachers manage attendance records" ON public.attendance_records;

CREATE POLICY "Staff view attendance in their tenant" 
ON public.attendance_records 
FOR SELECT 
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (
    has_role(auth.uid(), 'teacher'::app_role) 
    OR has_role(auth.uid(), 'admin'::app_role)
  )
);

CREATE POLICY "Teachers manage attendance in their tenant" 
ON public.attendance_records 
FOR ALL 
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (
    has_role(auth.uid(), 'teacher'::app_role) 
    OR has_role(auth.uid(), 'admin'::app_role)
  )
);

-- =============================================================================
-- 3. FIX ENROLLMENTS - Add tenant_id column and proper isolation
-- =============================================================================

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'enrollments' AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE public.enrollments ADD COLUMN tenant_id UUID;
    
    -- Populate tenant_id from student's profile
    UPDATE public.enrollments e
    SET tenant_id = (
      SELECT p.tenant_id 
      FROM public.students s
      JOIN public.profiles p ON s.profile_id = p.id
      WHERE s.id = e.student_id
    );
    
    ALTER TABLE public.enrollments ALTER COLUMN tenant_id SET NOT NULL;
    
    ALTER TABLE public.enrollments 
    ADD CONSTRAINT enrollments_tenant_id_fkey 
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
    
    CREATE INDEX idx_enrollments_tenant ON public.enrollments(tenant_id);
  END IF;
END $$;

-- Update RLS policies for enrollments
DROP POLICY IF EXISTS "Staff view enrollments" ON public.enrollments;
DROP POLICY IF EXISTS "Admins manage enrollments" ON public.enrollments;

CREATE POLICY "Staff view enrollments in their tenant" 
ON public.enrollments 
FOR SELECT 
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (
    has_role(auth.uid(), 'teacher'::app_role) 
    OR has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'principal'::app_role)
  )
);

CREATE POLICY "Admins manage enrollments in their tenant" 
ON public.enrollments 
FOR ALL 
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'principal'::app_role)
  )
);

-- =============================================================================
-- 4. FIX GRADES - Add tenant_id column and proper isolation
-- =============================================================================

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'grades' AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE public.grades ADD COLUMN tenant_id UUID;
    
    -- Populate tenant_id from student's profile
    UPDATE public.grades g
    SET tenant_id = (
      SELECT p.tenant_id 
      FROM public.students s
      JOIN public.profiles p ON s.profile_id = p.id
      WHERE s.id = g.student_id
    );
    
    ALTER TABLE public.grades ALTER COLUMN tenant_id SET NOT NULL;
    
    ALTER TABLE public.grades 
    ADD CONSTRAINT grades_tenant_id_fkey 
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
    
    CREATE INDEX idx_grades_tenant ON public.grades(tenant_id);
  END IF;
END $$;

-- Update RLS policies for grades
DROP POLICY IF EXISTS "Staff view grades" ON public.grades;
DROP POLICY IF EXISTS "Teachers manage grades" ON public.grades;

CREATE POLICY "Staff view grades in their tenant" 
ON public.grades 
FOR SELECT 
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (
    has_role(auth.uid(), 'teacher'::app_role) 
    OR has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'principal'::app_role)
    OR has_role(auth.uid(), 'exam_officer'::app_role)
  )
);

CREATE POLICY "Teachers manage grades in their tenant" 
ON public.grades 
FOR ALL 
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (
    has_role(auth.uid(), 'teacher'::app_role) 
    OR has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'exam_officer'::app_role)
  )
);

-- =============================================================================
-- 5. FIX ATTENDANCE_SESSIONS - Add tenant filtering
-- =============================================================================

DROP POLICY IF EXISTS "Staff view attendance sessions" ON public.attendance_sessions;
DROP POLICY IF EXISTS "Teachers manage attendance sessions" ON public.attendance_sessions;

CREATE POLICY "Staff view attendance sessions in their tenant" 
ON public.attendance_sessions 
FOR SELECT 
USING (
  class_section_id IN (
    SELECT cs.id 
    FROM public.class_sections cs
    JOIN public.programs p ON cs.program_id = p.id
    JOIN public.schools s ON p.school_id = s.id
    WHERE s.tenant_id = get_user_tenant(auth.uid())
  )
  AND (
    has_role(auth.uid(), 'teacher'::app_role) 
    OR has_role(auth.uid(), 'admin'::app_role)
  )
);

CREATE POLICY "Teachers manage attendance sessions in their tenant" 
ON public.attendance_sessions 
FOR ALL 
USING (
  class_section_id IN (
    SELECT cs.id 
    FROM public.class_sections cs
    JOIN public.programs p ON cs.program_id = p.id
    JOIN public.schools s ON p.school_id = s.id
    WHERE s.tenant_id = get_user_tenant(auth.uid())
  )
  AND (
    has_role(auth.uid(), 'teacher'::app_role) 
    OR has_role(auth.uid(), 'admin'::app_role)
  )
);

-- =============================================================================
-- 6. FIX USER_INVITATIONS_V2 - Remove public access to PII
-- =============================================================================

DROP POLICY IF EXISTS "Anyone can view invitation by valid token" ON public.user_invitations_v2;

-- Users can only view their own invitation by token (when accepting)
CREATE POLICY "Users view own invitation by token" 
ON public.user_invitations_v2 
FOR SELECT 
USING (
  status = 'pending'
  AND expires_at > now()
  AND (
    -- User viewing their own invitation
    email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR
    -- Admins in same tenant viewing invitations
    (
      tenant_id = get_user_tenant(auth.uid())
      AND (
        has_role(auth.uid(), 'admin'::app_role) 
        OR has_role(auth.uid(), 'principal'::app_role) 
        OR has_role(auth.uid(), 'owner'::app_role)
      )
    )
  )
);

-- =============================================================================
-- 7. CREATE TRIGGER TO AUTO-POPULATE tenant_id ON NEW RECORDS
-- =============================================================================

-- Function to auto-populate tenant_id for attendance_records
CREATE OR REPLACE FUNCTION public.set_attendance_record_tenant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.tenant_id IS NULL THEN
    SELECT p.tenant_id INTO NEW.tenant_id
    FROM students s
    JOIN profiles p ON s.profile_id = p.id
    WHERE s.id = NEW.student_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_attendance_record_tenant_trigger ON public.attendance_records;
CREATE TRIGGER set_attendance_record_tenant_trigger
  BEFORE INSERT ON public.attendance_records
  FOR EACH ROW
  EXECUTE FUNCTION public.set_attendance_record_tenant();

-- Function to auto-populate tenant_id for enrollments
CREATE OR REPLACE FUNCTION public.set_enrollment_tenant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.tenant_id IS NULL THEN
    SELECT p.tenant_id INTO NEW.tenant_id
    FROM students s
    JOIN profiles p ON s.profile_id = p.id
    WHERE s.id = NEW.student_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_enrollment_tenant_trigger ON public.enrollments;
CREATE TRIGGER set_enrollment_tenant_trigger
  BEFORE INSERT ON public.enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_enrollment_tenant();

-- Function to auto-populate tenant_id for grades
CREATE OR REPLACE FUNCTION public.set_grade_tenant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.tenant_id IS NULL THEN
    SELECT p.tenant_id INTO NEW.tenant_id
    FROM students s
    JOIN profiles p ON s.profile_id = p.id
    WHERE s.id = NEW.student_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_grade_tenant_trigger ON public.grades;
CREATE TRIGGER set_grade_tenant_trigger
  BEFORE INSERT ON public.grades
  FOR EACH ROW
  EXECUTE FUNCTION public.set_grade_tenant();