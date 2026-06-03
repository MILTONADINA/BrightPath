-- Migration: Drop remaining duplicate policies for manually-defined tables
-- Issue: These tables have BOTH original policies (e.g. academic_years_insert) 
--        AND tenant policies (academic_years_tenant_insert) created by the fix migration
-- Solution: Drop the original policies, keep only the tenant-prefixed ones

-- Tables that were manually defined in 20260117000008_comprehensive_rls.sql
-- and now have duplicate policies

-- ACADEMIC_YEARS
DROP POLICY IF EXISTS academic_years_insert ON public.academic_years;
DROP POLICY IF EXISTS academic_years_update ON public.academic_years;
DROP POLICY IF EXISTS academic_years_delete ON public.academic_years;

-- TERMS
DROP POLICY IF EXISTS terms_insert ON public.terms;
DROP POLICY IF EXISTS terms_update ON public.terms;
DROP POLICY IF EXISTS terms_delete ON public.terms;

-- CLASSES
DROP POLICY IF EXISTS classes_insert ON public.classes;
DROP POLICY IF EXISTS classes_update ON public.classes;
DROP POLICY IF EXISTS classes_delete ON public.classes;

-- COURSES
DROP POLICY IF EXISTS courses_insert ON public.courses;
DROP POLICY IF EXISTS courses_update ON public.courses;
DROP POLICY IF EXISTS courses_delete ON public.courses;

-- SUBJECTS
DROP POLICY IF EXISTS subjects_insert ON public.subjects;
DROP POLICY IF EXISTS subjects_update ON public.subjects;
DROP POLICY IF EXISTS subjects_delete ON public.subjects;

-- ASSESSMENTS
DROP POLICY IF EXISTS assessments_insert ON public.assessments;
DROP POLICY IF EXISTS assessments_update ON public.assessments;
DROP POLICY IF EXISTS assessments_delete ON public.assessments;

-- GRADES
DROP POLICY IF EXISTS grades_insert ON public.grades;
DROP POLICY IF EXISTS grades_update ON public.grades;
DROP POLICY IF EXISTS grades_delete ON public.grades;

-- ATTENDANCE
DROP POLICY IF EXISTS attendance_insert ON public.attendance;
DROP POLICY IF EXISTS attendance_update ON public.attendance;
DROP POLICY IF EXISTS attendance_delete ON public.attendance;

-- INVOICES
DROP POLICY IF EXISTS invoices_insert ON public.invoices;
DROP POLICY IF EXISTS invoices_update ON public.invoices;
DROP POLICY IF EXISTS invoices_delete ON public.invoices;

-- PAYMENTS
DROP POLICY IF EXISTS payments_insert ON public.payments;
DROP POLICY IF EXISTS payments_update ON public.payments;
DROP POLICY IF EXISTS payments_delete ON public.payments;

-- FEE_STRUCTURES
DROP POLICY IF EXISTS fee_structures_insert ON public.fee_structures;
DROP POLICY IF EXISTS fee_structures_update ON public.fee_structures;
DROP POLICY IF EXISTS fee_structures_delete ON public.fee_structures;

-- MESSAGES
DROP POLICY IF EXISTS messages_insert ON public.messages;
DROP POLICY IF EXISTS messages_update ON public.messages;
DROP POLICY IF EXISTS messages_delete ON public.messages;

-- NOTIFICATIONS
DROP POLICY IF EXISTS notifications_insert ON public.notifications;
DROP POLICY IF EXISTS notifications_update ON public.notifications;
DROP POLICY IF EXISTS notifications_delete ON public.notifications;

-- ONBOARDING_STATE (has tenant policies from dynamic block)
DROP POLICY IF EXISTS onboarding_state_insert ON public.onboarding_state;
DROP POLICY IF EXISTS onboarding_state_update ON public.onboarding_state;
DROP POLICY IF EXISTS onboarding_state_select ON public.onboarding_state;

-- PAYMENTS (already covered above)

-- SUBJECTS (already covered above)

-- TERMS (already covered above)
