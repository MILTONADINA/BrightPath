-- Migration: Add CHECK constraint for valid roles on user_roles table
-- Created: 2026-01-07
-- Purpose: Enforce only valid role values can be stored in user_roles.role

-- Step 1: First, normalize any legacy role names to canonical forms
UPDATE public.user_roles SET role = 'admin' WHERE role = 'school_admin';
UPDATE public.user_roles SET role = 'owner' WHERE role = 'school_owner';
UPDATE public.user_roles SET role = 'finance' WHERE role = 'finance_officer';
UPDATE public.user_roles SET role = 'finance' WHERE role = 'accountant';
UPDATE public.user_roles SET role = 'hod' WHERE role = 'head_of_department';
UPDATE public.user_roles SET role = 'platform_admin' WHERE role = 'super_admin';
UPDATE public.user_roles SET role = 'principal' WHERE role IN ('headmaster', 'headmistress', 'head_teacher');

-- Step 2: Add CHECK constraint for valid roles
-- This list includes ALL roles from app-roles.ts
ALTER TABLE public.user_roles
DROP CONSTRAINT IF EXISTS valid_app_role;

ALTER TABLE public.user_roles
ADD CONSTRAINT valid_app_role CHECK (
  role IN (
    -- Platform Roles
    'vendor',
    'platform_admin',
    
    -- Governance Roles
    'owner',
    'school_owner',
    'org_admin',
    
    -- Secondary School Leadership
    'principal',
    'deputy_principal',
    'deputy_academics',
    'director_of_studies',
    'senior_master',
    
    -- University Leadership
    'vice_chancellor',
    'deputy_vice_chancellor',
    'registrar',
    'university_bursar',
    'dean',
    'associate_dean',
    
    -- TVET Leadership
    'tvet_principal',
    'tvet_deputy',
    'tvet_registrar',
    
    -- Department Management
    'hod',
    'hod_tvet',
    'department_chair',
    'program_coordinator',
    'games_master',
    'discipline_master',
    'industrial_liaison',
    'attachment_coordinator',
    
    -- Administrative Staff
    'admin',
    'school_admin',
    'bursar',
    'finance',
    'exam_officer',
    
    -- Teaching Staff
    'class_teacher',
    'teacher',
    
    -- University Academic Staff
    'professor',
    'associate_professor',
    'senior_lecturer',
    'lecturer',
    'assistant_lecturer',
    'tutorial_assistant',
    'academic_advisor',
    'research_assistant',
    
    -- TVET Instructional Staff
    'chief_instructor',
    'instructor',
    'workshop_supervisor',
    'technician',
    
    -- Support Staff
    'librarian',
    'lab_technician',
    'nurse',
    'counselor',
    'matron',
    'patron',
    'warden',
    'security',
    'driver',
    'store_keeper',
    'cook',
    'cleaner',
    
    -- End Users
    'parent',
    'student'
  )
);

-- Step 3: Create index for faster role lookups
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles(role);

-- Step 4: Add comment for documentation
COMMENT ON CONSTRAINT valid_app_role ON public.user_roles IS 
  'Enforces only valid application roles can be stored. See backend/src/auth/app-roles.ts for canonical list.';
