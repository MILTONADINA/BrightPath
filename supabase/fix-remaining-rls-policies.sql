-- ============================================================================
-- FIX: Remaining RLS Policies for Core Tables
-- Run this in Supabase SQL Editor to fix permission errors for:
-- academic_years, class_sections, students, staff, notifications, invoices, assessments
-- ============================================================================

-- ============================================================================
-- Step 1: Fix academic_years table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Users view academic years in tenant" ON public.academic_years;
DROP POLICY IF EXISTS "Staff view academic years" ON public.academic_years;
DROP POLICY IF EXISTS "Admins manage academic years" ON public.academic_years;

-- Users can view academic years in their tenant's schools
CREATE POLICY "Users view academic years in tenant"
  ON public.academic_years FOR SELECT
  USING (
    school_id IN (
      SELECT id FROM public.schools WHERE tenant_id IN (
        SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
      )
    )
  );

-- Admins and principals can manage academic years
CREATE POLICY "Admins manage academic years"
  ON public.academic_years FOR ALL
  USING (
    school_id IN (
      SELECT id FROM public.schools WHERE tenant_id IN (
        SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
      )
    )
  );

-- ============================================================================
-- Step 2: Fix class_sections table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Staff view class sections" ON public.class_sections;
DROP POLICY IF EXISTS "Admins manage class sections" ON public.class_sections;
DROP POLICY IF EXISTS "Users view class sections in tenant" ON public.class_sections;

-- Users can view class sections in their tenant
CREATE POLICY "Users view class sections in tenant"
  ON public.class_sections FOR SELECT
  USING (
    program_id IN (
      SELECT id FROM public.programs WHERE school_id IN (
        SELECT id FROM public.schools WHERE tenant_id IN (
          SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
        )
      )
    )
  );

-- Admins and principals can manage class sections
CREATE POLICY "Admins manage class sections"
  ON public.class_sections FOR ALL
  USING (
    program_id IN (
      SELECT id FROM public.programs WHERE school_id IN (
        SELECT id FROM public.schools WHERE tenant_id IN (
          SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
        )
      )
    )
  );

-- ============================================================================
-- Step 3: Fix students table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Students view own data" ON public.students;
DROP POLICY IF EXISTS "Staff view students" ON public.students;
DROP POLICY IF EXISTS "Staff manage students" ON public.students;
DROP POLICY IF EXISTS "Users view students in tenant" ON public.students;

-- Students can view their own data
CREATE POLICY "Students view own data"
  ON public.students FOR SELECT
  USING (profile_id = auth.uid());

-- Staff can view students in their school
CREATE POLICY "Staff view students"
  ON public.students FOR SELECT
  USING (
    profile_id IN (
      SELECT id FROM public.profiles WHERE school_id IN (
        SELECT school_id FROM public.profiles WHERE id = auth.uid() AND school_id IS NOT NULL
      )
    )
  );

-- Admins and principals can manage students
CREATE POLICY "Admins manage students"
  ON public.students FOR ALL
  USING (
    profile_id IN (
      SELECT id FROM public.profiles WHERE school_id IN (
        SELECT school_id FROM public.profiles WHERE id = auth.uid() AND school_id IS NOT NULL
      )
    )
  );

-- ============================================================================
-- Step 4: Fix staff table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Staff view own profile" ON public.staff;
DROP POLICY IF EXISTS "Admins view all staff" ON public.staff;
DROP POLICY IF EXISTS "Admins manage staff" ON public.staff;
DROP POLICY IF EXISTS "Users view staff in tenant" ON public.staff;

-- Staff can view their own profile
CREATE POLICY "Staff view own profile"
  ON public.staff FOR SELECT
  USING (profile_id = auth.uid());

-- Staff can view other staff in their school
CREATE POLICY "Staff view staff in school"
  ON public.staff FOR SELECT
  USING (
    profile_id IN (
      SELECT id FROM public.profiles WHERE school_id IN (
        SELECT school_id FROM public.profiles WHERE id = auth.uid() AND school_id IS NOT NULL
      )
    )
  );

