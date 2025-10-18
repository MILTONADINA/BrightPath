-- Multi-Department Staff Support & Role Clarification

-- 1. Create staff_departments junction table for many-to-many relationship
CREATE TABLE IF NOT EXISTS public.staff_departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  is_primary BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(staff_id, department_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_staff_departments_staff_id ON public.staff_departments(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_departments_department_id ON public.staff_departments(department_id);

-- 2. Migrate existing department data from staff table
INSERT INTO public.staff_departments (staff_id, department_id, is_primary)
SELECT 
  s.id,
  d.id,
  true
FROM public.staff s
INNER JOIN public.departments d ON d.name = s.department
WHERE s.department IS NOT NULL
ON CONFLICT (staff_id, department_id) DO NOTHING;

-- 3. Remove old department column from staff table
ALTER TABLE public.staff DROP COLUMN IF EXISTS department;

-- 4. Add role description table for clarity
CREATE TABLE IF NOT EXISTS public.role_descriptions (
  role TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  description TEXT NOT NULL,
  hierarchy_level INTEGER NOT NULL,
  permissions JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Insert role definitions based on USER_ROLES_GUIDE.md
INSERT INTO public.role_descriptions (role, display_name, description, hierarchy_level, permissions) VALUES
  ('platform_admin', 'Platform Admin (Vendor)', 'System-wide administration and tenant management', 11, 
   '["manage_all_tenants", "approve_principal_transfers", "view_all_tenant_requests", "system_admin"]'::jsonb),
  ('owner', 'Owner (Tenant Owner)', 'Organization or school group owner', 10,
   '["manage_tenants", "view_tenant_settings", "request_principal_transfer", "manage_system_settings"]'::jsonb),
  ('admin', 'School Administrator', 'School-level IT administrator', 9,
   '["manage_schools", "manage_academic_years", "manage_programs", "manage_students", "manage_staff", "manage_system_settings", "manage_notification_settings"]'::jsonb),
  ('principal', 'Principal', 'School principal or headmaster', 8,
   '["view_schools", "manage_academic_years", "manage_programs", "view_students", "release_grades", "view_analytics", "send_communications"]'::jsonb),
  ('exam_officer', 'Exam Officer', 'Academic assessment coordinator', 7,
   '["manage_assessments", "verify_grades_exam", "view_grades", "view_students", "view_academic_setup", "view_analytics"]'::jsonb),
  ('hod', 'Head of Department', 'Department head for specific subjects', 7,
   '["verify_grades_hod", "manage_department_data", "view_staff", "view_grades", "view_academic_setup", "department_communications"]'::jsonb),
  ('finance', 'Finance Officer', 'School finance and accounting staff', 6,
   '["manage_fee_profiles", "create_invoices", "record_payments", "view_financial_data", "view_students"]'::jsonb),
  ('teacher', 'Teacher', 'Classroom instructor', 5,
   '["mark_attendance", "enter_grades", "create_assessments", "manage_courses", "view_students", "view_timetable", "send_communications", "view_limited_analytics"]'::jsonb),
  ('parent', 'Parent/Guardian', 'Student parent or legal guardian', 3,
   '["view_own_student_data", "view_own_grades", "view_own_attendance", "view_own_fees", "view_communications", "limited_communication"]'::jsonb),
  ('student', 'Student', 'Enrolled student', 2,
   '["view_own_student_data", "view_own_grades", "view_own_attendance", "view_own_fees", "view_timetable", "view_communications"]'::jsonb)
ON CONFLICT (role) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  description = EXCLUDED.description,
  hierarchy_level = EXCLUDED.hierarchy_level,
  permissions = EXCLUDED.permissions;

-- 5. Enable RLS on new tables
ALTER TABLE public.staff_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_descriptions ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies for staff_departments
CREATE POLICY "Staff view their own department assignments"
  ON public.staff_departments FOR SELECT
  USING (
    staff_id IN (
      SELECT id FROM public.staff WHERE profile_id = auth.uid()
    )
  );

CREATE POLICY "Admins manage staff department assignments"
  ON public.staff_departments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.staff s
      INNER JOIN public.profiles p ON p.id = s.profile_id
      WHERE s.id = staff_departments.staff_id
        AND p.tenant_id = get_user_tenant(auth.uid())
        AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal'))
    )
  );

-- 7. RLS Policies for role_descriptions (public read)
CREATE POLICY "Everyone can view role descriptions"
  ON public.role_descriptions FOR SELECT
  USING (true);

CREATE POLICY "Only platform admins can manage role descriptions"
  ON public.role_descriptions FOR ALL
  USING (has_role(auth.uid(), 'platform_admin'));

-- 8. Create helper function to get staff departments
CREATE OR REPLACE FUNCTION public.get_staff_departments(p_staff_id UUID)
RETURNS TABLE(
  department_id UUID,
  department_name TEXT,
  department_code TEXT,
  is_primary BOOLEAN
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    d.id,
    d.name,
    d.code,
    sd.is_primary
  FROM public.staff_departments sd
  INNER JOIN public.departments d ON d.id = sd.department_id
  WHERE sd.staff_id = p_staff_id
  ORDER BY sd.is_primary DESC, d.name;
$$;

-- 9. Create helper function to check if user has role in specific department
CREATE OR REPLACE FUNCTION public.has_role_in_department(
  p_user_id UUID,
  p_role TEXT,
  p_department_id UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.user_roles ur
    INNER JOIN public.staff s ON s.profile_id = ur.user_id
    INNER JOIN public.staff_departments sd ON sd.staff_id = s.id
    WHERE ur.user_id = p_user_id
      AND ur.role = p_role::app_role
      AND sd.department_id = p_department_id
  );
$$;