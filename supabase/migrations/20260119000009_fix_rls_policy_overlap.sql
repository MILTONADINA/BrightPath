-- Migration: Fix RLS Policy Overlap (remove duplicate SELECT policies)
-- Issue: Tables have both *_tenant_select (FOR SELECT) and *_tenant_modify (FOR ALL)
-- Since FOR ALL includes SELECT, both policies apply to SELECT operations
-- Fix: Replace *_tenant_modify (FOR ALL) with separate INSERT/UPDATE/DELETE policies

DO $$
DECLARE
  pol RECORD;
  tbl_name TEXT;
  pol_qual TEXT;
BEGIN
  -- Find all *_tenant_modify or *_modify policies that are FOR ALL
  FOR pol IN 
    SELECT 
      schemaname,
      tablename,
      policyname,
      qual::text as policy_qual
    FROM pg_policies 
    WHERE schemaname = 'public' 
    AND (policyname LIKE '%_tenant_modify' OR policyname LIKE '%_modify')
    AND cmd = 'ALL'
  LOOP
    tbl_name := pol.tablename;
    pol_qual := pol.policy_qual;
    
    BEGIN
      -- Drop the FOR ALL policy
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl_name);
      
      -- Create separate INSERT policy
      EXECUTE format(
        'CREATE POLICY %I_tenant_insert ON public.%I FOR INSERT WITH CHECK (%s)',
        tbl_name, tbl_name, pol_qual
      );
      
      -- Create separate UPDATE policy
      EXECUTE format(
        'CREATE POLICY %I_tenant_update ON public.%I FOR UPDATE USING (%s) WITH CHECK (%s)',
        tbl_name, tbl_name, pol_qual, pol_qual
      );
      
      -- Create separate DELETE policy
      EXECUTE format(
        'CREATE POLICY %I_tenant_delete ON public.%I FOR DELETE USING (%s)',
        tbl_name, tbl_name, pol_qual
      );
      
      RAISE NOTICE 'Fixed policies for table: %', tbl_name;
      
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Could not fix policies for table %: %', tbl_name, SQLERRM;
    END;
  END LOOP;
END $$;

-- Also fix the manually defined *_modify policies from the migration
-- These are defined with specific conditions, so we handle them individually

-- academic_years
DROP POLICY IF EXISTS academic_years_modify ON public.academic_years;
CREATE POLICY academic_years_insert ON public.academic_years FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY academic_years_update ON public.academic_years FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY academic_years_delete ON public.academic_years FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

-- terms
DROP POLICY IF EXISTS terms_modify ON public.terms;
CREATE POLICY terms_insert ON public.terms FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY terms_update ON public.terms FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY terms_delete ON public.terms FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

-- classes
DROP POLICY IF EXISTS classes_modify ON public.classes;
CREATE POLICY classes_insert ON public.classes FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY classes_update ON public.classes FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY classes_delete ON public.classes FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

-- courses
DROP POLICY IF EXISTS courses_modify ON public.courses;
CREATE POLICY courses_insert ON public.courses FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY courses_update ON public.courses FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY courses_delete ON public.courses FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

-- subjects
DROP POLICY IF EXISTS subjects_modify ON public.subjects;
CREATE POLICY subjects_insert ON public.subjects FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY subjects_update ON public.subjects FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY subjects_delete ON public.subjects FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

-- assessments
DROP POLICY IF EXISTS assessments_modify ON public.assessments;
CREATE POLICY assessments_insert ON public.assessments FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY assessments_update ON public.assessments FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id())
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY assessments_delete ON public.assessments FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id());

-- grades
DROP POLICY IF EXISTS grades_modify ON public.grades;
CREATE POLICY grades_insert ON public.grades FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY grades_update ON public.grades FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id())
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY grades_delete ON public.grades FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id());

-- attendance
DROP POLICY IF EXISTS attendance_modify ON public.attendance;
CREATE POLICY attendance_insert ON public.attendance FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY attendance_update ON public.attendance FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id())
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY attendance_delete ON public.attendance FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id());

-- invoices
DROP POLICY IF EXISTS invoices_modify ON public.invoices;
CREATE POLICY invoices_insert ON public.invoices FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY invoices_update ON public.invoices FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY invoices_delete ON public.invoices FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

-- payments
DROP POLICY IF EXISTS payments_modify ON public.payments;
CREATE POLICY payments_insert ON public.payments FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY payments_update ON public.payments FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY payments_delete ON public.payments FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

-- fee_structures
DROP POLICY IF EXISTS fee_structures_modify ON public.fee_structures;
CREATE POLICY fee_structures_insert ON public.fee_structures FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY fee_structures_update ON public.fee_structures FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());
CREATE POLICY fee_structures_delete ON public.fee_structures FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

-- messages
DROP POLICY IF EXISTS messages_modify ON public.messages;
CREATE POLICY messages_insert ON public.messages FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY messages_update ON public.messages FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id())
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY messages_delete ON public.messages FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id());

-- notifications
DROP POLICY IF EXISTS notifications_modify ON public.notifications;
CREATE POLICY notifications_insert ON public.notifications FOR INSERT 
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY notifications_update ON public.notifications FOR UPDATE 
  USING (tenant_id = public.get_user_tenant_id())
  WITH CHECK (tenant_id = public.get_user_tenant_id());
CREATE POLICY notifications_delete ON public.notifications FOR DELETE 
  USING (tenant_id = public.get_user_tenant_id());