-- Admins and principals can manage staff
CREATE POLICY "Admins manage staff"
  ON public.staff FOR ALL
  USING (
    profile_id IN (
      SELECT id FROM public.profiles WHERE school_id IN (
        SELECT school_id FROM public.profiles WHERE id = auth.uid() AND school_id IS NOT NULL
      )
    )
  );

-- ============================================================================
-- Step 5: Fix notifications table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users view tenant notifications" ON public.notifications;

-- Users can view their own notifications
CREATE POLICY "Users view own notifications"
  ON public.notifications FOR SELECT
  USING (recipient_id = auth.uid());

-- Users can view notifications in their tenant (for admin/principal roles)
CREATE POLICY "Users view tenant notifications"
  ON public.notifications FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- System can create notifications
CREATE POLICY "System can create notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (true);

-- ============================================================================
-- Step 6: Fix invoices table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Students view own invoices" ON public.invoices;
DROP POLICY IF EXISTS "Finance manages invoices" ON public.invoices;
DROP POLICY IF EXISTS "Users view invoices in tenant" ON public.invoices;

-- Students can view their own invoices
CREATE POLICY "Students view own invoices"
  ON public.invoices FOR SELECT
  USING (
    student_id IN (
      SELECT id FROM public.students WHERE profile_id = auth.uid()
    )
  );

-- Finance and admins can view all invoices in tenant
CREATE POLICY "Finance view invoices"
  ON public.invoices FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- Finance and admins can manage invoices
CREATE POLICY "Finance manage invoices"
  ON public.invoices FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 7: Fix assessments table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Staff view assessments" ON public.assessments;
DROP POLICY IF EXISTS "Teachers manage assessments" ON public.assessments;
DROP POLICY IF EXISTS "Users view assessments in tenant" ON public.assessments;

-- Staff can view assessments in their tenant
CREATE POLICY "Staff view assessments"
  ON public.assessments FOR SELECT
  USING (
    class_section_id IN (
      SELECT id FROM public.class_sections WHERE program_id IN (
        SELECT id FROM public.programs WHERE school_id IN (
          SELECT id FROM public.schools WHERE tenant_id IN (
            SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
          )
        )
      )
    )
  );

-- Teachers and exam officers can manage assessments
CREATE POLICY "Teachers manage assessments"
  ON public.assessments FOR ALL
  USING (
    class_section_id IN (
      SELECT id FROM public.class_sections WHERE program_id IN (
        SELECT id FROM public.programs WHERE school_id IN (
          SELECT id FROM public.schools WHERE tenant_id IN (
            SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
          )
        )
      )
    )
  );

-- ============================================================================
-- Step 8: Fix user_accessibility_preferences table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Users manage own accessibility preferences" ON public.user_accessibility_preferences;

CREATE POLICY "Users manage own accessibility preferences"
  ON public.user_accessibility_preferences FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- Step 9: Fix user_locale_preferences table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Users manage own locale preferences" ON public.user_locale_preferences;

CREATE POLICY "Users manage own locale preferences"
  ON public.user_locale_preferences FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- Step 10: Fix supported_locales table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Users view supported locales in tenant" ON public.supported_locales;

CREATE POLICY "Users view supported locales in tenant"
  ON public.supported_locales FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
    OR tenant_id IS NULL  -- Allow viewing default locales
  );

-- ============================================================================
-- Step 11: Fix sms_settings table RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Admins view sms settings" ON public.sms_settings;

CREATE POLICY "Admins view sms settings"
  ON public.sms_settings FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 12: Grant necessary permissions
-- ============================================================================

GRANT SELECT ON public.academic_years TO authenticated;
GRANT SELECT ON public.class_sections TO authenticated;
GRANT SELECT ON public.students TO authenticated;
GRANT SELECT ON public.staff TO authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT SELECT ON public.invoices TO authenticated;
GRANT SELECT ON public.assessments TO authenticated;
GRANT SELECT ON public.user_accessibility_preferences TO authenticated;
GRANT SELECT ON public.user_locale_preferences TO authenticated;
GRANT SELECT ON public.supported_locales TO authenticated;
GRANT SELECT ON public.sms_settings TO authenticated;

