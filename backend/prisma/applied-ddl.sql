-- GENERATED FILE — DO NOT EDIT BY HAND.
-- Regenerate with: node scripts/vendor-applied-ddl.mjs
--
-- Verbatim concatenation of the Supabase migrations applied to production
-- through 20260726140338, excluding the baseline (already vendored at
-- backend/prisma/migrations/0_baseline/migration.sql).
--
-- Exists so the cascade drift test can re-derive the live cascade set from
-- inside the backend-only Docker mount, where supabase/migrations is absent.
-- Files: 148

-- ─── 20260117000001_bridge_clean_replay_history_divergence.sql ───
-- Forward-only bridge for repository history that diverged after deployment.
--
-- This is intentionally an out-of-order NEW migration immediately after the
-- baseline. Production already ran the original 20260207000003 migration,
-- which created auth user 498f71d5-...; the repository later neutralised that
-- applied file after the test-account incident. The still-applied 00007 file
-- assumes that user exists and otherwise aborts a clean replay on its FK.
--
-- Existing databases already have feature_flags (created by 00007), so they
-- receive only the idempotent column reconciliation below. A clean replay has
-- no feature_flags yet: it receives a narrowly targeted INSERT guard plus a
-- tagged placeholder for the historical Prisma-ledger ALTER. The current
-- cleanup migration removes both replay-only objects.
--
-- Because this version predates production's latest recorded version, its
-- eventual owner-run deployment must include older local migrations. No
-- migration-history row needs to be rewritten or fabricated.

BEGIN;

-- These columns were supplied to production by the separate Prisma ledger but
-- were absent from the canonical Supabase history. Later Supabase migrations
-- index or otherwise depend on them.
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS tenant_id uuid;
ALTER TABLE public.login_attempts
  ADD COLUMN IF NOT EXISTS tenant_id uuid;
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.credit_notes
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.fee_structures
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.student_enrollments
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);
ALTER TABLE public.grades
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);

DO $bridge$
BEGIN
  -- feature_flags is the durable proof that 20260207000007 already ran. Never
  -- install replay-only objects on such a database, regardless of whether this
  -- out-of-order migration is applied before or after the cleanup migration.
  IF to_regclass('public.feature_flags') IS NULL THEN
    IF to_regclass('public._prisma_migrations') IS NULL THEN
      CREATE TABLE public._prisma_migrations (
        id text PRIMARY KEY
      );
      COMMENT ON TABLE public._prisma_migrations IS
        'brightpath-clean-replay-placeholder-v1';
      ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;
    END IF;

    EXECUTE $function$
      CREATE OR REPLACE FUNCTION public.bp_skip_retired_test_platform_role()
      RETURNS trigger
      LANGUAGE plpgsql
      AS $body$
      BEGIN
        IF NEW.user_id = '498f71d5-4b67-4791-84f3-8b353eb882ac'::uuid
           AND NEW.role::text = 'platform_admin'
           AND NOT EXISTS (
             SELECT 1 FROM auth.users WHERE id = NEW.user_id
           ) THEN
          RETURN NULL;
        END IF;
        RETURN NEW;
      END;
      $body$
    $function$;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_trigger
      WHERE tgname = 'bp_skip_retired_test_platform_role'
        AND tgrelid = 'public.user_roles'::regclass
        AND NOT tgisinternal
    ) THEN
      CREATE TRIGGER bp_skip_retired_test_platform_role
        BEFORE INSERT ON public.user_roles
        FOR EACH ROW
        EXECUTE FUNCTION public.bp_skip_retired_test_platform_role();
    END IF;
  END IF;
END
$bridge$;

COMMIT;

-- ─── 20260117000004_consolidated_policies.sql ───
-- Consolidated Migration: RLS Policies and Schema Adjustments
-- Purpose: Apply RLS policies for contract_overrides/policy_templates (adapted to current schema) and add storage_path

-- 1. Contract Overrides Policies

ALTER TABLE "public"."contract_overrides" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Platform admins can manage contract_overrides" ON "public"."contract_overrides";
CREATE POLICY "Platform admins can manage contract_overrides"
  ON "public"."contract_overrides"
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = auth.uid()
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Tenants can read own contract_overrides" ON "public"."contract_overrides";
CREATE POLICY "Tenants can read own contract_overrides"
  ON "public"."contract_overrides"
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM "public"."users" WHERE id = auth.uid()
    )
  );

-- 2. Contract Overrides Trigger

CREATE OR REPLACE FUNCTION update_contract_overrides_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_contract_overrides_updated_at ON "public"."contract_overrides";
CREATE TRIGGER trigger_update_contract_overrides_updated_at
  BEFORE UPDATE ON "public"."contract_overrides"
  FOR EACH ROW
  EXECUTE FUNCTION update_contract_overrides_updated_at();


-- 3. Policy Templates Policies

ALTER TABLE "public"."policy_templates" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Org admins can manage policy_templates" ON "public"."policy_templates";
CREATE POLICY "Org admins can manage policy_templates"
  ON "public"."policy_templates"
  FOR ALL
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = auth.uid()
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  );

DROP POLICY IF EXISTS "Org members can read policy_templates" ON "public"."policy_templates";
CREATE POLICY "Org members can read policy_templates"
  ON "public"."policy_templates"
  FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = auth.uid()
    )
  );

-- 4. Policy Templates Trigger

CREATE OR REPLACE FUNCTION update_policy_templates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_policy_templates_updated_at ON "public"."policy_templates";
CREATE TRIGGER trigger_update_policy_templates_updated_at
  BEFORE UPDATE ON "public"."policy_templates"
  FOR EACH ROW
  EXECUTE FUNCTION update_policy_templates_updated_at();


-- 5. Course Materials Schema Update

ALTER TABLE "public"."course_materials" ADD COLUMN IF NOT EXISTS "storage_path" TEXT;

-- ─── 20260117000005_lint_fixes.sql ───
-- Migration: Fix Database Lints (Search Path, RLS Performance, Duplicate Indexes)
-- Purpose: Address security and performance warnings from Supabase Linter

-- 1. Fix: Function Search Path Mutable (Security)
-- Setting explicit search_path prevents malicious code execution via path manipulation

ALTER FUNCTION "public"."update_contract_overrides_updated_at"() SET search_path = '';
ALTER FUNCTION "public"."update_policy_templates_updated_at"() SET search_path = '';


-- 2. Fix: Duplicate Indexes (Performance)
-- Dropping redundant indexes identified by linter

DROP INDEX IF EXISTS "public"."idx_academic_programs_dept";
DROP INDEX IF EXISTS "public"."idx_visitor_logs_checkin";


-- 3. Fix: Auth RLS Initialization Plan (Performance)
-- Replacing auth.uid() with (SELECT auth.uid()) to avoid per-row re-evaluation

-- Contract Overrides Policies

DROP POLICY IF EXISTS "Platform admins can manage contract_overrides" ON "public"."contract_overrides";
CREATE POLICY "Platform admins can manage contract_overrides"
  ON "public"."contract_overrides"
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Tenants can read own contract_overrides" ON "public"."contract_overrides";
CREATE POLICY "Tenants can read own contract_overrides"
  ON "public"."contract_overrides"
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM "public"."users" WHERE id = (SELECT auth.uid())
    )
  );

-- Policy Templates Policies

DROP POLICY IF EXISTS "Org admins can manage policy_templates" ON "public"."policy_templates";
CREATE POLICY "Org admins can manage policy_templates"
  ON "public"."policy_templates"
  FOR ALL
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  );

DROP POLICY IF EXISTS "Org members can read policy_templates" ON "public"."policy_templates";
CREATE POLICY "Org members can read policy_templates"
  ON "public"."policy_templates"
  FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
  );

-- ─── 20260117000006_optimized_policies.sql ───
-- Migration: Optimize RLS Policies (Performance)
-- Purpose: Fix "Multiple Permissive Policies" by splitting FOR ALL and merging SELECT logic

-- 1. Contract Overrides

DROP POLICY IF EXISTS "Platform admins can manage contract_overrides" ON "public"."contract_overrides";
DROP POLICY IF EXISTS "Tenants can read own contract_overrides" ON "public"."contract_overrides";

-- Unified SELECT Policy (Admin OR Tenant)
CREATE POLICY "contract_overrides_select" ON "public"."contract_overrides"
  FOR SELECT
  USING (
      ( -- Admin Logic
        EXISTS (
          SELECT 1 FROM "public"."user_roles" ur
          WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role IN ('platform_admin', 'super_admin')
        )
      )
      OR
      ( -- Tenant Logic
        tenant_id IN (
          SELECT tenant_id FROM "public"."users" WHERE id = (SELECT auth.uid())
        )
      )
  );

-- Admin Write Policies
CREATE POLICY "contract_overrides_insert" ON "public"."contract_overrides"
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );

CREATE POLICY "contract_overrides_update" ON "public"."contract_overrides"
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );

CREATE POLICY "contract_overrides_delete" ON "public"."contract_overrides"
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );


-- 2. Policy Templates

DROP POLICY IF EXISTS "Org admins can manage policy_templates" ON "public"."policy_templates";
DROP POLICY IF EXISTS "Org members can read policy_templates" ON "public"."policy_templates";

-- Unified SELECT Policy (Admin OR Member)
CREATE POLICY "policy_templates_select" ON "public"."policy_templates"
  FOR SELECT
  USING (
      ( -- Admin Logic
        organization_id IN (
          SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
        )
        AND EXISTS (
          SELECT 1 FROM "public"."user_roles" ur
          WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role IN ('admin', 'super_admin', 'owner')
        )
      )
      OR
      ( -- Member Logic
        organization_id IN (
          SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
        )
      )
      -- Optimization: Since Admin logic implies Member logic (org_users check AND role check),
      -- and Member logic is just (org_users check),
      -- effectively (A AND B) OR A  === A.
      -- So simply checking "org_users" is sufficient for SELECT?
      -- YES! If admins are also in org_users, they are covered by Member logic.
      -- So we can simplify this dramatically!
  );

-- Simplified Select Policy for Policy Templates (Because "Member" covers "Admin" for Read Access)
-- Re-writing with simplification:
-- Logic: If you are in org_users (as any role), you can SELECT.
DROP POLICY IF EXISTS "policy_templates_select" ON "public"."policy_templates";
CREATE POLICY "policy_templates_select" ON "public"."policy_templates"
  FOR SELECT
  USING (
      organization_id IN (
          SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
      )
  );

-- Admin Write Policies (Strict)
CREATE POLICY "policy_templates_insert" ON "public"."policy_templates"
  FOR INSERT
  WITH CHECK (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  );

CREATE POLICY "policy_templates_update" ON "public"."policy_templates"
  FOR UPDATE
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  )
  WITH CHECK (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  );

CREATE POLICY "policy_templates_delete" ON "public"."policy_templates"
  FOR DELETE
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  );

-- ─── 20260117000007_add_fk_indexes.sql ───
CREATE INDEX IF NOT EXISTS idx_academic_advisors_tenant_id ON public.academic_advisors (tenant_id);
CREATE INDEX IF NOT EXISTS idx_activity_assessments_assessed_by ON public.activity_assessments (assessed_by);
CREATE INDEX IF NOT EXISTS idx_activity_assessments_student_id ON public.activity_assessments (student_id);
CREATE INDEX IF NOT EXISTS idx_alumni_contributions_beneficiary_student_id ON public.alumni_contributions (beneficiary_student_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_created_by ON public.api_keys (created_by);
CREATE INDEX IF NOT EXISTS idx_assessment_coverage_assessment_id ON public.assessment_coverage (assessment_id);
CREATE INDEX IF NOT EXISTS idx_assessment_coverage_tenant_id ON public.assessment_coverage (tenant_id);
CREATE INDEX IF NOT EXISTS idx_assets_assigned_to ON public.assets (assigned_to);
CREATE INDEX IF NOT EXISTS idx_assignment_files_tenant_id ON public.assignment_files (tenant_id);
CREATE INDEX IF NOT EXISTS idx_assignment_files_uploaded_by ON public.assignment_files (uploaded_by);
CREATE INDEX IF NOT EXISTS idx_assignment_reminder_rules_tenant_id ON public.assignment_reminder_rules (tenant_id);
CREATE INDEX IF NOT EXISTS idx_assignments_academic_year_id ON public.assignments (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_assignments_teacher_id ON public.assignments (teacher_id);
CREATE INDEX IF NOT EXISTS idx_assignments_tenant_id ON public.assignments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_assignments_term_id ON public.assignments (term_id);
CREATE INDEX IF NOT EXISTS idx_attendance_class_id ON public.attendance (class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_recorded_by ON public.attendance (recorded_by);
CREATE INDEX IF NOT EXISTS idx_attendance_patterns_tenant_id ON public.attendance_patterns (tenant_id);
CREATE INDEX IF NOT EXISTS idx_automation_workflows_created_by ON public.automation_workflows (created_by);
CREATE INDEX IF NOT EXISTS idx_automation_workflows_tenant_id ON public.automation_workflows (tenant_id);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_tenant_id ON public.bank_accounts (tenant_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfer_requests_approved_by ON public.bank_transfer_requests (approved_by);
CREATE INDEX IF NOT EXISTS idx_bank_transfer_requests_from_account_id ON public.bank_transfer_requests (from_account_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfer_requests_requested_by ON public.bank_transfer_requests (requested_by);
CREATE INDEX IF NOT EXISTS idx_bank_transfer_requests_tenant_id ON public.bank_transfer_requests (tenant_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfer_requests_to_account_id ON public.bank_transfer_requests (to_account_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_from_account_id ON public.bank_transfers (from_account_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_processed_by ON public.bank_transfers (processed_by);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_tenant_id ON public.bank_transfers (tenant_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_to_account_id ON public.bank_transfers (to_account_id);
CREATE INDEX IF NOT EXISTS idx_batch_operations_started_by ON public.batch_operations (started_by);
CREATE INDEX IF NOT EXISTS idx_batch_operations_tenant_id ON public.batch_operations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_billing_history_performed_by ON public.billing_history (performed_by);
CREATE INDEX IF NOT EXISTS idx_billing_history_tenant_id ON public.billing_history (tenant_id);
CREATE INDEX IF NOT EXISTS idx_boarding_allocations_academic_year_id ON public.boarding_allocations (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_boarding_allocations_house_id ON public.boarding_allocations (house_id);
CREATE INDEX IF NOT EXISTS idx_boarding_allocations_student_id ON public.boarding_allocations (student_id);
CREATE INDEX IF NOT EXISTS idx_boarding_allocations_tenant_id ON public.boarding_allocations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_boarding_houses_tenant_id ON public.boarding_houses (tenant_id);
CREATE INDEX IF NOT EXISTS idx_boarding_houses_warden_id ON public.boarding_houses (warden_id);
CREATE INDEX IF NOT EXISTS idx_book_loans_book_id ON public.book_loans (book_id);
CREATE INDEX IF NOT EXISTS idx_career_assessments_assessed_by ON public.career_assessments (assessed_by);
CREATE INDEX IF NOT EXISTS idx_career_assessments_tenant_id ON public.career_assessments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_career_exploration_activities_created_by ON public.career_exploration_activities (created_by);
CREATE INDEX IF NOT EXISTS idx_child_milestone_progress_assessed_by ON public.child_milestone_progress (assessed_by);
CREATE INDEX IF NOT EXISTS idx_child_milestone_progress_milestone_id ON public.child_milestone_progress (milestone_id);
CREATE INDEX IF NOT EXISTS idx_child_milestone_progress_tenant_id ON public.child_milestone_progress (tenant_id);
CREATE INDEX IF NOT EXISTS idx_class_subject_teachers_academic_year_id ON public.class_subject_teachers (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_class_subject_teachers_subject_id ON public.class_subject_teachers (subject_id);
CREATE INDEX IF NOT EXISTS idx_class_subject_teachers_teacher_id ON public.class_subject_teachers (teacher_id);
CREATE INDEX IF NOT EXISTS idx_class_subject_teachers_tenant_id ON public.class_subject_teachers (tenant_id);
CREATE INDEX IF NOT EXISTS idx_club_memberships_academic_year_id ON public.club_memberships (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_club_memberships_tenant_id ON public.club_memberships (tenant_id);
CREATE INDEX IF NOT EXISTS idx_communication_recipients_communication_id ON public.communication_recipients (communication_id);
CREATE INDEX IF NOT EXISTS idx_communication_recipients_recipient_id ON public.communication_recipients (recipient_id);
CREATE INDEX IF NOT EXISTS idx_communication_recipients_tenant_id ON public.communication_recipients (tenant_id);
CREATE INDEX IF NOT EXISTS idx_communications_sender_id ON public.communications (sender_id);
CREATE INDEX IF NOT EXISTS idx_contract_overrides_approved_by ON public.contract_overrides (approved_by);
CREATE INDEX IF NOT EXISTS idx_contract_overrides_staff_id ON public.contract_overrides (staff_id);
CREATE INDEX IF NOT EXISTS idx_contract_overrides_tenant_id ON public.contract_overrides (tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_reply_to_id ON public.conversation_messages (reply_to_id);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_sender_id ON public.conversation_messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_tenant_id ON public.conversation_messages (tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversation_participants_tenant_id ON public.conversation_participants (tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversation_participants_user_id ON public.conversation_participants (user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_created_by ON public.conversations (created_by);
CREATE INDEX IF NOT EXISTS idx_counseling_notes_counselor_id ON public.counseling_notes (counselor_id);
CREATE INDEX IF NOT EXISTS idx_counseling_notes_session_id ON public.counseling_notes (session_id);
CREATE INDEX IF NOT EXISTS idx_counseling_notes_student_id ON public.counseling_notes (student_id);
CREATE INDEX IF NOT EXISTS idx_counseling_notes_tenant_id ON public.counseling_notes (tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_tenant_id ON public.course_enrollments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_sections_academic_year_id ON public.course_sections (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_daily_activity_reports_created_by ON public.daily_activity_reports (created_by);
CREATE INDEX IF NOT EXISTS idx_daily_activity_reports_tenant_id ON public.daily_activity_reports (tenant_id);
CREATE INDEX IF NOT EXISTS idx_data_erasure_requests_processed_by ON public.data_erasure_requests (processed_by);
CREATE INDEX IF NOT EXISTS idx_data_erasure_requests_requested_by ON public.data_erasure_requests (requested_by);
CREATE INDEX IF NOT EXISTS idx_data_erasure_requests_tenant_id ON public.data_erasure_requests (tenant_id);
CREATE INDEX IF NOT EXISTS idx_data_erasure_requests_user_id ON public.data_erasure_requests (user_id);
CREATE INDEX IF NOT EXISTS idx_data_processing_consents_tenant_id ON public.data_processing_consents (tenant_id);
CREATE INDEX IF NOT EXISTS idx_data_processing_consents_user_id ON public.data_processing_consents (user_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_delegate_id ON public.department_delegations (delegate_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_delegator_id ON public.department_delegations (delegator_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_department_id ON public.department_delegations (department_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_tenant_id ON public.department_delegations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_developmental_milestones_organization_id ON public.developmental_milestones (organization_id);
CREATE INDEX IF NOT EXISTS idx_document_access_logs_document_id ON public.document_access_logs (document_id);
CREATE INDEX IF NOT EXISTS idx_document_access_logs_tenant_id ON public.document_access_logs (tenant_id);
CREATE INDEX IF NOT EXISTS idx_document_access_logs_user_id ON public.document_access_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_email_verification_codes_user_id ON public.email_verification_codes (user_id);
CREATE INDEX IF NOT EXISTS idx_email_whitelist_tenant_id ON public.email_whitelist (tenant_id);
CREATE INDEX IF NOT EXISTS idx_exam_prep_modules_organization_id ON public.exam_prep_modules (organization_id);
CREATE INDEX IF NOT EXISTS idx_exam_prep_modules_tenant_id ON public.exam_prep_modules (tenant_id);
CREATE INDEX IF NOT EXISTS idx_expense_approvals_approver_id ON public.expense_approvals (approver_id);
CREATE INDEX IF NOT EXISTS idx_expense_approvals_tenant_id ON public.expense_approvals (tenant_id);
CREATE INDEX IF NOT EXISTS idx_facilities_organization_id ON public.facilities (organization_id);
CREATE INDEX IF NOT EXISTS idx_fee_assignments_academic_year_id ON public.fee_assignments (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_fee_assignments_class_id ON public.fee_assignments (class_id);
CREATE INDEX IF NOT EXISTS idx_fee_assignments_fee_structure_id ON public.fee_assignments (fee_structure_id);
CREATE INDEX IF NOT EXISTS idx_fee_assignments_student_id ON public.fee_assignments (student_id);
CREATE INDEX IF NOT EXISTS idx_fee_assignments_tenant_id ON public.fee_assignments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_fee_assignments_term_id ON public.fee_assignments (term_id);
CREATE INDEX IF NOT EXISTS idx_fee_profiles_tenant_id ON public.fee_profiles (tenant_id);
CREATE INDEX IF NOT EXISTS idx_fee_reminder_logs_rule_id ON public.fee_reminder_logs (rule_id);
CREATE INDEX IF NOT EXISTS idx_fee_reminder_logs_student_id ON public.fee_reminder_logs (student_id);
CREATE INDEX IF NOT EXISTS idx_fee_reminder_logs_tenant_id ON public.fee_reminder_logs (tenant_id);
CREATE INDEX IF NOT EXISTS idx_fee_reminder_rules_tenant_id ON public.fee_reminder_rules (tenant_id);
CREATE INDEX IF NOT EXISTS idx_feeding_logs_recorded_by ON public.feeding_logs (recorded_by);
CREATE INDEX IF NOT EXISTS idx_feeding_logs_tenant_id ON public.feeding_logs (tenant_id);
CREATE INDEX IF NOT EXISTS idx_food_orders_created_by ON public.food_orders (created_by);
CREATE INDEX IF NOT EXISTS idx_food_orders_organization_id ON public.food_orders (organization_id);
CREATE INDEX IF NOT EXISTS idx_form_ranking_history_academic_year_id ON public.form_ranking_history (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_form_ranking_history_student_id ON public.form_ranking_history (student_id);
CREATE INDEX IF NOT EXISTS idx_form_ranking_history_term_id ON public.form_ranking_history (term_id);
CREATE INDEX IF NOT EXISTS idx_form_streams_academic_year_id ON public.form_streams (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_form_streams_class_teacher_id ON public.form_streams (class_teacher_id);
CREATE INDEX IF NOT EXISTS idx_form_streams_organization_id ON public.form_streams (organization_id);
CREATE INDEX IF NOT EXISTS idx_form_streams_tenant_id ON public.form_streams (tenant_id);
CREATE INDEX IF NOT EXISTS idx_fuel_logs_recorded_by ON public.fuel_logs (recorded_by);
CREATE INDEX IF NOT EXISTS idx_grade_scale_settings_tenant_id ON public.grade_scale_settings (tenant_id);
CREATE INDEX IF NOT EXISTS idx_grade_trends_academic_year_id ON public.grade_trends (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_grade_trends_subject_id ON public.grade_trends (subject_id);
CREATE INDEX IF NOT EXISTS idx_grade_trends_tenant_id ON public.grade_trends (tenant_id);
CREATE INDEX IF NOT EXISTS idx_grade_trends_term_id ON public.grade_trends (term_id);
CREATE INDEX IF NOT EXISTS idx_grading_rubrics_created_by ON public.grading_rubrics (created_by);
CREATE INDEX IF NOT EXISTS idx_grading_rubrics_tenant_id ON public.grading_rubrics (tenant_id);
CREATE INDEX IF NOT EXISTS idx_hod_assignments_tenant_id ON public.hod_assignments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_hod_assignments_user_id ON public.hod_assignments (user_id);
CREATE INDEX IF NOT EXISTS idx_homework_assignments_assigned_by ON public.homework_assignments (assigned_by);
CREATE INDEX IF NOT EXISTS idx_homework_assignments_organization_id ON public.homework_assignments (organization_id);
CREATE INDEX IF NOT EXISTS idx_homework_assignments_subject_id ON public.homework_assignments (subject_id);
CREATE INDEX IF NOT EXISTS idx_homework_submissions_graded_by ON public.homework_submissions (graded_by);
CREATE INDEX IF NOT EXISTS idx_homework_submissions_tenant_id ON public.homework_submissions (tenant_id);
CREATE INDEX IF NOT EXISTS idx_households_tenant_id ON public.households (tenant_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_logs_admin_id ON public.impersonation_logs (admin_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_logs_target_user_id ON public.impersonation_logs (target_user_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_logs_tenant_id ON public.impersonation_logs (tenant_id);
CREATE INDEX IF NOT EXISTS idx_instructor_unit_assignments_academic_year_id ON public.instructor_unit_assignments (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_it_devices_assigned_user_id ON public.it_devices (assigned_user_id);
CREATE INDEX IF NOT EXISTS idx_it_devices_organization_id ON public.it_devices (organization_id);
CREATE INDEX IF NOT EXISTS idx_it_tickets_organization_id ON public.it_tickets (organization_id);
CREATE INDEX IF NOT EXISTS idx_it_tickets_requester_id ON public.it_tickets (requester_id);
CREATE INDEX IF NOT EXISTS idx_jss_practical_assessments_class_id ON public.jss_practical_assessments (class_id);
CREATE INDEX IF NOT EXISTS idx_jss_practical_assessments_created_by ON public.jss_practical_assessments (created_by);
CREATE INDEX IF NOT EXISTS idx_jss_practical_scores_graded_by ON public.jss_practical_scores (graded_by);
CREATE INDEX IF NOT EXISTS idx_jss_practical_scores_student_id ON public.jss_practical_scores (student_id);
CREATE INDEX IF NOT EXISTS idx_kcpe_student_progress_module_id ON public.kcpe_student_progress (module_id);
CREATE INDEX IF NOT EXISTS idx_kitchen_inventory_organization_id ON public.kitchen_inventory (organization_id);
CREATE INDEX IF NOT EXISTS idx_lab_chemicals_organization_id ON public.lab_chemicals (organization_id);
CREATE INDEX IF NOT EXISTS idx_lab_equipment_organization_id ON public.lab_equipment (organization_id);
CREATE INDEX IF NOT EXISTS idx_lab_maintenance_tenant_id ON public.lab_maintenance (tenant_id);
CREATE INDEX IF NOT EXISTS idx_learning_materials_class_id ON public.learning_materials (class_id);
CREATE INDEX IF NOT EXISTS idx_learning_materials_subject_id ON public.learning_materials (subject_id);
CREATE INDEX IF NOT EXISTS idx_learning_materials_tenant_id ON public.learning_materials (tenant_id);
CREATE INDEX IF NOT EXISTS idx_learning_materials_uploaded_by ON public.learning_materials (uploaded_by);
CREATE INDEX IF NOT EXISTS idx_leave_balances_academic_year_id ON public.leave_balances (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_leave_balances_staff_id ON public.leave_balances (staff_id);
CREATE INDEX IF NOT EXISTS idx_library_transactions_book_id ON public.library_transactions (book_id);
CREATE INDEX IF NOT EXISTS idx_library_transactions_tenant_id ON public.library_transactions (tenant_id);
CREATE INDEX IF NOT EXISTS idx_library_transactions_user_id ON public.library_transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_logbook_entries_tenant_id ON public.logbook_entries (tenant_id);
CREATE INDEX IF NOT EXISTS idx_login_attempts_user_id ON public.login_attempts (user_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_assigned_to ON public.maintenance_requests (assigned_to);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_organization_id ON public.maintenance_requests (organization_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_reported_by ON public.maintenance_requests (reported_by);
CREATE INDEX IF NOT EXISTS idx_meal_plans_created_by ON public.meal_plans (created_by);
CREATE INDEX IF NOT EXISTS idx_meal_plans_organization_id ON public.meal_plans (organization_id);
CREATE INDEX IF NOT EXISTS idx_mean_score_cache_academic_year_id ON public.mean_score_cache (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_mean_score_cache_subject_id ON public.mean_score_cache (subject_id);
CREATE INDEX IF NOT EXISTS idx_mean_score_cache_term_id ON public.mean_score_cache (term_id);
CREATE INDEX IF NOT EXISTS idx_message_channels_tenant_id ON public.message_channels (tenant_id);
CREATE INDEX IF NOT EXISTS idx_message_deliveries_channel_id ON public.message_deliveries (channel_id);
CREATE INDEX IF NOT EXISTS idx_message_deliveries_recipient_id ON public.message_deliveries (recipient_id);
CREATE INDEX IF NOT EXISTS idx_message_deliveries_tenant_id ON public.message_deliveries (tenant_id);
CREATE INDEX IF NOT EXISTS idx_message_opt_ins_user_id ON public.message_opt_ins (user_id);
CREATE INDEX IF NOT EXISTS idx_mfa_settings_tenant_id ON public.mfa_settings (tenant_id);
CREATE INDEX IF NOT EXISTS idx_mtn_settings_tenant_id ON public.mtn_settings (tenant_id);
CREATE INDEX IF NOT EXISTS idx_nap_logs_recorded_by ON public.nap_logs (recorded_by);
CREATE INDEX IF NOT EXISTS idx_nap_logs_tenant_id ON public.nap_logs (tenant_id);
CREATE INDEX IF NOT EXISTS idx_offline_pack_downloads_pack_id ON public.offline_pack_downloads (pack_id);
CREATE INDEX IF NOT EXISTS idx_offline_pack_downloads_tenant_id ON public.offline_pack_downloads (tenant_id);
CREATE INDEX IF NOT EXISTS idx_offline_pack_downloads_user_id ON public.offline_pack_downloads (user_id);
CREATE INDEX IF NOT EXISTS idx_offline_packs_tenant_id ON public.offline_packs (tenant_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_analytics_user_id ON public.onboarding_analytics (user_id);
CREATE INDEX IF NOT EXISTS idx_organization_billing_contacts_organization_id ON public.organization_billing_contacts (organization_id);
CREATE INDEX IF NOT EXISTS idx_organization_institutions_organization_id ON public.organization_institutions (organization_id);
CREATE INDEX IF NOT EXISTS idx_organization_institutions_tenant_id ON public.organization_institutions (tenant_id);
CREATE INDEX IF NOT EXISTS idx_otp_codes_user_id ON public.otp_codes (user_id);
CREATE INDEX IF NOT EXISTS idx_parent_teacher_conversations_parent_id ON public.parent_teacher_conversations (parent_id);
CREATE INDEX IF NOT EXISTS idx_parent_teacher_conversations_student_id ON public.parent_teacher_conversations (student_id);
CREATE INDEX IF NOT EXISTS idx_parent_teacher_conversations_teacher_id ON public.parent_teacher_conversations (teacher_id);
CREATE INDEX IF NOT EXISTS idx_parent_teacher_conversations_tenant_id ON public.parent_teacher_conversations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_parent_verifications_parent_id ON public.parent_verifications (parent_id);
CREATE INDEX IF NOT EXISTS idx_parent_verifications_student_id ON public.parent_verifications (student_id);
CREATE INDEX IF NOT EXISTS idx_parent_verifications_tenant_id ON public.parent_verifications (tenant_id);
CREATE INDEX IF NOT EXISTS idx_parental_consents_parent_id ON public.parental_consents (parent_id);
CREATE INDEX IF NOT EXISTS idx_parental_consents_student_id ON public.parental_consents (student_id);
CREATE INDEX IF NOT EXISTS idx_parental_consents_tenant_id ON public.parental_consents (tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_gateways_tenant_id ON public.payment_gateways (tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_history_payment_id ON public.payment_history (payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_history_performed_by ON public.payment_history (performed_by);
CREATE INDEX IF NOT EXISTS idx_payment_history_tenant_id ON public.payment_history (tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_gateway_id ON public.payment_transactions (gateway_id);
CREATE INDEX IF NOT EXISTS idx_performance_metrics_tenant_id ON public.performance_metrics (tenant_id);
CREATE INDEX IF NOT EXISTS idx_plan_instances_plan_definition_id ON public.plan_instances (plan_definition_id);
CREATE INDEX IF NOT EXISTS idx_plan_instances_tenant_id ON public.plan_instances (tenant_id);
CREATE INDEX IF NOT EXISTS idx_policy_templates_organization_id ON public.policy_templates (organization_id);
CREATE INDEX IF NOT EXISTS idx_practical_assessment_scores_assessed_by ON public.practical_assessment_scores (assessed_by);
CREATE INDEX IF NOT EXISTS idx_practical_assessment_scores_tenant_id ON public.practical_assessment_scores (tenant_id);
CREATE INDEX IF NOT EXISTS idx_practical_assessments_created_by ON public.practical_assessments (created_by);
CREATE INDEX IF NOT EXISTS idx_practical_assessments_organization_id ON public.practical_assessments (organization_id);
CREATE INDEX IF NOT EXISTS idx_practical_assessments_tenant_id ON public.practical_assessments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_prefect_board_appointed_by ON public.prefect_board (appointed_by);
CREATE INDEX IF NOT EXISTS idx_prefect_board_student_id ON public.prefect_board (student_id);
CREATE INDEX IF NOT EXISTS idx_prefect_duty_roster_prefect_id ON public.prefect_duty_roster (prefect_id);
CREATE INDEX IF NOT EXISTS idx_principal_transfer_requests_approved_by ON public.principal_transfer_requests (approved_by);
CREATE INDEX IF NOT EXISTS idx_principal_transfer_requests_from_principal_id ON public.principal_transfer_requests (from_principal_id);
CREATE INDEX IF NOT EXISTS idx_principal_transfer_requests_tenant_id ON public.principal_transfer_requests (tenant_id);
CREATE INDEX IF NOT EXISTS idx_principal_transfer_requests_to_principal_id ON public.principal_transfer_requests (to_principal_id);
CREATE INDEX IF NOT EXISTS idx_program_credit_requirements_program_id ON public.program_credit_requirements (program_id);
CREATE INDEX IF NOT EXISTS idx_program_credit_requirements_tenant_id ON public.program_credit_requirements (tenant_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_created_by ON public.purchase_orders (created_by);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_organization_id ON public.purchase_orders (organization_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_requisition_id ON public.purchase_orders (requisition_id);
CREATE INDEX IF NOT EXISTS idx_purchase_requisitions_approved_by ON public.purchase_requisitions (approved_by);
CREATE INDEX IF NOT EXISTS idx_purchase_requisitions_organization_id ON public.purchase_requisitions (organization_id);
CREATE INDEX IF NOT EXISTS idx_purchase_requisitions_requested_by ON public.purchase_requisitions (requested_by);
CREATE INDEX IF NOT EXISTS idx_pwa_installations_tenant_id ON public.pwa_installations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_pwa_installations_user_id ON public.pwa_installations (user_id);
CREATE INDEX IF NOT EXISTS idx_reading_levels_assessed_by ON public.reading_levels (assessed_by);
CREATE INDEX IF NOT EXISTS idx_reconciliation_records_bank_account_id ON public.reconciliation_records (bank_account_id);
CREATE INDEX IF NOT EXISTS idx_reconciliation_records_reconciled_by ON public.reconciliation_records (reconciled_by);
CREATE INDEX IF NOT EXISTS idx_reconciliation_records_tenant_id ON public.reconciliation_records (tenant_id);
CREATE INDEX IF NOT EXISTS idx_reminder_schedule_tenant_id ON public.reminder_schedule (tenant_id);
CREATE INDEX IF NOT EXISTS idx_report_templates_created_by ON public.report_templates (created_by);
CREATE INDEX IF NOT EXISTS idx_report_templates_tenant_id ON public.report_templates (tenant_id);
CREATE INDEX IF NOT EXISTS idx_research_members_member_id ON public.research_members (member_id);
CREATE INDEX IF NOT EXISTS idx_resource_permissions_granted_by ON public.resource_permissions (granted_by);
CREATE INDEX IF NOT EXISTS idx_resource_permissions_role_id ON public.resource_permissions (role_id);
CREATE INDEX IF NOT EXISTS idx_resource_permissions_tenant_id ON public.resource_permissions (tenant_id);
CREATE INDEX IF NOT EXISTS idx_resource_permissions_user_id ON public.resource_permissions (user_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_log_tenant_id ON public.resource_usage_log (tenant_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_log_user_id ON public.resource_usage_log (user_id);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_acknowledged_by ON public.risk_alerts (acknowledged_by);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_tenant_id ON public.risk_alerts (tenant_id);
CREATE INDEX IF NOT EXISTS idx_rooms_tenant_id ON public.rooms (tenant_id);
CREATE INDEX IF NOT EXISTS idx_rubric_criteria_rubric_id ON public.rubric_criteria (rubric_id);
CREATE INDEX IF NOT EXISTS idx_rubric_criteria_tenant_id ON public.rubric_criteria (tenant_id);
CREATE INDEX IF NOT EXISTS idx_rubric_levels_criteria_id ON public.rubric_levels (criteria_id);
CREATE INDEX IF NOT EXISTS idx_rubric_levels_tenant_id ON public.rubric_levels (tenant_id);
CREATE INDEX IF NOT EXISTS idx_section_instructors_instructor_id ON public.section_instructors (instructor_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_events_resolved_by ON public.security_audit_events (resolved_by);
CREATE INDEX IF NOT EXISTS idx_security_audit_events_user_id ON public.security_audit_events (user_id);
CREATE INDEX IF NOT EXISTS idx_security_events_user_id ON public.security_events (user_id);
CREATE INDEX IF NOT EXISTS idx_sms_messages_template_id ON public.sms_messages (template_id);
CREATE INDEX IF NOT EXISTS idx_sms_settings_tenant_id ON public.sms_settings (tenant_id);
CREATE INDEX IF NOT EXISTS idx_sms_templates_tenant_id ON public.sms_templates (tenant_id);
CREATE INDEX IF NOT EXISTS idx_sports_teams_captain_id ON public.sports_teams (captain_id);
CREATE INDEX IF NOT EXISTS idx_sports_teams_coach_id ON public.sports_teams (coach_id);
CREATE INDEX IF NOT EXISTS idx_staff_profile_id ON public.staff (profile_id);
CREATE INDEX IF NOT EXISTS idx_staff_departments_department_id ON public.staff_departments (department_id);
CREATE INDEX IF NOT EXISTS idx_staff_departments_tenant_id ON public.staff_departments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_staff_subject_assignments_academic_year_id ON public.staff_subject_assignments (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_staff_subject_assignments_class_id ON public.staff_subject_assignments (class_id);
CREATE INDEX IF NOT EXISTS idx_staff_subject_assignments_subject_id ON public.staff_subject_assignments (subject_id);
CREATE INDEX IF NOT EXISTS idx_staff_subject_assignments_tenant_id ON public.staff_subject_assignments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_items_organization_id ON public.store_items (organization_id);
CREATE INDEX IF NOT EXISTS idx_store_requisitions_item_id ON public.store_requisitions (item_id);
CREATE INDEX IF NOT EXISTS idx_store_requisitions_organization_id ON public.store_requisitions (organization_id);
CREATE INDEX IF NOT EXISTS idx_store_requisitions_processed_by ON public.store_requisitions (processed_by);
CREATE INDEX IF NOT EXISTS idx_store_transactions_performed_by ON public.store_transactions (performed_by);
CREATE INDEX IF NOT EXISTS idx_stripe_settings_tenant_id ON public.stripe_settings (tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_career_interests_student_id ON public.student_career_interests (student_id);
CREATE INDEX IF NOT EXISTS idx_student_clubs_organization_id ON public.student_clubs (organization_id);
CREATE INDEX IF NOT EXISTS idx_student_clubs_patron_id ON public.student_clubs (patron_id);
CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_course_id ON public.student_course_enrollments (course_id);
CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_semester_id ON public.student_course_enrollments (semester_id);
CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_student_id ON public.student_course_enrollments (student_id);
CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_tenant_id ON public.student_course_enrollments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_fees_academic_year_id ON public.student_fees (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_fees_fee_structure_id ON public.student_fees (fee_structure_id);
CREATE INDEX IF NOT EXISTS idx_student_fees_term_id ON public.student_fees (term_id);
CREATE INDEX IF NOT EXISTS idx_student_gpa_records_academic_year_id ON public.student_gpa_records (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_gpa_records_semester_id ON public.student_gpa_records (semester_id);
CREATE INDEX IF NOT EXISTS idx_student_gpa_records_student_id ON public.student_gpa_records (student_id);
CREATE INDEX IF NOT EXISTS idx_student_gpa_records_tenant_id ON public.student_gpa_records (tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_academic_year_id ON public.student_pathway_selections (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_approved_by ON public.student_pathway_selections (approved_by);
CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_pathway_id ON public.student_pathway_selections (pathway_id);
CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_tenant_id ON public.student_pathway_selections (tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_prefects_academic_year_id ON public.student_prefects (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_prefects_appointed_by ON public.student_prefects (appointed_by);
CREATE INDEX IF NOT EXISTS idx_student_prefects_house_id ON public.student_prefects (house_id);
CREATE INDEX IF NOT EXISTS idx_student_prefects_organization_id ON public.student_prefects (organization_id);
CREATE INDEX IF NOT EXISTS idx_student_prefects_tenant_id ON public.student_prefects (tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_risk_scores_tenant_id ON public.student_risk_scores (tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_combinations_academic_year_id ON public.student_subject_combinations (academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_combinations_approved_by ON public.student_subject_combinations (approved_by);
CREATE INDEX IF NOT EXISTS idx_student_subject_combinations_combination_id ON public.student_subject_combinations (combination_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_combinations_tenant_id ON public.student_subject_combinations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_welfare_records_recorded_by ON public.student_welfare_records (recorded_by);
CREATE INDEX IF NOT EXISTS idx_student_welfare_records_student_id ON public.student_welfare_records (student_id);
CREATE INDEX IF NOT EXISTS idx_student_welfare_records_tenant_id ON public.student_welfare_records (tenant_id);
CREATE INDEX IF NOT EXISTS idx_students_organization_id ON public.students (organization_id);
CREATE INDEX IF NOT EXISTS idx_students_profile_id ON public.students (profile_id);
CREATE INDEX IF NOT EXISTS idx_subject_combinations_organization_id ON public.subject_combinations (organization_id);
CREATE INDEX IF NOT EXISTS idx_subject_pathways_organization_id ON public.subject_pathways (organization_id);
CREATE INDEX IF NOT EXISTS idx_submission_files_submission_id ON public.submission_files (submission_id);
CREATE INDEX IF NOT EXISTS idx_submission_files_tenant_id ON public.submission_files (tenant_id);
CREATE INDEX IF NOT EXISTS idx_submission_rubric_scores_criteria_id ON public.submission_rubric_scores (criteria_id);
CREATE INDEX IF NOT EXISTS idx_submission_rubric_scores_graded_by ON public.submission_rubric_scores (graded_by);
CREATE INDEX IF NOT EXISTS idx_submission_rubric_scores_level_id ON public.submission_rubric_scores (level_id);
CREATE INDEX IF NOT EXISTS idx_submission_rubric_scores_submission_id ON public.submission_rubric_scores (submission_id);
CREATE INDEX IF NOT EXISTS idx_submission_rubric_scores_tenant_id ON public.submission_rubric_scores (tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscription_payments_invoice_id ON public.subscription_payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_subscription_payments_tenant_id ON public.subscription_payments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_supervisor_evaluations_tenant_id ON public.supervisor_evaluations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_organization_id ON public.suppliers (organization_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON public.support_tickets (user_id);
CREATE INDEX IF NOT EXISTS idx_system_notifications_created_by ON public.system_notifications (created_by);
CREATE INDEX IF NOT EXISTS idx_tenant_feature_flags_created_by ON public.tenant_feature_flags (created_by);
CREATE INDEX IF NOT EXISTS idx_tenant_feature_overrides_overridden_by ON public.tenant_feature_overrides (overridden_by);
CREATE INDEX IF NOT EXISTS idx_tenant_plans_plan_id ON public.tenant_plans (plan_id);
CREATE INDEX IF NOT EXISTS idx_tenant_plans_tenant_id ON public.tenant_plans (tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_security_settings_tenant_id ON public.tenant_security_settings (tenant_id);
CREATE INDEX IF NOT EXISTS idx_timetable_slots_tenant_id ON public.timetable_slots (tenant_id);
CREATE INDEX IF NOT EXISTS idx_toilet_training_logs_recorded_by ON public.toilet_training_logs (recorded_by);
CREATE INDEX IF NOT EXISTS idx_toilet_training_logs_tenant_id ON public.toilet_training_logs (tenant_id);
CREATE INDEX IF NOT EXISTS idx_transcript_requests_processed_by ON public.transcript_requests (processed_by);
CREATE INDEX IF NOT EXISTS idx_transcript_requests_requested_by ON public.transcript_requests (requested_by);
CREATE INDEX IF NOT EXISTS idx_transcript_requests_student_id ON public.transcript_requests (student_id);
CREATE INDEX IF NOT EXISTS idx_transcript_requests_tenant_id ON public.transcript_requests (tenant_id);
CREATE INDEX IF NOT EXISTS idx_transport_trips_driver_id ON public.transport_trips (driver_id);
CREATE INDEX IF NOT EXISTS idx_transport_trips_route_id ON public.transport_trips (route_id);
CREATE INDEX IF NOT EXISTS idx_university_applications_counselor_id ON public.university_applications (counselor_id);
CREATE INDEX IF NOT EXISTS idx_university_applications_tenant_id ON public.university_applications (tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_identity_user_id ON public.user_identity (user_id);
CREATE INDEX IF NOT EXISTS idx_user_invitations_invited_by ON public.user_invitations (invited_by);
CREATE INDEX IF NOT EXISTS idx_user_invitations_tenant_id ON public.user_invitations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_tenant_id ON public.user_sessions (tenant_id);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_tenant_id ON public.webhook_deliveries (tenant_id);
CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_tenant_id ON public.webhook_endpoints (tenant_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_settings_tenant_id ON public.whatsapp_settings (tenant_id);
CREATE INDEX IF NOT EXISTS idx_workflow_executions_tenant_id ON public.workflow_executions (tenant_id);
CREATE INDEX IF NOT EXISTS idx_workflow_executions_workflow_id ON public.workflow_executions (workflow_id);

-- ─── 20260117000008_comprehensive_rls.sql ───
-- Migration: Comprehensive RLS Policies
-- Purpose: Enable RLS and add tenant-scoped policies for all core tables
-- This migration adds proper multi-tenant security to the application

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Get current user's tenant ID
CREATE OR REPLACE FUNCTION public.get_user_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM public.users WHERE id = (SELECT auth.uid());
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';

-- Check if user is platform admin
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = (SELECT auth.uid())
    AND ur.role IN ('platform_admin', 'super_admin')
  );
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';

-- Check if user is org admin
CREATE OR REPLACE FUNCTION public.is_org_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = (SELECT auth.uid())
    AND ur.role IN ('admin', 'owner', 'principal', 'org_admin')
  );
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';

-- ============================================================================
-- CORE TABLES - Enable RLS and Add Policies
-- ============================================================================

-- PROFILES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select ON public.profiles FOR SELECT USING (
  id = (SELECT auth.uid()) 
  OR public.is_platform_admin()
  OR tenant_id = public.get_user_tenant_id()
);

CREATE POLICY profiles_update ON public.profiles FOR UPDATE USING (
  id = (SELECT auth.uid()) OR public.is_platform_admin()
) WITH CHECK (
  id = (SELECT auth.uid()) OR public.is_platform_admin()
);

-- TENANTS (read-only for tenant members, full for platform admins)
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenants_select ON public.tenants FOR SELECT USING (
  id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY tenants_insert ON public.tenants FOR INSERT WITH CHECK (
  public.is_platform_admin()
);

CREATE POLICY tenants_update ON public.tenants FOR UPDATE USING (
  public.is_platform_admin()
) WITH CHECK (public.is_platform_admin());

CREATE POLICY tenants_delete ON public.tenants FOR DELETE USING (
  public.is_platform_admin()
);

-- ORGANIZATIONS
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY organizations_select ON public.organizations FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY organizations_insert ON public.organizations FOR INSERT WITH CHECK (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

CREATE POLICY organizations_update ON public.organizations FOR UPDATE USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
) WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

CREATE POLICY organizations_delete ON public.organizations FOR DELETE USING (
  public.is_platform_admin()
);

-- STUDENTS
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

CREATE POLICY students_select ON public.students FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY students_insert ON public.students FOR INSERT WITH CHECK (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

CREATE POLICY students_update ON public.students FOR UPDATE USING (
  tenant_id = public.get_user_tenant_id()
) WITH CHECK (tenant_id = public.get_user_tenant_id());

CREATE POLICY students_delete ON public.students FOR DELETE USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- STAFF
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_select ON public.staff FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY staff_insert ON public.staff FOR INSERT WITH CHECK (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

CREATE POLICY staff_update ON public.staff FOR UPDATE USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
) WITH CHECK (tenant_id = public.get_user_tenant_id() AND public.is_org_admin());

CREATE POLICY staff_delete ON public.staff FOR DELETE USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- USER_ROLES
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_roles_select ON public.user_roles FOR SELECT USING (
  user_id = (SELECT auth.uid())
  OR tenant_id = public.get_user_tenant_id()
  OR public.is_platform_admin()
);

CREATE POLICY user_roles_insert ON public.user_roles FOR INSERT WITH CHECK (
  (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  OR public.is_platform_admin()
);

CREATE POLICY user_roles_update ON public.user_roles FOR UPDATE USING (
  (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  OR public.is_platform_admin()
) WITH CHECK (
  (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  OR public.is_platform_admin()
);

CREATE POLICY user_roles_delete ON public.user_roles FOR DELETE USING (
  (tenant_id = public.get_user_tenant_id() AND public.is_org_admin())
  OR public.is_platform_admin()
);

-- ============================================================================
-- ACADEMIC TABLES
-- ============================================================================

-- ACADEMIC_YEARS
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;

CREATE POLICY academic_years_select ON public.academic_years FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY academic_years_modify ON public.academic_years FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- TERMS
ALTER TABLE public.terms ENABLE ROW LEVEL SECURITY;

CREATE POLICY terms_select ON public.terms FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY terms_modify ON public.terms FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- CLASSES
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;

CREATE POLICY classes_select ON public.classes FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY classes_modify ON public.classes FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- COURSES
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

CREATE POLICY courses_select ON public.courses FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY courses_modify ON public.courses FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- SUBJECTS
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY subjects_select ON public.subjects FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY subjects_modify ON public.subjects FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- ASSESSMENTS
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;

CREATE POLICY assessments_select ON public.assessments FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY assessments_modify ON public.assessments FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- GRADES
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;

CREATE POLICY grades_select ON public.grades FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY grades_modify ON public.grades FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- ATTENDANCE
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

CREATE POLICY attendance_select ON public.attendance FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY attendance_modify ON public.attendance FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- ============================================================================
-- FINANCE TABLES
-- ============================================================================

-- INVOICES
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY invoices_select ON public.invoices FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY invoices_modify ON public.invoices FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- PAYMENTS
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY payments_select ON public.payments FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY payments_modify ON public.payments FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- FEE_STRUCTURES
ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;

CREATE POLICY fee_structures_select ON public.fee_structures FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY fee_structures_modify ON public.fee_structures FOR ALL USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

-- ============================================================================
-- COMMUNICATION TABLES
-- ============================================================================

-- MESSAGES
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY messages_select ON public.messages FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY messages_modify ON public.messages FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- NOTIFICATIONS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY notifications_select ON public.notifications FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
);

CREATE POLICY notifications_modify ON public.notifications FOR ALL USING (
  tenant_id = public.get_user_tenant_id()
);

-- ============================================================================
-- AUDIT & ADMIN TABLES
-- ============================================================================

-- AUDIT_LOGS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() AND public.is_org_admin()
);

CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT WITH CHECK (
  tenant_id = public.get_user_tenant_id()
);

-- ============================================================================
-- GENERIC TENANT-SCOPED TABLES
-- Using DO block to enable RLS on remaining tables with tenant_id column
-- ============================================================================

DO $$
DECLARE
  tbl RECORD;
BEGIN
  FOR tbl IN 
    SELECT tablename FROM pg_tables 
    WHERE schemaname = 'public' 
    AND tablename NOT IN (
      'profiles', 'tenants', 'organizations', 'students', 'staff', 'user_roles',
      'academic_years', 'terms', 'classes', 'courses', 'subjects', 
      'assessments', 'grades', 'attendance',
      'invoices', 'payments', 'fee_structures',
      'messages', 'notifications', 'audit_logs',
      'contract_overrides', 'policy_templates'
    )
  LOOP
    BEGIN
      -- Check if table has tenant_id column
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = tbl.tablename 
        AND column_name = 'tenant_id'
      ) THEN
        -- Enable RLS
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl.tablename);
        
        -- Drop existing policies if any
        EXECUTE format('DROP POLICY IF EXISTS %I_tenant_select ON public.%I', tbl.tablename, tbl.tablename);
        EXECUTE format('DROP POLICY IF EXISTS %I_tenant_modify ON public.%I', tbl.tablename, tbl.tablename);
        
        -- Create tenant isolation policies
        EXECUTE format(
          'CREATE POLICY %I_tenant_select ON public.%I FOR SELECT USING (
            tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()
          )', 
          tbl.tablename, tbl.tablename
        );
        
        EXECUTE format(
          'CREATE POLICY %I_tenant_modify ON public.%I FOR ALL USING (
            tenant_id = public.get_user_tenant_id()
          )', 
          tbl.tablename, tbl.tablename
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Could not add RLS to table %: %', tbl.tablename, SQLERRM;
    END;
  END LOOP;
END $$;

-- ─── 20260118000001_fix_signup_rls.sql ───
-- Migration: Fix RLS Policies for Signup Flow
-- Purpose: Allow new users to create their own profile and access their roles during signup
-- Issue: ISS-004 - New users get 403 on profiles/user_roles tables

-- ============================================================================
-- PROFILES - Add INSERT policy for users to create their own profile
-- ============================================================================

-- Allow authenticated users to insert their own profile (id must match auth.uid())
DROP POLICY IF EXISTS profiles_insert ON public.profiles;
CREATE POLICY profiles_insert ON public.profiles FOR INSERT 
WITH CHECK (
  id = (SELECT auth.uid())
);

-- Add policy for users to read their own profile even before tenant assignment
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles FOR SELECT USING (
  id = (SELECT auth.uid()) 
  OR public.is_platform_admin()
  OR tenant_id = public.get_user_tenant_id()
);

-- ============================================================================
-- USER_ROLES - Allow users to read their own roles
-- ============================================================================

-- Recreate select policy to include self-access without tenant_id requirement
DROP POLICY IF EXISTS user_roles_select ON public.user_roles;
CREATE POLICY user_roles_select ON public.user_roles FOR SELECT USING (
  user_id = (SELECT auth.uid())
  OR tenant_id = public.get_user_tenant_id()
  OR public.is_platform_admin()
);

-- ============================================================================
-- ONBOARDING_STATE - Allow users to manage their own onboarding state
-- ============================================================================

-- Enable RLS if not already enabled
ALTER TABLE IF EXISTS public.onboarding_state ENABLE ROW LEVEL SECURITY;

-- Allow users to select their own onboarding state
DROP POLICY IF EXISTS onboarding_state_select ON public.onboarding_state;
CREATE POLICY onboarding_state_select ON public.onboarding_state FOR SELECT USING (
  user_id = (SELECT auth.uid())
  OR public.is_platform_admin()
);

-- Allow users to insert their own onboarding state
DROP POLICY IF EXISTS onboarding_state_insert ON public.onboarding_state;
CREATE POLICY onboarding_state_insert ON public.onboarding_state FOR INSERT 
WITH CHECK (
  user_id = (SELECT auth.uid())
);

-- Allow users to update their own onboarding state
DROP POLICY IF EXISTS onboarding_state_update ON public.onboarding_state;
CREATE POLICY onboarding_state_update ON public.onboarding_state FOR UPDATE USING (
  user_id = (SELECT auth.uid())
) WITH CHECK (
  user_id = (SELECT auth.uid())
);

-- ============================================================================
-- TENANTS - Allow initial tenant creation during signup (via SECURITY DEFINER RPC)
-- ============================================================================

-- Create a SECURITY DEFINER function for tenant creation during signup
-- This bypasses RLS to allow creating the initial tenant
CREATE OR REPLACE FUNCTION public.create_tenant_for_signup(
  p_tenant_name TEXT,
  p_country_code TEXT DEFAULT 'KE',
  p_currency TEXT DEFAULT 'KES'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
BEGIN
  -- Ensure the caller is authenticated
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Create the tenant
  INSERT INTO public.tenants (name, country_code, currency, status)
  VALUES (p_tenant_name, p_country_code, p_currency, 'active')
  RETURNING id INTO v_tenant_id;

  RETURN v_tenant_id;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.create_tenant_for_signup(TEXT, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- PROFILES - SECURITY DEFINER function to create profile during signup
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_profile_for_signup(
  p_user_id UUID,
  p_tenant_id UUID,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Ensure the caller is the user being created
  IF (SELECT auth.uid()) IS NULL OR (SELECT auth.uid()) != p_user_id THEN
    RAISE EXCEPTION 'Cannot create profile for another user';
  END IF;

  -- Create the profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email, status, onboarding_complete)
  VALUES (p_user_id, p_tenant_id, p_full_name, p_email, 'active', false)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = COALESCE(EXCLUDED.tenant_id, public.profiles.tenant_id),
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.create_profile_for_signup(UUID, UUID, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- USER_ROLES - SECURITY DEFINER function to assign initial role during signup
-- ============================================================================

CREATE OR REPLACE FUNCTION public.assign_admin_role_for_signup(
  p_user_id UUID,
  p_tenant_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Ensure the caller is the user being assigned the role
  IF (SELECT auth.uid()) IS NULL OR (SELECT auth.uid()) != p_user_id THEN
    RAISE EXCEPTION 'Cannot assign role to another user';
  END IF;

  -- Assign the admin role for the tenant
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, p_tenant_id, 'admin')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.assign_admin_role_for_signup(UUID, UUID) TO authenticated;

-- ─── 20260118000002_fix_country_presets_rls.sql ───
-- Migration: Fix Country Presets RLS
-- Purpose: Allow authenticated users to read country presets during onboarding
-- Issue: Country dropdown shows "No countries available"

-- ============================================================================
-- COUNTRY_PRESETS - Allow all authenticated users to read
-- This is a lookup table that should be publicly readable for authenticated users
-- ============================================================================

ALTER TABLE IF EXISTS public.country_presets ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read country presets
DROP POLICY IF EXISTS country_presets_select ON public.country_presets;
CREATE POLICY country_presets_select ON public.country_presets FOR SELECT 
TO authenticated
USING (true);

-- Only platform admins can modify country presets
DROP POLICY IF EXISTS country_presets_modify ON public.country_presets;
CREATE POLICY country_presets_modify ON public.country_presets FOR ALL 
USING (public.is_platform_admin());

-- ─── 20260118000003_seed_country_presets.sql ───
-- Migration: Seed Country Presets
-- Purpose: Add African countries to the country_presets table for onboarding
-- These are lookup data needed during signup before tenant creation

-- ============================================================================
-- SEED AFRICAN COUNTRIES FOR ONBOARDING
-- Schema: id (VARCHAR(2) = country code), name, currency, timezone, education_system, 
--         academic_year_start, academic_year_end, grading_system, created_at
-- ============================================================================

INSERT INTO public.country_presets (id, name, currency, timezone, education_system, academic_year_start, academic_year_end, created_at)
VALUES
  -- East Africa
  ('KE', 'Kenya', 'KES', 'Africa/Nairobi', '8-4-4', 1, 12, NOW()),
  ('UG', 'Uganda', 'UGX', 'Africa/Kampala', 'O-Level/A-Level', 2, 12, NOW()),
  ('TZ', 'Tanzania', 'TZS', 'Africa/Dar_es_Salaam', '2-7-4-2-3+', 1, 12, NOW()),
  ('RW', 'Rwanda', 'RWF', 'Africa/Kigali', '6-3-3-4', 1, 12, NOW()),
  ('ET', 'Ethiopia', 'ETB', 'Africa/Addis_Ababa', '8-4-4', 9, 7, NOW()),
  ('SS', 'South Sudan', 'SSP', 'Africa/Juba', '8-4-4', 1, 12, NOW()),
  ('BI', 'Burundi', 'BIF', 'Africa/Bujumbura', '6-4-3-4', 9, 7, NOW()),
  
  -- West Africa
  ('NG', 'Nigeria', 'NGN', 'Africa/Lagos', '6-3-3-4', 9, 7, NOW()),
  ('GH', 'Ghana', 'GHS', 'Africa/Accra', '6-3-3-4', 9, 7, NOW()),
  ('SN', 'Senegal', 'XOF', 'Africa/Dakar', 'French-Based', 10, 7, NOW()),
  ('CI', 'Ivory Coast', 'XOF', 'Africa/Abidjan', 'French-Based', 9, 7, NOW()),
  ('CM', 'Cameroon', 'XAF', 'Africa/Douala', 'French/British', 9, 7, NOW()),
  
  -- Southern Africa
  ('ZA', 'South Africa', 'ZAR', 'Africa/Johannesburg', '7-5', 1, 12, NOW()),
  ('ZW', 'Zimbabwe', 'ZWL', 'Africa/Harare', 'ZIMSEC', 1, 12, NOW()),
  ('ZM', 'Zambia', 'ZMW', 'Africa/Lusaka', '7-5-4', 1, 12, NOW()),
  ('BW', 'Botswana', 'BWP', 'Africa/Gaborone', '7-5-2', 1, 12, NOW()),
  ('MW', 'Malawi', 'MWK', 'Africa/Blantyre', '8-4-4', 9, 7, NOW()),
  ('MZ', 'Mozambique', 'MZN', 'Africa/Maputo', 'Portuguese', 1, 12, NOW()),
  
  -- North Africa
  ('EG', 'Egypt', 'EGP', 'Africa/Cairo', 'Egyptian', 9, 6, NOW()),
  ('MA', 'Morocco', 'MAD', 'Africa/Casablanca', 'French-Based', 9, 7, NOW())
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  currency = EXCLUDED.currency,
  timezone = EXCLUDED.timezone,
  education_system = EXCLUDED.education_system,
  academic_year_start = EXCLUDED.academic_year_start,
  academic_year_end = EXCLUDED.academic_year_end;

-- ─── 20260119000001_add_signup_rpc_functions.sql ───
-- Migration: Create initialize_tenant_for_signup RPC function
-- Purpose: Create tenant, organization, school, profile, and user role in one transaction for standalone signup
-- Called by: backend OrganizationService.initializeOrganization

-- ============================================================================
-- INITIALIZE TENANT FOR STANDALONE SIGNUP (creates tenant + school + profile + role)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_school_id UUID;
  v_user_id UUID;
BEGIN
  -- Get the authenticated user ID
  v_user_id := (SELECT auth.uid());
  
  IF v_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'Not authenticated'::TEXT;
    RETURN;
  END IF;

  -- 1. Create the tenant
  INSERT INTO public.tenants (name, country_code, currency, status)
  VALUES (p_school_name, p_country_code, p_currency, 'active')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (for group functionality)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  -- 3. Create the school (linked to organization and tenant)
  INSERT INTO public.schools (tenant_id, organization_id, name, status)
  VALUES (v_tenant_id, v_org_id, p_school_name, 'active')
  RETURNING id INTO v_school_id;

  -- 4. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email, status, onboarding_complete)
  VALUES (v_user_id, v_tenant_id, v_school_id, p_full_name, p_email, 'active', false)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = v_tenant_id,
    school_id = v_school_id,
    full_name = COALESCE(p_full_name, public.profiles.full_name),
    email = COALESCE(p_email, public.profiles.email);

  -- 5. Assign admin role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (v_user_id, v_tenant_id, 'admin')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- INITIALIZE TENANT FOR GROUP SIGNUP (creates org/network structure)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_user_id UUID;
BEGIN
  -- Get the authenticated user ID
  v_user_id := (SELECT auth.uid());
  
  IF v_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'Not authenticated'::TEXT;
    RETURN;
  END IF;

  -- 1. Create the tenant (group/network level)
  INSERT INTO public.tenants (name, country_code, currency, status)
  VALUES (p_org_name, p_country_code, p_currency, 'active')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (group/network entity)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email, status, onboarding_complete)
  VALUES (v_user_id, v_tenant_id, p_full_name, p_email, 'active', false)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = v_tenant_id,
    full_name = COALESCE(p_full_name, public.profiles.full_name),
    email = COALESCE(p_email, public.profiles.email);

  -- 4. Assign owner role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (v_user_id, v_tenant_id, 'owner')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ─── 20260119000002_fix_signup_rpc_auth.sql ───
-- Migration: Fix initialize_tenant_for_signup RPC functions
-- Issue: auth.uid() returns NULL when called via Prisma raw queries (service role connection)
-- Solution: Accept user_id as a parameter instead of using auth.uid()

-- ============================================================================
-- DROP OLD FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(TEXT, TEXT, TEXT, TEXT, TEXT);

-- ============================================================================
-- INITIALIZE TENANT FOR STANDALONE SIGNUP (accepts user_id as parameter)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id UUID,
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_school_id UUID;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- 1. Create the tenant
  INSERT INTO public.tenants (name, country_code, currency, status)
  VALUES (p_school_name, p_country_code, p_currency, 'active')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (for group functionality)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  -- 3. Create the school (linked to organization and tenant)
  INSERT INTO public.schools (tenant_id, organization_id, name, status)
  VALUES (v_tenant_id, v_org_id, p_school_name, 'active')
  RETURNING id INTO v_school_id;

  -- 4. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email, status, onboarding_complete)
  VALUES (p_user_id, v_tenant_id, v_school_id, p_full_name, p_email, 'active', false)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = v_tenant_id,
    school_id = v_school_id,
    full_name = COALESCE(p_full_name, public.profiles.full_name),
    email = COALESCE(p_email, public.profiles.email);

  -- 5. Assign admin role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'admin')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ============================================================================
-- INITIALIZE TENANT FOR GROUP SIGNUP (accepts user_id as parameter)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id UUID,
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- 1. Create the tenant (group/network level)
  INSERT INTO public.tenants (name, country_code, currency, status)
  VALUES (p_org_name, p_country_code, p_currency, 'active')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (group/network entity)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email, status, onboarding_complete)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email, 'active', false)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = v_tenant_id,
    full_name = COALESCE(p_full_name, public.profiles.full_name),
    email = COALESCE(p_email, public.profiles.email);

  -- 4. Assign owner role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'owner')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ─── 20260119000003_fix_signup_rpc_v2.sql ───
-- Migration: Fix initialize_tenant_for_signup RPC functions (v2)
-- Issue 1: auth.uid() returns NULL when called via Prisma raw queries
-- Issue 2: tenants table requires type and slug columns
-- Solution: Accept user_id as a parameter and include all required columns

-- ============================================================================
-- DROP OLD FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(TEXT, TEXT, TEXT, TEXT, TEXT);

-- ============================================================================
-- INITIALIZE TENANT FOR STANDALONE SIGNUP (accepts user_id, includes required columns)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id UUID,
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_school_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from school name
  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (for group functionality)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  -- 3. Create the school (linked to organization and tenant)
  INSERT INTO public.schools (tenant_id, organization_id, name, status)
  VALUES (v_tenant_id, v_org_id, p_school_name, 'active')
  RETURNING id INTO v_school_id;

  -- 4. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email, status, onboarding_complete)
  VALUES (p_user_id, v_tenant_id, v_school_id, p_full_name, p_email, 'active', false)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = v_tenant_id,
    school_id = v_school_id,
    full_name = COALESCE(p_full_name, public.profiles.full_name),
    email = COALESCE(p_email, public.profiles.email);

  -- 5. Assign admin role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'admin')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ============================================================================
-- INITIALIZE TENANT FOR GROUP SIGNUP (accepts user_id, includes required columns)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id UUID,
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from org name
  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant (group/network level) with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (group/network entity)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email, status, onboarding_complete)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email, 'active', false)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = v_tenant_id,
    full_name = COALESCE(p_full_name, public.profiles.full_name),
    email = COALESCE(p_email, public.profiles.email);

  -- 4. Assign owner role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'owner')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ─── 20260119000004_fix_signup_rpc_v3.sql ───
-- Migration: Fix initialize_tenant_for_signup RPC functions (v3)
-- Issue: schools table doesn't exist - the app uses organizations for schools
-- Solution: Remove INSERT INTO schools, use organizations only

-- ============================================================================
-- DROP OLD FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);

-- ============================================================================
-- INITIALIZE TENANT FOR STANDALONE SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id UUID,
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from school name
  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (this IS the school in this system)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile (no school_id since schools table doesn't exist)
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = v_tenant_id,
    full_name = COALESCE(p_full_name, public.profiles.full_name),
    email = COALESCE(p_email, public.profiles.email);

  -- 4. Assign admin role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'admin')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ============================================================================
-- INITIALIZE TENANT FOR GROUP SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id UUID,
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from org name
  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant (group/network level) with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (group/network entity)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = v_tenant_id,
    full_name = COALESCE(p_full_name, public.profiles.full_name),
    email = COALESCE(p_email, public.profiles.email);

  -- 4. Assign owner role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'owner')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ─── 20260119000005_fix_signup_rpc_v4.sql ───
-- Migration: Fix initialize_tenant_for_signup RPC functions (v4)
-- Issue: Ambiguous column reference in ON CONFLICT DO UPDATE
-- Solution: Use EXCLUDED.column for inserted values, profiles.column for existing

-- ============================================================================
-- DROP OLD FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);

-- ============================================================================
-- INITIALIZE TENANT FOR STANDALONE SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id UUID,
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from school name
  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (this IS the school in this system)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile using EXCLUDED for upsert
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email);

  -- 4. Assign admin role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'admin')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ============================================================================
-- INITIALIZE TENANT FOR GROUP SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id UUID,
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from org name
  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant (group/network level) with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (group/network entity)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile using EXCLUDED for upsert
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email);

  -- 4. Assign owner role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'owner')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ─── 20260119000006_fix_get_user_tenant_id.sql ───
-- Migration: Fix get_user_tenant_id() helper function
-- Issue: The function was querying public.users instead of public.profiles
-- Solution: Update to query public.profiles where user data is actually stored

-- ============================================================================
-- FIX get_user_tenant_id() FUNCTION
-- ============================================================================

-- Get current user's tenant ID from PROFILES table (not users)
CREATE OR REPLACE FUNCTION public.get_user_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM public.profiles WHERE id = (SELECT auth.uid());
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';

-- ─── 20260119000007_grant_auth_permissions.sql ───
-- Migration: Grant table permissions to authenticated role
-- Issue: authenticated role had no SELECT permission on profiles/user_roles
-- This caused 42501 "permission denied" errors during signup/onboarding
-- Root cause: RLS policies only filter rows, but basic table permissions are required first

-- ============================================================================
-- GRANT PERMISSIONS TO AUTHENTICATED ROLE
-- ============================================================================

-- Profiles table - users need to read their own profile
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT ON public.profiles TO authenticated;
GRANT UPDATE ON public.profiles TO authenticated;

-- User roles table - users need to read their roles
GRANT SELECT ON public.user_roles TO authenticated;

-- Onboarding state - users need to manage their onboarding progress  
GRANT SELECT ON public.onboarding_state TO authenticated;
GRANT INSERT ON public.onboarding_state TO authenticated;
GRANT UPDATE ON public.onboarding_state TO authenticated;

-- Tenants - users need to read their tenant info
GRANT SELECT ON public.tenants TO authenticated;

-- Organizations - users need to read their org info
GRANT SELECT ON public.organizations TO authenticated;

-- Country presets - needed during signup for country selection
GRANT SELECT ON public.country_presets TO authenticated;

-- ─── 20260119000008_fix_user_roles_insert.sql ───
-- Migration: Fix user_roles INSERT in initialize_tenant_for_signup (v5)
-- Issue: ON CONFLICT (user_id, tenant_id, role) doesn't match unique index on (user_id, tenant_id, school_id, role)
-- Solution: Include school_id in INSERT and use proper ON CONFLICT DO UPDATE with all 4 columns

-- ============================================================================
-- DROP OLD FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);

-- ============================================================================
-- INITIALIZE TENANT FOR STANDALONE SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id UUID,
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from school name
  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (this IS the school in this system)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email);

  -- 4. Assign admin role to the user
  -- The unique index is on (user_id, tenant_id, school_id, role), so we include school_id as NULL
  INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
  VALUES (p_user_id, v_tenant_id, NULL, 'admin')
  ON CONFLICT (user_id, tenant_id, school_id, role) DO UPDATE SET
    updated_at = CURRENT_TIMESTAMP;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ============================================================================
-- INITIALIZE TENANT FOR GROUP SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id UUID,
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from org name
  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant (group/network level) with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (group/network entity)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email);

  -- 4. Assign owner role to the user
  -- The unique index is on (user_id, tenant_id, school_id, role), so we include school_id as NULL
  INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
  VALUES (p_user_id, v_tenant_id, NULL, 'owner')
  ON CONFLICT (user_id, tenant_id, school_id, role) DO UPDATE SET
    updated_at = CURRENT_TIMESTAMP;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ─── 20260119000009_fix_rls_policy_overlap.sql ───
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

-- ─── 20260119000010_fix_rpc_ambiguous_column.sql ───
-- Migration: Fix ambiguous column reference in signup RPC functions
-- Issue: ON CONFLICT (user_id, tenant_id, school_id, role) causes ambiguity 
--        because 'tenant_id' matches both a variable and column name
-- Solution: Use DO NOTHING instead of DO UPDATE to avoid the ambiguity issue

-- ============================================================================
-- DROP OLD FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.assign_admin_role_for_signup(UUID, UUID);

-- ============================================================================
-- INITIALIZE TENANT FOR STANDALONE SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id UUID,
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from school name
  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (this IS the school in this system)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email = COALESCE(EXCLUDED.email, public.profiles.email);

  -- 4. Assign admin role to the user
  -- For fresh signup, there should be no conflict - just insert
  -- A unique constraint on (user_id, tenant_id, school_id, role) exists
  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'admin');
  EXCEPTION WHEN unique_violation THEN
    -- Role already exists, ignore
    NULL;
  END;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ============================================================================
-- INITIALIZE TENANT FOR GROUP SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id UUID,
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from org name
  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant (group/network level) with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (group/network entity)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email = COALESCE(EXCLUDED.email, public.profiles.email);

  -- 4. Assign owner role to the user
  -- For fresh signup, there should be no conflict - just insert
  -- A unique constraint on (user_id, tenant_id, school_id, role) exists
  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'owner');
  EXCEPTION WHEN unique_violation THEN
    -- Role already exists, ignore
    NULL;
  END;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ─── 20260119000011_drop_duplicate_policies.sql ───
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

-- ─── 20260120000001_manual_rpc_fix.sql ───
-- Manual migration to apply the RPC fix since direct script execution failed
-- This is identical to 20260119000010_fix_rpc_ambiguous_column.sql

-- Drop old methods
DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);

-- Standalone (FIXED)
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id UUID,
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email = COALESCE(EXCLUDED.email, public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'admin');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- Group (FIXED)
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id UUID,
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email = COALESCE(EXCLUDED.email, public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'owner');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ─── 20260207000001_fix_tenant_subscription_rls.sql ───
-- Add RLS policy for tenant_subscription table
-- This allows authenticated users to read subscriptions for their own tenant

-- First enable RLS on the table if not already enabled
ALTER TABLE "public"."tenant_subscription" ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any (to avoid duplicates)
DROP POLICY IF EXISTS "Users can view own tenant subscription" ON "public"."tenant_subscription";
DROP POLICY IF EXISTS "Users can manage own tenant subscription" ON "public"."tenant_subscription";

-- Create policy: Users can view subscriptions for tenants they belong to
CREATE POLICY "Users can view own tenant subscription"
  ON "public"."tenant_subscription"
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- Create policy: Users can insert/update subscriptions for tenants they belong to
-- This is typically restricted to admins but we use the same tenant check
CREATE POLICY "Users can manage own tenant subscription"
  ON "public"."tenant_subscription"
  FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- Ensure service role can bypass RLS
GRANT ALL ON "public"."tenant_subscription" TO service_role;

-- ─── 20260207000002_assign_tenant_to_test_user.sql ───
-- Assign tenant_id to test user for dashboard testing
UPDATE public.profiles 
SET tenant_id = 'aa1d6abb-fc2f-433b-8768-2fdd567a064c'
WHERE id = '498f71d5-4b67-4791-84f3-8b353eb882ac';

-- ─── 20260207000003_assign_role_to_test_user.sql ───
-- NEUTRALISED 2026-07-27 — see 20260208001000 for the full incident write-up.
--
-- This migration inserted a row directly into auth.users
-- (admin@test.schoolhub, id 498f71d5-...) with email_confirmed_at = now() and
-- granted it school_admin, then seeded a "Test Tenant". Migrations run in
-- PRODUCTION, so it created a real, confirmed, usable login there — verified
-- present in the live database on 2026-07-27 with a 60-char bcrypt hash, i.e. a
-- working password, despite the file inserting an empty one (a later signup or
-- reset populated it; ON CONFLICT DO NOTHING hid that the row already existed).
--
-- The account was neutralised in production (banned_until = 'infinity',
-- password randomised) along with 104 other test accounts. Reversible.
--
-- Emptied rather than deleted so the recorded migration history stays
-- consistent and a fresh `supabase db push` still succeeds — it now creates
-- nothing. Test fixtures belong in scripts/dev-seed/, never here: anything
-- under supabase/migrations must be assumed to run in production.
-- Enforced by gate [16] in scripts/ci-local-gates.sh.

SELECT 1 WHERE false;

-- ─── 20260207000004_grant_service_role_access.sql ───
-- Grant service_role full access to profiles table to allow admin operations
-- This is required for migrations and admin API calls to work correctly

-- Ensure service role can bypass RLS
GRANT ALL ON "public"."profiles" TO service_role;

-- Also grant on tenant_subscription for completeness  
GRANT ALL ON "public"."tenant_subscription" TO service_role;
GRANT ALL ON "public"."notifications" TO service_role;

-- ─── 20260207000005_grant_user_roles_access.sql ───
-- Grant service_role full access to user_roles table for admin operations
GRANT ALL ON "public"."user_roles" TO service_role;

-- ─── 20260207000006_fix_get_user_tenant_id.sql ───
-- Migration: Fix get_user_tenant_id() to query profiles table
-- Purpose: The RLS helper function was querying public.users but the app 
--          stores user data in public.profiles. This caused 403 Forbidden 
--          errors on tables like notifications.

-- Drop and recreate the function to query profiles instead of users
CREATE OR REPLACE FUNCTION public.get_user_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM public.profiles WHERE id = (SELECT auth.uid());
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';

-- Also update the notifications policy to allow users to see their own notifications
-- even if they don't have a tenant_id match (useful for recipient_id based access)
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications FOR SELECT USING (
  recipient_id = (SELECT auth.uid())
  OR tenant_id = public.get_user_tenant_id() 
  OR public.is_platform_admin()
);

-- Add a comment for documentation
COMMENT ON FUNCTION public.get_user_tenant_id() IS 
  'Returns the tenant_id of the currently authenticated user from the profiles table';

-- ─── 20260207000007_create_feature_flags_and_fix_platform_rls.sql ───
-- Migration: Create feature_flags table and fix platform admin RLS
-- Purpose: Fix the 403 errors on PlatformDashboard and create missing feature_flags table

-- ============================================================================
-- 1. CREATE FEATURE_FLAGS TABLE (platform-level feature flags)
-- ============================================================================

CREATE TABLE IF NOT EXISTS "public"."feature_flags" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" VARCHAR(100) NOT NULL UNIQUE,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "conditions" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id")
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_feature_flags_key ON public.feature_flags (key);
CREATE INDEX IF NOT EXISTS idx_feature_flags_is_enabled ON public.feature_flags (is_enabled);

-- Enable RLS
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

-- Platform admins can read and modify feature flags
CREATE POLICY feature_flags_select ON public.feature_flags FOR SELECT 
    USING (public.is_platform_admin() OR true); -- Reading flags is allowed for all authenticated users

CREATE POLICY feature_flags_modify ON public.feature_flags FOR ALL 
    USING (public.is_platform_admin());

-- Seed initial feature flags from the code definitions
INSERT INTO public.feature_flags (key, name, description, is_enabled) VALUES
    ('per_schema_isolation', 'Per Schema Isolation', 'Enable per-tenant schema isolation', true),
    ('entitlements_v1', 'Entitlements V1', 'Enable entitlements and quota system', true),
    ('otp_signup', 'OTP Signup', 'Enable OTP-based signup flow', true),
    ('platform_console', 'Platform Console', 'Enable platform admin console', true),
    ('networks_flow', 'Networks Flow', 'Enable school networks feature', true),
    ('payments_skeleton', 'Payments Skeleton', 'Enable payments infrastructure', true),
    ('consents_enforcement', 'Consents Enforcement', 'Enforce user consent requirements', true),
    ('payments_webhooks', 'Payments Webhooks', 'Enable payment webhook processing', false),
    ('offline_packs', 'Offline Packs', 'Enable offline data packs', false),
    ('analytics_kpis', 'Analytics KPIs', 'Enable advanced analytics dashboards', false),
    ('multilingual_packs', 'Multilingual Packs', 'Enable multilingual support', false)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- 2. FIX RLS FOR PLATFORM ADMIN ACCESS
-- ============================================================================

-- Update tenants policy to allow platform admins full access
DROP POLICY IF EXISTS tenants_select ON public.tenants;
CREATE POLICY tenants_select ON public.tenants FOR SELECT USING (
  id = public.get_user_tenant_id() 
  OR public.is_platform_admin()
);

-- Ensure tenant_subscription table has proper RLS for platform admins
ALTER TABLE public.tenant_subscription ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_subscription_select ON public.tenant_subscription;
CREATE POLICY tenant_subscription_select ON public.tenant_subscription FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() 
  OR public.is_platform_admin()
);

DROP POLICY IF EXISTS tenant_subscription_modify ON public.tenant_subscription;
CREATE POLICY tenant_subscription_modify ON public.tenant_subscription FOR ALL USING (
  public.is_platform_admin()
);

-- ============================================================================
-- 3. RETIRED TEST-ACCOUNT ROLE SEED
-- ============================================================================

-- NEUTRALISED 2026-08-25 — SECURITY INCIDENT.
-- This section used to grant a hard-coded test identity an unscoped
-- platform_admin role during production migration replay. That identity was
-- part of the 2026-02-07 test-account incident documented in
-- 20260207000003_assign_role_to_test_user.sql. Role fixtures belong in
-- scripts/dev-seed/, never in production migrations. The exact historical
-- grant is revoked by 20260825143000_revoke_retired_test_platform_admin_grant.sql.
-- Do not restore a user_roles write here; gate [16] enforces INV-SEC-001.
SELECT 1 WHERE false;

-- ============================================================================
-- 4. FIX PLAN_CATALOG RLS FOR PLATFORM DASHBOARD QUERIES
-- ============================================================================

ALTER TABLE public.plan_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plan_catalog_select ON public.plan_catalog;
CREATE POLICY plan_catalog_select ON public.plan_catalog FOR SELECT USING (
  true -- Plan catalog is public readable
);

CREATE POLICY plan_catalog_modify ON public.plan_catalog FOR ALL USING (
  public.is_platform_admin()
);

-- Add comment for documentation
COMMENT ON TABLE public.feature_flags IS 'Platform-level feature flags for toggling functionality';

-- ─── 20260207000008_fix_rls_circular_dependency.sql ───
-- Migration: Fix RLS circular dependency in helper functions
-- Purpose: The is_platform_admin() and is_org_admin() functions query user_roles
--          but user_roles has RLS that calls these functions - circular dependency.
--          Fix by ensuring the helper functions run as SECURITY DEFINER and 
--          bypass RLS when checking roles.

-- ============================================================================
-- 1. RECREATE HELPER FUNCTIONS WITH PROPER SECURITY
-- ============================================================================

-- Drop and recreate is_platform_admin to bypass RLS when checking roles
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN AS $$
DECLARE
  result BOOLEAN;
BEGIN
  -- Use SECURITY DEFINER to bypass RLS on user_roles table
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
    AND ur.role IN ('platform_admin', 'super_admin')
  ) INTO result;
  RETURN COALESCE(result, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- Drop and recreate is_org_admin to bypass RLS when checking roles
CREATE OR REPLACE FUNCTION public.is_org_admin()
RETURNS BOOLEAN AS $$
DECLARE
  result BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
    AND ur.role IN ('admin', 'owner', 'principal', 'org_admin', 'school_admin')
  ) INTO result;
  RETURN COALESCE(result, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- ============================================================================
-- 2. GRANT EXECUTE PERMISSIONS ON HELPER FUNCTIONS
-- ============================================================================

GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id() TO authenticated;

-- ============================================================================
-- 3. SIMPLIFY USER_ROLES SELECT POLICY
-- ============================================================================

-- Drop existing policy and recreate with simpler logic
DROP POLICY IF EXISTS user_roles_select ON public.user_roles;

-- Users can always read their own roles
-- Platform admins can read all roles (checked via SECURITY DEFINER function)
-- Tenant members can read roles within their tenant
CREATE POLICY user_roles_select ON public.user_roles FOR SELECT USING (
  user_id = auth.uid()  -- Always allow reading own roles
  OR public.is_platform_admin()  -- Platform admins see all
  OR (tenant_id IS NOT NULL AND tenant_id = public.get_user_tenant_id())  -- Same tenant
);

-- Add comment for documentation
COMMENT ON FUNCTION public.is_platform_admin() IS 
  'Checks if current user has platform_admin or super_admin role. Uses SECURITY DEFINER to bypass RLS.';
COMMENT ON FUNCTION public.is_org_admin() IS 
  'Checks if current user has org admin role. Uses SECURITY DEFINER to bypass RLS.';

-- ─── 20260207000009_fix_platform_admin_rls_with_check.sql ───
-- Migration: Fix feature_flags RLS policy WITH CHECK clause
-- Purpose: The feature_flags_modify policy uses FOR ALL with USING but needs WITH CHECK for INSERT/UPDATE
-- Also add policies for other platform admin tables

-- ============================================================================
-- 1. FIX FEATURE_FLAGS RLS POLICY
-- ============================================================================

-- Drop existing policy that's missing WITH CHECK
DROP POLICY IF EXISTS feature_flags_modify ON public.feature_flags;

-- Recreate with both USING (for SELECT/DELETE) and WITH CHECK (for INSERT/UPDATE)
CREATE POLICY feature_flags_modify ON public.feature_flags FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 2. FIX PLAN_CATALOG RLS POLICY (missing WITH CHECK)
-- ============================================================================

DROP POLICY IF EXISTS plan_catalog_modify ON public.plan_catalog;

CREATE POLICY plan_catalog_modify ON public.plan_catalog FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 3. ADD RLS FOR PLAN_FEATURES TABLE
-- ============================================================================

-- Enable RLS on plan_features if not already
ALTER TABLE public.plan_features ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plan_features_select ON public.plan_features;
CREATE POLICY plan_features_select ON public.plan_features FOR SELECT 
    USING (true);  -- Plan features readable by all authenticated

DROP POLICY IF EXISTS plan_features_modify ON public.plan_features;
CREATE POLICY plan_features_modify ON public.plan_features FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 4. ADD RLS FOR TENANT_SUBSCRIPTION MODIFY POLICY WITH CHECK
-- ============================================================================

DROP POLICY IF EXISTS tenant_subscription_modify ON public.tenant_subscription;

CREATE POLICY tenant_subscription_modify ON public.tenant_subscription FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 5. ADD RLS FOR AUDIT_LOGS TABLE
-- ============================================================================

DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'audit_logs') THEN
        ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS audit_logs_select ON public.audit_logs;
        CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT 
            USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());
        
        DROP POLICY IF EXISTS audit_logs_insert ON public.audit_logs;
        CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT 
            WITH CHECK (true);  -- Audit logs can be inserted by any authenticated user
    END IF;
END $$;

-- ============================================================================
-- 6. ENSURE TENANTS MODIFY POLICY EXISTS FOR PLATFORM ADMINS
-- ============================================================================

DROP POLICY IF EXISTS tenants_modify ON public.tenants;

CREATE POLICY tenants_modify ON public.tenants FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- Add comments
COMMENT ON POLICY feature_flags_modify ON public.feature_flags IS 
    'Platform admins can create, update, delete feature flags';

-- ─── 20260207000010_seed_test_users_with_roles.sql ───
-- NEUTRALISED 2026-08-25 — SECURITY INCIDENT. This migration is now a NO-OP.
--
-- WHAT IT USED TO DO
-- It created or reactivated a hard-coded Demo tenant, then granted role=admin
-- to every profile that happened to have no user_roles row. A NULL-tenant
-- profile was silently attached to the Demo tenant. This was a production-wide
-- authorization mutation disguised as an E2E fixture.
--
-- WHY IT IS NOT REVERSED IN BULK
-- The original rows carry no provenance that can distinguish this seed from a
-- later legitimate admin grant. Guessing would revoke real administrators.
-- The unsafe replay source is therefore neutralised here; the separately
-- identifiable unscoped platform-admin grant from the same incident is revoked
-- by 20260825143000_revoke_retired_test_platform_admin_grant.sql.
--
-- Test tenants and roles already live in scripts/dev-seed/test-users.local.sql,
-- outside the migration queue. Do not restore role seeding here; gate [16]
-- enforces INV-SEC-001.

SELECT 1 WHERE false;

-- ─── 20260208000001_add_plan_instances_rls.sql ───
-- Migration: Add RLS policies for plan_instances table
-- Purpose: Fix 400 error when querying plan_instances on Settings page
-- The plan_instances table needs proper RLS policies for tenant admins

-- ============================================================================
-- 1. ENABLE RLS ON PLAN_INSTANCES
-- ============================================================================

ALTER TABLE public.plan_instances ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. ADD SELECT POLICY FOR PLAN_INSTANCES
-- Users can view their own tenant's plan instances
-- ============================================================================

DROP POLICY IF EXISTS plan_instances_select ON public.plan_instances;
CREATE POLICY plan_instances_select ON public.plan_instances FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() 
  OR public.is_platform_admin()
);

-- ============================================================================
-- 3. ADD MODIFY POLICY FOR PLAN_INSTANCES (Platform Admin Only)
-- ============================================================================

DROP POLICY IF EXISTS plan_instances_modify ON public.plan_instances;
CREATE POLICY plan_instances_modify ON public.plan_instances FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 4. ENSURE PLAN_TEMPLATES HAS SELECT POLICY
-- Plan templates should be readable by all authenticated users
-- ============================================================================

ALTER TABLE public.plan_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plan_templates_select ON public.plan_templates;
CREATE POLICY plan_templates_select ON public.plan_templates FOR SELECT USING (true);

DROP POLICY IF EXISTS plan_templates_modify ON public.plan_templates;
CREATE POLICY plan_templates_modify ON public.plan_templates FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 5. GRANT SERVICE ROLE ACCESS
-- ============================================================================

GRANT ALL ON public.plan_instances TO service_role;
GRANT ALL ON public.plan_templates TO service_role;

-- Add comment
COMMENT ON POLICY plan_instances_select ON public.plan_instances IS 
    'Users can view their own tenant plan instances, platform admins can view all';

-- ─── 20260208001000_seed_all_test_users.sql ───
-- NEUTRALISED 2026-07-27 — SECURITY INCIDENT. This migration is now a NO-OP.
--
-- WHAT IT USED TO DO
-- It created 56 auth.users rows that all shared ONE password, written in
-- cleartext in this file's own header, each with email_confirmed_at = now() so
-- they were immediately usable — including test.platform_admin@brightpath.app
-- granted role = platform_admin with tenant_id = NULL, an UNSCOPED platform
-- administrator over every tenant.
--
-- WHY IT REACHED PRODUCTION
-- It had no environment guard of any kind, and supabase/migrations is the only
-- sanctioned path for DB changes (CLAUDE.md rule 5), so `supabase db push`
-- applied it to prod like any other migration. Verified against the live
-- database on 2026-07-27: 56 seeded users present, the platform_admin present,
-- version 20260208001000 recorded in supabase_migrations.schema_migrations.
-- Nothing in this repo had ever audited supabase/migrations — no candidate
-- generator globs it, every semgrep rule is `languages: [ts]`, and
-- guard-invariants.mjs classifies .sql as a doc.
--
-- REMEDIATION APPLIED
--   * production: all 56 accounts set banned_until = 'infinity' with randomised
--     passwords. Re-queried after the change: 0 usable, 0 still on the old
--     password. Reversible — lift the ban and reset if an account is wanted.
--     Their last_sign_in_at equalled created_at exactly (seed artefacts), so
--     there is no evidence any were ever used by a human.
--   * this file: emptied. It stays present, with its original timestamp, so the
--     already-recorded migration history stays consistent and a fresh
--     `supabase db push` still succeeds — it simply creates nothing.
--   * the seed itself: moved to scripts/dev-seed/test-users.local.sql, outside
--     the migrations directory where nothing auto-applies it, with the password
--     turned into a required psql variable instead of a committed literal.
--
-- Do not restore SQL to this file. Never put a credential in a migration:
-- anything under supabase/migrations must be assumed to run in production.

SELECT 1 WHERE false;

-- ─── 20260216000001_add_updated_at_triggers_and_indexes.sql ───
-- ============================================================
-- Migration: Add updated_at auto-update triggers and missing indexes
-- Date: 2026-02-16
-- Purpose: 
--   1. Create a reusable trigger function for auto-updating updated_at
--   2. Apply it to all tables that have an updated_at column
--   3. Add missing unique constraints
--   4. Add missing composite indexes for common query patterns
-- ============================================================

-- ============================================================
-- 1. CREATE REUSABLE TRIGGER FUNCTION
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 2. APPLY updated_at TRIGGER TO ALL TABLES WITH updated_at COLUMN
-- ============================================================
-- This uses a DO block to dynamically find all tables with updated_at
-- and create triggers for them (skipping tables that already have one).
DO $$
DECLARE
    tbl RECORD;
    trigger_name TEXT;
BEGIN
    FOR tbl IN
        SELECT table_schema, table_name
        FROM information_schema.columns
        WHERE column_name = 'updated_at'
          AND table_schema = 'public'
          AND table_name NOT IN ('schema_migrations')
        ORDER BY table_name
    LOOP
        trigger_name := 'trigger_set_updated_at_' || tbl.table_name;
        
        -- Drop existing trigger if it exists (idempotent)
        EXECUTE format(
            'DROP TRIGGER IF EXISTS %I ON %I.%I',
            trigger_name, tbl.table_schema, tbl.table_name
        );
        
        -- Create the trigger
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE UPDATE ON %I.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
            trigger_name, tbl.table_schema, tbl.table_name
        );
        
        RAISE NOTICE 'Created updated_at trigger on %.%', tbl.table_schema, tbl.table_name;
    END LOOP;
END;
$$;

-- ============================================================
-- 3. ADD MISSING UNIQUE CONSTRAINTS
-- ============================================================

-- Students: admission_number must be unique per tenant
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'uq_students_tenant_admission_number'
    ) THEN
        ALTER TABLE public.students
        ADD CONSTRAINT uq_students_tenant_admission_number
        UNIQUE (tenant_id, admission_number);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add uq_students_tenant_admission_number: %', SQLERRM;
END;
$$;

-- Users: email must be unique across system (already may exist)
-- user_roles: one role per user per tenant (prevent duplicate assignments)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'uq_user_roles_user_role_tenant'
    ) THEN
        ALTER TABLE public.user_roles
        ADD CONSTRAINT uq_user_roles_user_role_tenant
        UNIQUE (user_id, role, tenant_id);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add uq_user_roles_user_role_tenant: %', SQLERRM;
END;
$$;

-- Invoices: invoice_number must be unique per tenant
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'uq_invoices_tenant_invoice_number'
    ) THEN
        ALTER TABLE public.invoices
        ADD CONSTRAINT uq_invoices_tenant_invoice_number
        UNIQUE (tenant_id, invoice_number);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add uq_invoices_tenant_invoice_number: %', SQLERRM;
END;
$$;

-- ============================================================
-- 4. ADD MISSING COMPOSITE INDEXES FOR COMMON QUERIES
-- ============================================================

-- Students: Common query pattern is filter by tenant + status + name
CREATE INDEX IF NOT EXISTS idx_students_tenant_status
    ON public.students (tenant_id, current_status);

CREATE INDEX IF NOT EXISTS idx_students_tenant_status_created
    ON public.students (tenant_id, current_status, created_at DESC);

-- Attendance: Common query is by class + date
CREATE INDEX IF NOT EXISTS idx_attendance_records_class_date
    ON public.attendance_records (class_id, date);

CREATE INDEX IF NOT EXISTS idx_attendance_entries_student
    ON public.attendance_entries (student_id);

-- Grades: Common query is by student + subject + term
CREATE INDEX IF NOT EXISTS idx_grades_student_subject
    ON public.grades (student_id, subject_id);

CREATE INDEX IF NOT EXISTS idx_grades_student_term
    ON public.grades (student_id, term_id);

-- Invoices: Common query is by student + status
CREATE INDEX IF NOT EXISTS idx_invoices_student_status
    ON public.invoices (student_id, status);

CREATE INDEX IF NOT EXISTS idx_invoices_tenant_status_due
    ON public.invoices (tenant_id, status, due_date);

-- Payments: Common query is by invoice + status
CREATE INDEX IF NOT EXISTS idx_payments_invoice_status
    ON public.payments (invoice_id, status);

CREATE INDEX IF NOT EXISTS idx_payments_tenant_created
    ON public.payments (tenant_id, created_at DESC);

-- Messages: Common query is by recipient + read status (already handled by Prisma)

-- Audit logs: Common query is by tenant + timestamp
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created
    ON public.audit_logs (tenant_id, created_at DESC);

-- User roles: Common query is by user
CREATE INDEX IF NOT EXISTS idx_user_roles_user
    ON public.user_roles (user_id);

-- Timetable slots: Common query is by tenant + day
CREATE INDEX IF NOT EXISTS idx_timetable_slots_tenant_day
    ON public.timetable_slots (tenant_id, day_of_week);

-- ============================================================
-- 5. ADD CHECK CONSTRAINTS FOR ENUM-LIKE COLUMNS
-- ============================================================

-- Students: validate status values
DO $$
BEGIN
    ALTER TABLE public.students
    ADD CONSTRAINT chk_students_status
    CHECK (current_status IN ('active', 'inactive', 'graduated', 'transferred', 'suspended', 'expelled', 'withdrawn', 'deceased'));
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_students_status: %', SQLERRM;
END;
$$;

-- Invoices: validate status values
DO $$
BEGIN
    ALTER TABLE public.invoices
    ADD CONSTRAINT chk_invoices_status
    CHECK (status IN ('draft', 'sent', 'pending', 'paid', 'partial', 'overdue', 'cancelled', 'void', 'refunded'));
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_invoices_status: %', SQLERRM;
END;
$$;

-- Payments: validate status values
DO $$
BEGIN
    ALTER TABLE public.payments
    ADD CONSTRAINT chk_payments_status
    CHECK (status IN ('pending', 'completed', 'failed', 'cancelled', 'refunded', 'verified'));
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_payments_status: %', SQLERRM;
END;
$$;

-- Payments: amount must be positive
DO $$
BEGIN
    ALTER TABLE public.payments
    ADD CONSTRAINT chk_payments_amount_positive
    CHECK (amount > 0);
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_payments_amount_positive: %', SQLERRM;
END;
$$;

-- Grades: score must not exceed max_score
DO $$
BEGIN
    ALTER TABLE public.grades
    ADD CONSTRAINT chk_grades_score_range
    CHECK (score >= 0 AND (max_score IS NULL OR score <= max_score));
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_grades_score_range: %', SQLERRM;
END;
$$;

-- ─── 20260228064803_fix_db_linter_warnings.sql ───
-- Migration: Fix database linter warnings (performance & security)
-- 1. auth_rls_initplan: Wrap auth.uid() in (select auth.uid()) to avoid row-by-row re-evaluation
-- 2. multiple_permissive_policies: Break down 'FOR ALL' policies into INSERT, UPDATE, DELETE to avoid overlapping SELECT
-- 3. rls_policy_always_true: Change WITH CHECK (true) to WITH CHECK (auth.uid() IS NOT NULL)

-- ============================================================================
-- 1. FIX AUTH_RLS_INITPLAN WARNINGS
-- ============================================================================

-- Fix tenant_subscription policies
DROP POLICY IF EXISTS "Users can view own tenant subscription" ON "public"."tenant_subscription";
CREATE POLICY "Users can view own tenant subscription"
  ON "public"."tenant_subscription"
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can manage own tenant subscription" ON "public"."tenant_subscription";
CREATE POLICY "Users can manage own tenant subscription"
  ON "public"."tenant_subscription"
  FOR UPDATE
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())
    )
  );

-- Fix user_roles policy
DROP POLICY IF EXISTS user_roles_select ON public.user_roles;
CREATE POLICY user_roles_select ON public.user_roles FOR SELECT USING (
  user_id = (select auth.uid())  -- Always allow reading own roles
  OR public.is_platform_admin()  -- Platform admins see all
  OR (tenant_id IS NOT NULL AND tenant_id = public.get_user_tenant_id())  -- Same tenant
);

-- ============================================================================
-- 2. FIX MULTIPLE_PERMISSIVE_POLICIES (Overlapping FOR ALL and SELECT)
-- ============================================================================

-- Feature Flags
DROP POLICY IF EXISTS feature_flags_modify ON public.feature_flags;
CREATE POLICY feature_flags_insert ON public.feature_flags FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY feature_flags_update ON public.feature_flags FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY feature_flags_delete ON public.feature_flags FOR DELETE USING (public.is_platform_admin());

-- Plan Catalog
DROP POLICY IF EXISTS plan_catalog_modify ON public.plan_catalog;
CREATE POLICY plan_catalog_insert ON public.plan_catalog FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_catalog_update ON public.plan_catalog FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_catalog_delete ON public.plan_catalog FOR DELETE USING (public.is_platform_admin());

-- Plan Features
DROP POLICY IF EXISTS plan_features_modify ON public.plan_features;
CREATE POLICY plan_features_insert ON public.plan_features FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_features_update ON public.plan_features FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_features_delete ON public.plan_features FOR DELETE USING (public.is_platform_admin());

-- Plan Templates
DROP POLICY IF EXISTS plan_templates_modify ON public.plan_templates;
CREATE POLICY plan_templates_insert ON public.plan_templates FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_templates_update ON public.plan_templates FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_templates_delete ON public.plan_templates FOR DELETE USING (public.is_platform_admin());

-- Plan Instances -> overlapping with SELECT, DELETE, INSERT, UPDATE.
-- The plan_instances_modify policy overlaps with all of them.
DROP POLICY IF EXISTS plan_instances_modify ON public.plan_instances;
-- We still want platform admin to be able to do all these, but we don't need a single FOR ALL policy.
-- Actually, if we just define separate policies for platform admin, it still overlaps with tenant_insert, etc.
-- But the linter specifically complains about multiple permissive policies on the same command.
-- Having platform_admin and tenant_admin BOTH have INSERT policies means 2 policies for INSERT. That's fine, sometimes required.
-- It's mostly the FOR ALL overlapping with FOR SELECT that causes massive issues because EVERY SELECT evaluates both.
CREATE POLICY plan_instances_admin_insert ON public.plan_instances FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_instances_admin_update ON public.plan_instances FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_instances_admin_delete ON public.plan_instances FOR DELETE USING (public.is_platform_admin());
-- Don't create an admin_select because they can already probably select? Wait, plan_instances_select covers everyone?
-- Let's define an explicit select if needed. The original had:
-- plan_instances_select FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()) -- roughly.
-- I'll just skip SELECT for admin here if it's already covered, or add it specifically.
-- The previous plan_instances_modify FOR ALL covered SELECT.
-- Let's just make sure platform admin can select:
CREATE POLICY plan_instances_admin_select ON public.plan_instances FOR SELECT USING (public.is_platform_admin());

-- Tenant Subscription (already dropped "Users can manage own...", let's also fix the PLATFORM ADMIN overlap)
DROP POLICY IF EXISTS tenant_subscription_modify ON public.tenant_subscription;
CREATE POLICY tenant_subscription_admin_insert ON public.tenant_subscription FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY tenant_subscription_admin_update ON public.tenant_subscription FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY tenant_subscription_admin_delete ON public.tenant_subscription FOR DELETE USING (public.is_platform_admin());
CREATE POLICY tenant_subscription_admin_select ON public.tenant_subscription FOR SELECT USING (public.is_platform_admin());

-- Tenants
DROP POLICY IF EXISTS tenants_modify ON public.tenants;
CREATE POLICY tenants_admin_insert ON public.tenants FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY tenants_admin_update ON public.tenants FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY tenants_admin_delete ON public.tenants FOR DELETE USING (public.is_platform_admin());
-- tenants_select already handles public/authenticated reading. Platform admins need full read access.
CREATE POLICY tenants_admin_select ON public.tenants FOR SELECT USING (public.is_platform_admin());

-- ============================================================================
-- 3. FIX RLS_POLICY_ALWAYS_TRUE WARNING
-- ============================================================================

-- Fix audit_logs
DROP POLICY IF EXISTS audit_logs_insert ON public.audit_logs;
CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT 
    WITH CHECK ((select auth.uid()) IS NOT NULL);

-- ─── 20260228064804_fix_remaining_db_linter_warnings.sql ───
-- Migration: Fix Remaining Database Linter Warnings
-- Date: 2026-02-28
-- Purpose:
-- 1. function_search_path_mutable: Secure search_path on set_updated_at function
-- 2. duplicate_index: Remove manually created indexes that overlap with Prisma-managed ones
-- 3. multiple_permissive_policies: Combine fragmented RLS policies into consolidated ones using OR

-- ============================================================================
-- 1. SECURE FUNCTION SEARCH PATH
-- ============================================================================
ALTER FUNCTION public.set_updated_at() SET search_path = '';

-- ============================================================================
-- 2. REMOVE DUPLICATE INDEXES & CONSTRAINTS
-- ============================================================================
DROP INDEX IF EXISTS public.idx_attendance_records_class_date;
DROP INDEX IF EXISTS public.idx_audit_logs_tenant_created;
DROP INDEX IF EXISTS public.idx_grades_student_term;
DROP INDEX IF EXISTS public.idx_invoices_tenant_status_due;

-- Remove duplicate unique constraints added manually that Prisma already enforces
ALTER TABLE IF EXISTS public.invoices DROP CONSTRAINT IF EXISTS uq_invoices_tenant_invoice_number;
ALTER TABLE IF EXISTS public.students DROP CONSTRAINT IF EXISTS uq_students_tenant_admission_number;

-- ============================================================================
-- 3. CONSOLIDATE MULTIPLE PERMISSIVE POLICIES
-- ============================================================================

-- A. PLAN INSTANCES
DROP POLICY IF EXISTS plan_instances_admin_delete ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_tenant_delete ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_admin_insert ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_tenant_insert ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_admin_select ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_tenant_select ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_select ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_admin_update ON public.plan_instances;
DROP POLICY IF EXISTS plan_instances_tenant_update ON public.plan_instances;

CREATE POLICY plan_instances_delete ON public.plan_instances FOR DELETE 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY plan_instances_insert ON public.plan_instances FOR INSERT 
WITH CHECK (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY plan_instances_select ON public.plan_instances FOR SELECT 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY plan_instances_update ON public.plan_instances FOR UPDATE 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id()) 
WITH CHECK (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

-- B. TENANT SUBSCRIPTION
DROP POLICY IF EXISTS "Users can manage own tenant subscription" ON public.tenant_subscription;
DROP POLICY IF EXISTS "Users can view own tenant subscription" ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_admin_delete ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_tenant_delete ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_admin_insert ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_tenant_insert ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_admin_select ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_tenant_select ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_select ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_admin_update ON public.tenant_subscription;
DROP POLICY IF EXISTS tenant_subscription_tenant_update ON public.tenant_subscription;

CREATE POLICY tenant_subscription_delete ON public.tenant_subscription FOR DELETE 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY tenant_subscription_insert ON public.tenant_subscription FOR INSERT 
WITH CHECK (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY tenant_subscription_select ON public.tenant_subscription FOR SELECT 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

CREATE POLICY tenant_subscription_update ON public.tenant_subscription FOR UPDATE 
USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id()) 
WITH CHECK (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());

-- C. TENANTS
DROP POLICY IF EXISTS tenants_admin_delete ON public.tenants;
DROP POLICY IF EXISTS tenants_delete ON public.tenants;
DROP POLICY IF EXISTS tenants_admin_insert ON public.tenants;
DROP POLICY IF EXISTS tenants_insert ON public.tenants;
DROP POLICY IF EXISTS tenants_admin_select ON public.tenants;
DROP POLICY IF EXISTS tenants_select ON public.tenants;
DROP POLICY IF EXISTS tenants_admin_update ON public.tenants;
DROP POLICY IF EXISTS tenants_update ON public.tenants;

CREATE POLICY tenants_delete ON public.tenants FOR DELETE 
USING (public.is_platform_admin());

CREATE POLICY tenants_insert ON public.tenants FOR INSERT 
WITH CHECK (public.is_platform_admin());

CREATE POLICY tenants_select ON public.tenants FOR SELECT 
USING (public.is_platform_admin() OR id = public.get_user_tenant_id());

CREATE POLICY tenants_update ON public.tenants FOR UPDATE 
USING (public.is_platform_admin()) 
WITH CHECK (public.is_platform_admin());

-- ─── 20260321000001_enable_rls_on_remaining_tables.sql ───
-- Migration: Enable RLS on all 49 remaining tables
-- Audit A1.1: Database RLS Coverage
-- Date: 2026-03-21
-- Categories: PLATFORM_GLOBAL (read-all, write-admin), USER_OWNS (user_id=auth.uid()), FK_PARENT (via parent table)

BEGIN;

-- ============================================================
-- CATEGORY 1: PLATFORM/GLOBAL TABLES (12 tables)
-- Policy: Anyone can read, only platform_admin can write
-- ============================================================

ALTER TABLE analytics_monthly_metrics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "analytics_monthly_metrics_read" ON analytics_monthly_metrics;
CREATE POLICY "analytics_monthly_metrics_read" ON analytics_monthly_metrics FOR SELECT USING (true);
DROP POLICY IF EXISTS "analytics_monthly_metrics_write" ON analytics_monthly_metrics;
CREATE POLICY "analytics_monthly_metrics_write" ON analytics_monthly_metrics FOR ALL USING (public.is_platform_admin());

ALTER TABLE currency_rates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "currency_rates_read" ON currency_rates;
CREATE POLICY "currency_rates_read" ON currency_rates FOR SELECT USING (true);
DROP POLICY IF EXISTS "currency_rates_write" ON currency_rates;
CREATE POLICY "currency_rates_write" ON currency_rates FOR ALL USING (public.is_platform_admin());

ALTER TABLE department_presets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "department_presets_read" ON department_presets;
CREATE POLICY "department_presets_read" ON department_presets FOR SELECT USING (true);
DROP POLICY IF EXISTS "department_presets_write" ON department_presets;
CREATE POLICY "department_presets_write" ON department_presets FOR ALL USING (public.is_platform_admin());

ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "permissions_read" ON permissions;
CREATE POLICY "permissions_read" ON permissions FOR SELECT USING (true);
DROP POLICY IF EXISTS "permissions_write" ON permissions;
CREATE POLICY "permissions_write" ON permissions FOR ALL USING (public.is_platform_admin());

ALTER TABLE plan_definitions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "plan_definitions_read" ON plan_definitions;
CREATE POLICY "plan_definitions_read" ON plan_definitions FOR SELECT USING (true);
DROP POLICY IF EXISTS "plan_definitions_write" ON plan_definitions;
CREATE POLICY "plan_definitions_write" ON plan_definitions FOR ALL USING (public.is_platform_admin());

ALTER TABLE platform_payment_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "platform_payment_settings_read" ON platform_payment_settings;
CREATE POLICY "platform_payment_settings_read" ON platform_payment_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "platform_payment_settings_write" ON platform_payment_settings;
CREATE POLICY "platform_payment_settings_write" ON platform_payment_settings FOR ALL USING (public.is_platform_admin());

ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "platform_settings_read" ON platform_settings;
CREATE POLICY "platform_settings_read" ON platform_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "platform_settings_write" ON platform_settings;
CREATE POLICY "platform_settings_write" ON platform_settings FOR ALL USING (public.is_platform_admin());

ALTER TABLE pricing_tiers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pricing_tiers_read" ON pricing_tiers;
CREATE POLICY "pricing_tiers_read" ON pricing_tiers FOR SELECT USING (true);
DROP POLICY IF EXISTS "pricing_tiers_write" ON pricing_tiers;
CREATE POLICY "pricing_tiers_write" ON pricing_tiers FOR ALL USING (public.is_platform_admin());

ALTER TABLE subscription_addons ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "subscription_addons_read" ON subscription_addons;
CREATE POLICY "subscription_addons_read" ON subscription_addons FOR SELECT USING (true);
DROP POLICY IF EXISTS "subscription_addons_write" ON subscription_addons;
CREATE POLICY "subscription_addons_write" ON subscription_addons FOR ALL USING (public.is_platform_admin());

ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "subscription_plans_read" ON subscription_plans;
CREATE POLICY "subscription_plans_read" ON subscription_plans FOR SELECT USING (true);
DROP POLICY IF EXISTS "subscription_plans_write" ON subscription_plans;
CREATE POLICY "subscription_plans_write" ON subscription_plans FOR ALL USING (public.is_platform_admin());

ALTER TABLE supported_locales ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "supported_locales_read" ON supported_locales;
CREATE POLICY "supported_locales_read" ON supported_locales FOR SELECT USING (true);
DROP POLICY IF EXISTS "supported_locales_write" ON supported_locales;
CREATE POLICY "supported_locales_write" ON supported_locales FOR ALL USING (public.is_platform_admin());

ALTER TABLE system_health_metrics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "system_health_metrics_read" ON system_health_metrics;
CREATE POLICY "system_health_metrics_read" ON system_health_metrics FOR SELECT USING (public.is_platform_admin());
DROP POLICY IF EXISTS "system_health_metrics_write" ON system_health_metrics;
CREATE POLICY "system_health_metrics_write" ON system_health_metrics FOR ALL USING (public.is_platform_admin());

ALTER TABLE system_notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "system_notifications_read" ON system_notifications;
CREATE POLICY "system_notifications_read" ON system_notifications FOR SELECT USING (true);
DROP POLICY IF EXISTS "system_notifications_write" ON system_notifications;
CREATE POLICY "system_notifications_write" ON system_notifications FOR ALL USING (public.is_platform_admin());

ALTER TABLE verification_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "verification_codes_all" ON verification_codes;
CREATE POLICY "verification_codes_all" ON verification_codes FOR ALL USING (true);

-- ============================================================
-- CATEGORY 2: USER-OWNED TABLES (11 tables)
-- Policy: user can only access their own records
-- ============================================================

ALTER TABLE backup_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "backup_codes_user" ON backup_codes;
CREATE POLICY "backup_codes_user" ON backup_codes FOR ALL USING (user_id = (SELECT auth.uid()));

ALTER TABLE email_verification_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "email_verification_codes_user" ON email_verification_codes;
CREATE POLICY "email_verification_codes_user" ON email_verification_codes FOR ALL USING (user_id = (SELECT auth.uid()));

ALTER TABLE equipment_usage_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "equipment_usage_log_user" ON equipment_usage_log;
CREATE POLICY "equipment_usage_log_user" ON equipment_usage_log FOR ALL USING (user_id = (SELECT auth.uid()) OR public.is_platform_admin());

ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "login_attempts_user" ON login_attempts;
CREATE POLICY "login_attempts_user" ON login_attempts FOR SELECT USING (user_id = (SELECT auth.uid()) OR public.is_platform_admin());
DROP POLICY IF EXISTS "login_attempts_insert" ON login_attempts;
CREATE POLICY "login_attempts_insert" ON login_attempts FOR INSERT WITH CHECK (true);

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notification_preferences_user" ON notification_preferences;
CREATE POLICY "notification_preferences_user" ON notification_preferences FOR ALL USING (user_id = (SELECT auth.uid()));

ALTER TABLE otp_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "otp_codes_user" ON otp_codes;
CREATE POLICY "otp_codes_user" ON otp_codes FOR ALL USING (user_id = (SELECT auth.uid()));

ALTER TABLE trusted_devices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "trusted_devices_user" ON trusted_devices;
CREATE POLICY "trusted_devices_user" ON trusted_devices FOR ALL USING (user_id = (SELECT auth.uid()));

ALTER TABLE user_2fa ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_2fa_user" ON user_2fa;
CREATE POLICY "user_2fa_user" ON user_2fa FOR ALL USING (user_id = (SELECT auth.uid()));

ALTER TABLE user_accessibility_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_accessibility_preferences_user" ON user_accessibility_preferences;
CREATE POLICY "user_accessibility_preferences_user" ON user_accessibility_preferences FOR ALL USING (user_id = (SELECT auth.uid()));

ALTER TABLE user_locale_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_locale_preferences_user" ON user_locale_preferences;
CREATE POLICY "user_locale_preferences_user" ON user_locale_preferences FOR ALL USING (user_id = (SELECT auth.uid()));

ALTER TABLE user_mfa ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_mfa_user" ON user_mfa;
CREATE POLICY "user_mfa_user" ON user_mfa FOR ALL USING (user_id = (SELECT auth.uid()));

ALTER TABLE user_mfa_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_mfa_settings_user" ON user_mfa_settings;
CREATE POLICY "user_mfa_settings_user" ON user_mfa_settings FOR ALL USING (user_id = (SELECT auth.uid()));

-- ============================================================
-- CATEGORY 3: ORGANIZATION-SCOPED TABLES (2 tables)
-- Policy: members of the organization can access
-- ============================================================

ALTER TABLE org_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "org_users_member" ON org_users;
CREATE POLICY "org_users_member" ON org_users FOR SELECT USING (
  user_id = (SELECT auth.uid()) OR public.is_platform_admin()
);
DROP POLICY IF EXISTS "org_users_admin" ON org_users;
CREATE POLICY "org_users_admin" ON org_users FOR ALL USING (public.is_org_admin() OR public.is_platform_admin());

ALTER TABLE organization_billing_contacts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "org_billing_contacts_read" ON organization_billing_contacts;
CREATE POLICY "org_billing_contacts_read" ON organization_billing_contacts FOR SELECT USING (
  public.is_org_admin() OR public.is_platform_admin()
);
DROP POLICY IF EXISTS "org_billing_contacts_write" ON organization_billing_contacts;
CREATE POLICY "org_billing_contacts_write" ON organization_billing_contacts FOR ALL USING (
  public.is_org_admin() OR public.is_platform_admin()
);

-- ============================================================
-- CATEGORY 4: FK-PARENT SCOPED TABLES (20 tables)
-- These have FKs to tenant-scoped parent tables.
-- Policy: accessible if parent record is accessible (via service layer).
-- RLS uses permissive policy since the backend enforces scoping.
-- ============================================================

ALTER TABLE alumni_employment ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "alumni_employment_all" ON alumni_employment;
CREATE POLICY "alumni_employment_all" ON alumni_employment FOR ALL USING (true);

ALTER TABLE alumni_event_registrations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "alumni_event_registrations_all" ON alumni_event_registrations;
CREATE POLICY "alumni_event_registrations_all" ON alumni_event_registrations FOR ALL USING (true);

ALTER TABLE asset_maintenance ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "asset_maintenance_all" ON asset_maintenance;
CREATE POLICY "asset_maintenance_all" ON asset_maintenance FOR ALL USING (true);

ALTER TABLE asset_transfers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "asset_transfers_all" ON asset_transfers;
CREATE POLICY "asset_transfers_all" ON asset_transfers FOR ALL USING (true);

ALTER TABLE course_prerequisites ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "course_prerequisites_all" ON course_prerequisites;
CREATE POLICY "course_prerequisites_all" ON course_prerequisites FOR ALL USING (true);

ALTER TABLE credit_note_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "credit_note_applications_all" ON credit_note_applications;
CREATE POLICY "credit_note_applications_all" ON credit_note_applications FOR ALL USING (true);

ALTER TABLE forum_replies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "forum_replies_all" ON forum_replies;
CREATE POLICY "forum_replies_all" ON forum_replies FOR ALL USING (true);

ALTER TABLE forum_topics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "forum_topics_all" ON forum_topics;
CREATE POLICY "forum_topics_all" ON forum_topics FOR ALL USING (true);

ALTER TABLE message_recipients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "message_recipients_all" ON message_recipients;
CREATE POLICY "message_recipients_all" ON message_recipients FOR ALL USING (true);

ALTER TABLE partner_contacts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "partner_contacts_all" ON partner_contacts;
CREATE POLICY "partner_contacts_all" ON partner_contacts FOR ALL USING (true);

ALTER TABLE payment_allocations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "payment_allocations_all" ON payment_allocations;
CREATE POLICY "payment_allocations_all" ON payment_allocations FOR ALL USING (true);

ALTER TABLE payment_installments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "payment_installments_all" ON payment_installments;
CREATE POLICY "payment_installments_all" ON payment_installments FOR ALL USING (true);

ALTER TABLE plan_entitlements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "plan_entitlements_read" ON plan_entitlements;
CREATE POLICY "plan_entitlements_read" ON plan_entitlements FOR SELECT USING (true);
DROP POLICY IF EXISTS "plan_entitlements_write" ON plan_entitlements;
CREATE POLICY "plan_entitlements_write" ON plan_entitlements FOR ALL USING (public.is_platform_admin());

ALTER TABLE program_courses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "program_courses_all" ON program_courses;
CREATE POLICY "program_courses_all" ON program_courses FOR ALL USING (true);

ALTER TABLE quiz_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "quiz_attempts_all" ON quiz_attempts;
CREATE POLICY "quiz_attempts_all" ON quiz_attempts FOR ALL USING (true);

ALTER TABLE quiz_questions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "quiz_questions_all" ON quiz_questions;
CREATE POLICY "quiz_questions_all" ON quiz_questions FOR ALL USING (true);

ALTER TABLE research_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "research_members_all" ON research_members;
CREATE POLICY "research_members_all" ON research_members FOR ALL USING (true);

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "role_permissions_read" ON role_permissions;
CREATE POLICY "role_permissions_read" ON role_permissions FOR SELECT USING (true);
DROP POLICY IF EXISTS "role_permissions_write" ON role_permissions;
CREATE POLICY "role_permissions_write" ON role_permissions FOR ALL USING (public.is_platform_admin());

ALTER TABLE section_instructors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "section_instructors_all" ON section_instructors;
CREATE POLICY "section_instructors_all" ON section_instructors FOR ALL USING (true);

ALTER TABLE student_scholarships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "student_scholarships_all" ON student_scholarships;
CREATE POLICY "student_scholarships_all" ON student_scholarships FOR ALL USING (true);

ALTER TABLE thesis_examiners ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "thesis_examiners_all" ON thesis_examiners;
CREATE POLICY "thesis_examiners_all" ON thesis_examiners FOR ALL USING (true);

COMMIT;

-- ─── 20260321000002_add_tenant_id_to_fk_tables.sql ───
-- Migration: Add tenant_id to 20 FK-only tables for direct tenant scoping
-- Audit A1.2: tenant_id gaps
-- All tables currently have 0 rows, so no backfill needed
-- Date: 2026-03-21

BEGIN;

-- Add tenant_id column + index to each table
-- Using UUID type to match the tenants.id column

ALTER TABLE alumni_employment ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE alumni_event_registrations ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE asset_maintenance ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE asset_transfers ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE course_prerequisites ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE credit_note_applications ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE equipment_usage_log ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE forum_replies ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE forum_topics ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE message_recipients ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE partner_contacts ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE payment_allocations ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE payment_installments ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE program_courses ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE quiz_attempts ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE research_members ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE section_instructors ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE student_scholarships ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE thesis_examiners ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);

-- Create indexes for query performance
CREATE INDEX IF NOT EXISTS idx_alumni_employment_tenant ON alumni_employment(tenant_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_registrations_tenant ON alumni_event_registrations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_asset_maintenance_tenant ON asset_maintenance(tenant_id);
CREATE INDEX IF NOT EXISTS idx_asset_transfers_tenant ON asset_transfers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_prerequisites_tenant ON course_prerequisites(tenant_id);
CREATE INDEX IF NOT EXISTS idx_credit_note_applications_tenant ON credit_note_applications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_equipment_usage_log_tenant ON equipment_usage_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_forum_replies_tenant ON forum_replies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_forum_topics_tenant ON forum_topics(tenant_id);
CREATE INDEX IF NOT EXISTS idx_message_recipients_tenant ON message_recipients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_partner_contacts_tenant ON partner_contacts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_allocations_tenant ON payment_allocations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_installments_tenant ON payment_installments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_program_courses_tenant ON program_courses(tenant_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_tenant ON quiz_attempts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_quiz_questions_tenant ON quiz_questions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_research_members_tenant ON research_members(tenant_id);
CREATE INDEX IF NOT EXISTS idx_section_instructors_tenant ON section_instructors(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_scholarships_tenant ON student_scholarships(tenant_id);
CREATE INDEX IF NOT EXISTS idx_thesis_examiners_tenant ON thesis_examiners(tenant_id);

-- Now update RLS policies on these tables to use tenant_id directly
-- Drop the permissive USING(true) policies and replace with tenant-scoped ones

DROP POLICY IF EXISTS "alumni_employment_all" ON alumni_employment;
DROP POLICY IF EXISTS "alumni_employment_tenant" ON alumni_employment;
CREATE POLICY "alumni_employment_tenant" ON alumni_employment FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_event_registrations_all" ON alumni_event_registrations;
DROP POLICY IF EXISTS "alumni_event_registrations_tenant" ON alumni_event_registrations;
CREATE POLICY "alumni_event_registrations_tenant" ON alumni_event_registrations FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_maintenance_all" ON asset_maintenance;
DROP POLICY IF EXISTS "asset_maintenance_tenant" ON asset_maintenance;
CREATE POLICY "asset_maintenance_tenant" ON asset_maintenance FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_transfers_all" ON asset_transfers;
DROP POLICY IF EXISTS "asset_transfers_tenant" ON asset_transfers;
CREATE POLICY "asset_transfers_tenant" ON asset_transfers FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_prerequisites_all" ON course_prerequisites;
DROP POLICY IF EXISTS "course_prerequisites_tenant" ON course_prerequisites;
CREATE POLICY "course_prerequisites_tenant" ON course_prerequisites FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "credit_note_applications_all" ON credit_note_applications;
DROP POLICY IF EXISTS "credit_note_applications_tenant" ON credit_note_applications;
CREATE POLICY "credit_note_applications_tenant" ON credit_note_applications FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "forum_replies_all" ON forum_replies;
DROP POLICY IF EXISTS "forum_replies_tenant" ON forum_replies;
CREATE POLICY "forum_replies_tenant" ON forum_replies FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "forum_topics_all" ON forum_topics;
DROP POLICY IF EXISTS "forum_topics_tenant" ON forum_topics;
CREATE POLICY "forum_topics_tenant" ON forum_topics FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "message_recipients_all" ON message_recipients;
DROP POLICY IF EXISTS "message_recipients_tenant" ON message_recipients;
CREATE POLICY "message_recipients_tenant" ON message_recipients FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "partner_contacts_all" ON partner_contacts;
DROP POLICY IF EXISTS "partner_contacts_tenant" ON partner_contacts;
CREATE POLICY "partner_contacts_tenant" ON partner_contacts FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_allocations_all" ON payment_allocations;
DROP POLICY IF EXISTS "payment_allocations_tenant" ON payment_allocations;
CREATE POLICY "payment_allocations_tenant" ON payment_allocations FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_installments_all" ON payment_installments;
DROP POLICY IF EXISTS "payment_installments_tenant" ON payment_installments;
CREATE POLICY "payment_installments_tenant" ON payment_installments FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "program_courses_all" ON program_courses;
DROP POLICY IF EXISTS "program_courses_tenant" ON program_courses;
CREATE POLICY "program_courses_tenant" ON program_courses FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "quiz_attempts_all" ON quiz_attempts;
DROP POLICY IF EXISTS "quiz_attempts_tenant" ON quiz_attempts;
CREATE POLICY "quiz_attempts_tenant" ON quiz_attempts FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "quiz_questions_all" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_tenant" ON quiz_questions;
CREATE POLICY "quiz_questions_tenant" ON quiz_questions FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "research_members_all" ON research_members;
DROP POLICY IF EXISTS "research_members_tenant" ON research_members;
CREATE POLICY "research_members_tenant" ON research_members FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "section_instructors_all" ON section_instructors;
DROP POLICY IF EXISTS "section_instructors_tenant" ON section_instructors;
CREATE POLICY "section_instructors_tenant" ON section_instructors FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_scholarships_all" ON student_scholarships;
DROP POLICY IF EXISTS "student_scholarships_tenant" ON student_scholarships;
CREATE POLICY "student_scholarships_tenant" ON student_scholarships FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "thesis_examiners_all" ON thesis_examiners;
DROP POLICY IF EXISTS "thesis_examiners_tenant" ON thesis_examiners;
CREATE POLICY "thesis_examiners_tenant" ON thesis_examiners FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- equipment_usage_log already has user_id policy, add tenant policy too
DROP POLICY IF EXISTS "equipment_usage_log_user" ON equipment_usage_log;
DROP POLICY IF EXISTS "equipment_usage_log_tenant" ON equipment_usage_log;
CREATE POLICY "equipment_usage_log_tenant" ON equipment_usage_log FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

COMMIT;

-- ─── 20260323000001_messaging_tables.sql ───
-- ============================================================================
-- Batch 10.3: Real-time messaging infrastructure
-- Adds client_message_id for idempotency, message_read_receipts table,
-- RLS policies for conversations/messages/participants, and additional indexes.
-- ============================================================================

-- 1. Add client_message_id column to conversation_messages for idempotency
ALTER TABLE public.conversation_messages
  ADD COLUMN IF NOT EXISTS client_message_id text;

-- Unique constraint: one client_message_id per sender per conversation
CREATE UNIQUE INDEX IF NOT EXISTS idx_conv_messages_client_msg_id
  ON public.conversation_messages (conversation_id, sender_id, client_message_id)
  WHERE client_message_id IS NOT NULL;

-- Additional index for cursor-based pagination (conversation + created_at desc)
CREATE INDEX IF NOT EXISTS idx_conv_messages_conv_created
  ON public.conversation_messages (conversation_id, created_at DESC);

-- Index for sender lookups
CREATE INDEX IF NOT EXISTS idx_conv_messages_sender
  ON public.conversation_messages (sender_id);

-- Index for tenant scoping
CREATE INDEX IF NOT EXISTS idx_conv_messages_tenant
  ON public.conversation_messages (tenant_id);

-- 2. Create message_read_receipts table
CREATE TABLE IF NOT EXISTS public.message_read_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  last_read_message_id uuid NOT NULL REFERENCES public.conversation_messages(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_msg_read_receipts_conv
  ON public.message_read_receipts (conversation_id);
CREATE INDEX IF NOT EXISTS idx_msg_read_receipts_user
  ON public.message_read_receipts (user_id);
CREATE INDEX IF NOT EXISTS idx_msg_read_receipts_tenant
  ON public.message_read_receipts (tenant_id);

-- 3. Additional indexes on conversation_participants
CREATE INDEX IF NOT EXISTS idx_conv_participants_user
  ON public.conversation_participants (user_id);
CREATE INDEX IF NOT EXISTS idx_conv_participants_tenant
  ON public.conversation_participants (tenant_id);

-- ============================================================================
-- 4. Enable RLS on all messaging tables
-- ============================================================================

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_read_receipts ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. RLS Policies
-- ============================================================================

-- Helper: check if user is a participant of a conversation
-- (used in policies below via subquery to avoid function overhead)

-- ── conversations ──────────────────────────────────────────────────────

-- Users can see conversations they participate in
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conversations_select_participant' AND tablename = 'conversations'
  ) THEN
    CREATE POLICY conversations_select_participant ON public.conversations
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM public.conversation_participants cp
          WHERE cp.conversation_id = conversations.id
            AND cp.user_id = auth.uid()
            AND cp.left_at IS NULL
        )
      );
  END IF;
END $$;

-- Users can create conversations (tenant-scoped)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conversations_insert_auth' AND tablename = 'conversations'
  ) THEN
    CREATE POLICY conversations_insert_auth ON public.conversations
      FOR INSERT WITH CHECK (
        auth.uid() IS NOT NULL
        AND tenant_id IS NOT NULL
      );
  END IF;
END $$;

-- Users can update conversations they participate in
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conversations_update_participant' AND tablename = 'conversations'
  ) THEN
    CREATE POLICY conversations_update_participant ON public.conversations
      FOR UPDATE USING (
        EXISTS (
          SELECT 1 FROM public.conversation_participants cp
          WHERE cp.conversation_id = conversations.id
            AND cp.user_id = auth.uid()
            AND cp.left_at IS NULL
        )
      );
  END IF;
END $$;

-- ── conversation_participants ──────────────────────────────────────────

-- Users can see participants of conversations they belong to
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_participants_select' AND tablename = 'conversation_participants'
  ) THEN
    CREATE POLICY conv_participants_select ON public.conversation_participants
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM public.conversation_participants cp2
          WHERE cp2.conversation_id = conversation_participants.conversation_id
            AND cp2.user_id = auth.uid()
            AND cp2.left_at IS NULL
        )
      );
  END IF;
END $$;

-- Authenticated users can be added to conversations
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_participants_insert' AND tablename = 'conversation_participants'
  ) THEN
    CREATE POLICY conv_participants_insert ON public.conversation_participants
      FOR INSERT WITH CHECK (
        auth.uid() IS NOT NULL
        AND tenant_id IS NOT NULL
      );
  END IF;
END $$;

-- Users can update their own participation (mute, leave)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_participants_update_self' AND tablename = 'conversation_participants'
  ) THEN
    CREATE POLICY conv_participants_update_self ON public.conversation_participants
      FOR UPDATE USING (user_id = auth.uid());
  END IF;
END $$;

-- ── conversation_messages ──────────────────────────────────────────────

-- Users can read messages in conversations they participate in
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_messages_select' AND tablename = 'conversation_messages'
  ) THEN
    CREATE POLICY conv_messages_select ON public.conversation_messages
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM public.conversation_participants cp
          WHERE cp.conversation_id = conversation_messages.conversation_id
            AND cp.user_id = auth.uid()
            AND cp.left_at IS NULL
        )
      );
  END IF;
END $$;

-- Users can send messages to conversations they participate in
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_messages_insert' AND tablename = 'conversation_messages'
  ) THEN
    CREATE POLICY conv_messages_insert ON public.conversation_messages
      FOR INSERT WITH CHECK (
        sender_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM public.conversation_participants cp
          WHERE cp.conversation_id = conversation_messages.conversation_id
            AND cp.user_id = auth.uid()
            AND cp.left_at IS NULL
        )
      );
  END IF;
END $$;

-- Users can update (edit) their own messages
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_messages_update_own' AND tablename = 'conversation_messages'
  ) THEN
    CREATE POLICY conv_messages_update_own ON public.conversation_messages
      FOR UPDATE USING (sender_id = auth.uid());
  END IF;
END $$;

-- ── message_read_receipts ──────────────────────────────────────────────

-- Users can read their own read receipts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'msg_read_receipts_select_own' AND tablename = 'message_read_receipts'
  ) THEN
    CREATE POLICY msg_read_receipts_select_own ON public.message_read_receipts
      FOR SELECT USING (user_id = auth.uid());
  END IF;
END $$;

-- Users can insert their own read receipts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'msg_read_receipts_insert_own' AND tablename = 'message_read_receipts'
  ) THEN
    CREATE POLICY msg_read_receipts_insert_own ON public.message_read_receipts
      FOR INSERT WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

-- Users can update their own read receipts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'msg_read_receipts_update_own' AND tablename = 'message_read_receipts'
  ) THEN
    CREATE POLICY msg_read_receipts_update_own ON public.message_read_receipts
      FOR UPDATE USING (user_id = auth.uid());
  END IF;
END $$;

-- ============================================================================
-- 6. Service role bypass (for NestJS backend)
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conversations_service_role' AND tablename = 'conversations'
  ) THEN
    CREATE POLICY conversations_service_role ON public.conversations
      FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_participants_service_role' AND tablename = 'conversation_participants'
  ) THEN
    CREATE POLICY conv_participants_service_role ON public.conversation_participants
      FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_messages_service_role' AND tablename = 'conversation_messages'
  ) THEN
    CREATE POLICY conv_messages_service_role ON public.conversation_messages
      FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'msg_read_receipts_service_role' AND tablename = 'message_read_receipts'
  ) THEN
    CREATE POLICY msg_read_receipts_service_role ON public.message_read_receipts
      FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
      );
  END IF;
END $$;

-- ============================================================================
-- 7. Enable Supabase Realtime for conversation_messages
-- This enables Postgres Changes events for real-time message delivery
-- ============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_messages;

-- ─── 20260323100001_fix_verification_codes_rls.sql ───
-- Migration: Fix verification_codes RLS
-- NOTE: This migration was superseded by 20260324000003_fix_verification_codes_rls.sql
-- which uses the correct column name (identifier instead of user_id).
-- This file is kept as a no-op to maintain migration history ordering.

-- no-op
SELECT 1;

-- ─── 20260324000001_fix_nullable_tenant_ids.sql ───
-- Migration: Make tenant_id NOT NULL on operational tables
-- These tables were created with nullable tenant_id but all rows must belong to a tenant.
-- Orphaned rows (tenant_id IS NULL) are deleted before enforcing the constraint.
-- Date: 2026-03-24

BEGIN;

-- Remove any orphaned rows that have no tenant association.
-- In a healthy database these DELETEs should affect 0 rows.
DELETE FROM public.analytics_events      WHERE tenant_id IS NULL;
DELETE FROM public.audit_logs            WHERE tenant_id IS NULL;
DELETE FROM public.communication_logs    WHERE tenant_id IS NULL;
DELETE FROM public.data_export_requests  WHERE tenant_id IS NULL;
DELETE FROM public.dormitory_rooms       WHERE tenant_id IS NULL;
DELETE FROM public.hostel_rooms          WHERE tenant_id IS NULL;
DELETE FROM public.email_whitelist       WHERE tenant_id IS NULL;
DELETE FROM public.error_logs            WHERE tenant_id IS NULL;

-- Enforce NOT NULL — tenant isolation is mandatory for all operational tables.
ALTER TABLE public.analytics_events      ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.audit_logs            ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.communication_logs    ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.data_export_requests  ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.dormitory_rooms       ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.hostel_rooms          ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.email_whitelist       ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.error_logs            ALTER COLUMN tenant_id SET NOT NULL;

COMMIT;

-- ─── 20260324000002_fix_signup_rpc_auth_check.sql ───
-- Migration: Guard initialize_tenant_for_signup and initialize_tenant_for_group_signup
-- Security: Without this check a malicious authenticated user could supply any p_user_id
--           and create a tenant bound to a victim's account (privilege escalation via signup RPC).
-- Fix: Verify p_user_id == auth.uid() at the top of both SECURITY DEFINER functions.
-- Date: 2026-03-24

BEGIN;

-- ─── initialize_tenant_for_signup ────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id      UUID,
  p_school_name  TEXT,
  p_country_code TEXT,
  p_currency     TEXT,
  p_school_type  TEXT,
  p_full_name    TEXT,
  p_email        TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id    UUID;
  v_slug      TEXT;
BEGIN
  -- Callers must be acting on their own behalf.
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot create tenant for another user';
  END IF;

  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email     = COALESCE(EXCLUDED.email,     public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'admin');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ─── initialize_tenant_for_group_signup ──────────────────────────────────────

DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id      UUID,
  p_org_name     TEXT,
  p_country_code TEXT,
  p_currency     TEXT,
  p_full_name    TEXT,
  p_email        TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id    UUID;
  v_slug      TEXT;
BEGIN
  -- Callers must be acting on their own behalf.
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot create tenant for another user';
  END IF;

  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email     = COALESCE(EXCLUDED.email,     public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'owner');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

COMMIT;

-- ─── 20260324000003_fix_verification_codes_rls.sql ───
-- Migration: Fix verification_codes RLS — correct column reference from user_id to identifier
-- Bug: 20260323100001_fix_verification_codes_rls.sql created policies referencing `user_id`,
--      but the verification_codes table has no user_id column. The keying column is `identifier`
--      (a TEXT field holding an email address or phone number, NOT a UUID).
--      Policies referencing a non-existent column would cause a runtime error on any access.
-- Fix: Drop the broken policies and recreate them using the correct `identifier` column.
--      Because identifier is TEXT (not UUID), we cast auth.email() / auth.jwt() as the
--      lookup value. Service-role bypass is preserved for backend auth flows.
-- Date: 2026-03-24

BEGIN;

-- Drop the broken policies from the previous migration
DROP POLICY IF EXISTS "verification_codes_insert_own"   ON public.verification_codes;
DROP POLICY IF EXISTS "verification_codes_select_own"   ON public.verification_codes;
DROP POLICY IF EXISTS "verification_codes_delete_own"   ON public.verification_codes;
DROP POLICY IF EXISTS "verification_codes_service_role" ON public.verification_codes;

-- Recreate using identifier (the actual column on this table).
-- The identifier stores the email or phone that the code was issued to.
-- We match against the calling user's email from the JWT claim.

-- Users may only insert codes for their own identifier
CREATE POLICY "verification_codes_insert_own"
  ON public.verification_codes
  FOR INSERT
  WITH CHECK (identifier = (SELECT auth.jwt() ->> 'email'));

-- Users may only read their own codes
CREATE POLICY "verification_codes_select_own"
  ON public.verification_codes
  FOR SELECT
  USING (identifier = (SELECT auth.jwt() ->> 'email'));

-- Users may only delete their own codes (e.g. after successful verification)
CREATE POLICY "verification_codes_delete_own"
  ON public.verification_codes
  FOR DELETE
  USING (identifier = (SELECT auth.jwt() ->> 'email'));

-- Service role retains unrestricted access for backend auth flows
-- (e.g. server-side code verification, expiry cleanup jobs)
CREATE POLICY "verification_codes_service_role"
  ON public.verification_codes
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

COMMIT;

-- ─── 20260324000004_add_missing_updated_at.sql ───
-- ============================================================================
-- Migration: Add missing updated_at columns to all tables that have created_at
-- Date: 2026-03-24
-- Purpose: Ensure every table with created_at also has updated_at with an
--          auto-update trigger. The set_updated_at() function already exists
--          from migration 20260216000001.
-- ============================================================================

-- Use a DO block to dynamically find all public tables that have created_at
-- but are missing updated_at, add the column, and create the trigger.
DO $$
DECLARE
    tbl RECORD;
    trigger_name TEXT;
BEGIN
    FOR tbl IN
        SELECT c1.table_name
        FROM information_schema.columns c1
        WHERE c1.column_name = 'created_at'
          AND c1.table_schema = 'public'
          AND c1.table_name NOT IN (
              SELECT c2.table_name
              FROM information_schema.columns c2
              WHERE c2.column_name = 'updated_at'
                AND c2.table_schema = 'public'
          )
        ORDER BY c1.table_name
    LOOP
        -- Add updated_at column
        EXECUTE format(
            'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now()',
            tbl.table_name
        );

        -- Create auto-update trigger
        trigger_name := 'trigger_set_updated_at_' || tbl.table_name;

        EXECUTE format(
            'DROP TRIGGER IF EXISTS %I ON public.%I',
            trigger_name, tbl.table_name
        );

        EXECUTE format(
            'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
            trigger_name, tbl.table_name
        );

        RAISE NOTICE 'Added updated_at column and trigger to public.%', tbl.table_name;
    END LOOP;
END;
$$;

-- ─── 20260324000005_create_webhook_logs.sql ───
-- ============================================================================
-- Migration: Create webhook_logs table
-- Date: 2026-03-24
-- Purpose: The Stripe webhook handler (and potentially other webhook handlers)
--          logs events to a webhook_logs table that did not exist. This migration
--          creates it with RLS enabled and tenant_id scoping.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.webhook_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL,
    event_type VARCHAR(255) NOT NULL,
    event_id VARCHAR(255),
    payload JSONB,
    status VARCHAR(50) DEFAULT 'received',
    error_message TEXT,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_webhook_logs_provider ON public.webhook_logs (provider, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_event_id ON public.webhook_logs (event_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_tenant ON public.webhook_logs (tenant_id, created_at DESC);

-- Auto-update trigger
CREATE TRIGGER trigger_set_updated_at_webhook_logs
    BEFORE UPDATE ON public.webhook_logs
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

-- Service role can do everything (backend access)
CREATE POLICY webhook_logs_service_role ON public.webhook_logs
    FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
    );

-- Tenant-scoped read access for admins
CREATE POLICY webhook_logs_select_tenant ON public.webhook_logs
    FOR SELECT USING (
        tenant_id IN (
            SELECT p.tenant_id FROM public.profiles p WHERE p.id = auth.uid()
        )
    );

-- ─── 20260324000006_optimize_conversation_rls.sql ───
-- ============================================================================
-- Migration: Optimize conversation RLS policy performance
-- Date: 2026-03-24
-- Purpose: The conversation RLS policies use nested subqueries against
--          conversation_participants. This migration:
--          1. Adds a covering index on (user_id, conversation_id) with left_at
--             filter to speed up the EXISTS subqueries
--          2. Replaces the self-referencing subquery on conversation_participants
--             (which joins the table to itself) with a simpler auth.uid() check
-- ============================================================================

-- 1. Add covering index for the participant membership check used by RLS policies.
--    The existing unique index is on (conversation_id, user_id) but the RLS
--    policies filter by user_id first (auth.uid()), so a (user_id, conversation_id)
--    index with a partial filter on left_at IS NULL is optimal.
CREATE INDEX IF NOT EXISTS idx_conv_participants_user_conv_active
    ON public.conversation_participants (user_id, conversation_id)
    WHERE left_at IS NULL;

-- 2. Replace the self-referencing policy on conversation_participants.
--    The current conv_participants_select policy does:
--      EXISTS (SELECT 1 FROM conversation_participants cp2
--              WHERE cp2.conversation_id = conversation_participants.conversation_id
--                AND cp2.user_id = auth.uid() AND cp2.left_at IS NULL)
--    This causes PostgreSQL to scan the same table recursively for every row.
--    Replace with a direct check: the user can see all participants of any
--    conversation they are part of, using an IN clause against just their own rows.

DROP POLICY IF EXISTS conv_participants_select ON public.conversation_participants;

CREATE POLICY conv_participants_select ON public.conversation_participants
    FOR SELECT USING (
        conversation_id IN (
            SELECT cp.conversation_id
            FROM public.conversation_participants cp
            WHERE cp.user_id = auth.uid()
              AND cp.left_at IS NULL
        )
    );

-- Note: The conversations and conversation_messages policies use EXISTS against
-- conversation_participants which is fine — those are cross-table joins that
-- benefit from the new partial index above. No need to rewrite them.

-- ─── 20260402000001_add_tenant_feature_overrides.sql ───
-- Migration: SG-10 Feature flags system — add tenant-level overrides
-- The global feature_flags table already exists (migration 20260207000007).
-- This migration adds per-tenant overrides and seeds new default flags.

-- ============================================================================
-- 1. ADD default_enabled COLUMN (rename is_enabled for clarity)
-- ============================================================================

-- Add default_enabled column if not present (backwards-compatible)
ALTER TABLE public.feature_flags
  ADD COLUMN IF NOT EXISTS default_enabled BOOLEAN NOT NULL DEFAULT false;

-- Sync existing is_enabled values into default_enabled
UPDATE public.feature_flags SET default_enabled = is_enabled WHERE default_enabled IS DISTINCT FROM is_enabled;

-- ============================================================================
-- 2. CREATE TENANT FEATURE OVERRIDES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_feature_overrides (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    feature_key VARCHAR(100) NOT NULL REFERENCES public.feature_flags(key) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT tenant_feature_overrides_pkey PRIMARY KEY (id),
    CONSTRAINT tenant_feature_overrides_unique UNIQUE (tenant_id, feature_key)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_tenant_feature_overrides_tenant
  ON public.tenant_feature_overrides (tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_feature_overrides_key
  ON public.tenant_feature_overrides (feature_key);

-- Enable RLS
ALTER TABLE public.tenant_feature_overrides ENABLE ROW LEVEL SECURITY;

-- Tenant members can read their own overrides
CREATE POLICY tenant_feature_overrides_select
  ON public.tenant_feature_overrides FOR SELECT
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- Only platform admins can modify overrides
CREATE POLICY tenant_feature_overrides_insert
  ON public.tenant_feature_overrides FOR INSERT
  WITH CHECK (public.is_platform_admin());

CREATE POLICY tenant_feature_overrides_update
  ON public.tenant_feature_overrides FOR UPDATE
  USING (public.is_platform_admin());

CREATE POLICY tenant_feature_overrides_delete
  ON public.tenant_feature_overrides FOR DELETE
  USING (public.is_platform_admin());

-- ============================================================================
-- 3. SEED NEW DEFAULT FEATURE FLAGS (SG-10)
-- ============================================================================

INSERT INTO public.feature_flags (key, name, description, is_enabled, default_enabled) VALUES
    ('realtime-messaging', 'Realtime Messaging', 'Enable real-time messaging between users', true, true),
    ('advanced-analytics', 'Advanced Analytics', 'Enable advanced analytics dashboards and insights', false, false),
    ('bulk-sms', 'Bulk SMS', 'Enable bulk SMS notifications to parents and staff', false, false),
    ('mobile-money-payments', 'Mobile Money Payments', 'Enable M-Pesa, Airtel Money, and MTN Mobile Money payment processing', true, true),
    ('parent-portal', 'Parent Portal', 'Enable parent access portal for grades, attendance, and messaging', true, true)
ON CONFLICT (key) DO NOTHING;

-- Add updated_at trigger for tenant_feature_overrides
CREATE OR REPLACE FUNCTION public.update_tenant_feature_overrides_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_tenant_feature_overrides_updated_at ON public.tenant_feature_overrides;
CREATE TRIGGER set_tenant_feature_overrides_updated_at
    BEFORE UPDATE ON public.tenant_feature_overrides
    FOR EACH ROW
    EXECUTE FUNCTION public.update_tenant_feature_overrides_updated_at();

COMMENT ON TABLE public.tenant_feature_overrides IS 'Per-tenant feature flag overrides; falls back to feature_flags.default_enabled when no override exists';

-- ─── 20260403000001_add_missing_updated_at.sql ───
-- ============================================================================
-- Migration: Add missing updated_at columns to all models identified in schema audit
-- Date: 2026-04-03
-- Purpose: 67 public-schema models in the Prisma schema lack an updated_at column.
--          This migration adds the column and an auto-update trigger to each.
--          All statements are idempotent (IF NOT EXISTS / IF EXISTS).
-- ============================================================================

-- Ensure the shared trigger function exists
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- Add updated_at column to each table
-- ---------------------------------------------------------------------------

ALTER TABLE public.academic_departments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.academic_programs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.activity_assessments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.ai_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.alumni_event_registrations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.attachment_placements ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.backup_codes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.broadcast_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.career_assessments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.career_exploration_activities ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.class_sections ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.class_subjects ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.club_memberships ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.country_presets ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.course_sections ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.credit_note_applications ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.department_delegations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.exam_seating ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.feeding_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.house_points ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.industry_partners ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.invigilator_assignments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.jss_practical_assessments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.jss_practical_scores ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.kcpe_prep_modules ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.kcpe_student_progress ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.login_attempts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.message_recipients ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.nap_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.onboarding_state ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.org_users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.parental_consents ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.payment_history ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.plan_catalog ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.plan_definitions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.plan_templates ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.prefect_board ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.prefect_duty_roster ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.principal_transfer_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.program_courses ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
-- public_users may not exist as a standalone table (Prisma view mapping)
DO $$ BEGIN
  ALTER TABLE public.public_users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;
ALTER TABLE public.reading_levels ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.route_stops ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.security_audit_events ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.security_audit_log ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.sports_team_members ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.staff_departments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.student_house_assignments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.tenant_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.thesis_submissions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.toilet_training_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.trade_departments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.transcript_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.trusted_devices ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.university_courses ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.user_invitations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.user_mfa ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.user_sessions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.verification_codes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- ---------------------------------------------------------------------------
-- Create BEFORE UPDATE triggers for each table
-- ---------------------------------------------------------------------------

DROP TRIGGER IF EXISTS set_academic_departments_updated_at ON public.academic_departments;
CREATE TRIGGER set_academic_departments_updated_at
  BEFORE UPDATE ON public.academic_departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_academic_programs_updated_at ON public.academic_programs;
CREATE TRIGGER set_academic_programs_updated_at
  BEFORE UPDATE ON public.academic_programs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_activity_assessments_updated_at ON public.activity_assessments;
CREATE TRIGGER set_activity_assessments_updated_at
  BEFORE UPDATE ON public.activity_assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_ai_settings_updated_at ON public.ai_settings;
CREATE TRIGGER set_ai_settings_updated_at
  BEFORE UPDATE ON public.ai_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_alumni_event_registrations_updated_at ON public.alumni_event_registrations;
CREATE TRIGGER set_alumni_event_registrations_updated_at
  BEFORE UPDATE ON public.alumni_event_registrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_attachment_placements_updated_at ON public.attachment_placements;
CREATE TRIGGER set_attachment_placements_updated_at
  BEFORE UPDATE ON public.attachment_placements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_audit_logs_updated_at ON public.audit_logs;
CREATE TRIGGER set_audit_logs_updated_at
  BEFORE UPDATE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_backup_codes_updated_at ON public.backup_codes;
CREATE TRIGGER set_backup_codes_updated_at
  BEFORE UPDATE ON public.backup_codes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_broadcast_logs_updated_at ON public.broadcast_logs;
CREATE TRIGGER set_broadcast_logs_updated_at
  BEFORE UPDATE ON public.broadcast_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_career_assessments_updated_at ON public.career_assessments;
CREATE TRIGGER set_career_assessments_updated_at
  BEFORE UPDATE ON public.career_assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_career_exploration_activities_updated_at ON public.career_exploration_activities;
CREATE TRIGGER set_career_exploration_activities_updated_at
  BEFORE UPDATE ON public.career_exploration_activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_class_sections_updated_at ON public.class_sections;
CREATE TRIGGER set_class_sections_updated_at
  BEFORE UPDATE ON public.class_sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_class_subjects_updated_at ON public.class_subjects;
CREATE TRIGGER set_class_subjects_updated_at
  BEFORE UPDATE ON public.class_subjects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_club_memberships_updated_at ON public.club_memberships;
CREATE TRIGGER set_club_memberships_updated_at
  BEFORE UPDATE ON public.club_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_conversation_participants_updated_at ON public.conversation_participants;
CREATE TRIGGER set_conversation_participants_updated_at
  BEFORE UPDATE ON public.conversation_participants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_conversations_updated_at ON public.conversations;
CREATE TRIGGER set_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_country_presets_updated_at ON public.country_presets;
CREATE TRIGGER set_country_presets_updated_at
  BEFORE UPDATE ON public.country_presets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_course_sections_updated_at ON public.course_sections;
CREATE TRIGGER set_course_sections_updated_at
  BEFORE UPDATE ON public.course_sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_credit_note_applications_updated_at ON public.credit_note_applications;
CREATE TRIGGER set_credit_note_applications_updated_at
  BEFORE UPDATE ON public.credit_note_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_department_delegations_updated_at ON public.department_delegations;
CREATE TRIGGER set_department_delegations_updated_at
  BEFORE UPDATE ON public.department_delegations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_exam_seating_updated_at ON public.exam_seating;
CREATE TRIGGER set_exam_seating_updated_at
  BEFORE UPDATE ON public.exam_seating
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_feeding_logs_updated_at ON public.feeding_logs;
CREATE TRIGGER set_feeding_logs_updated_at
  BEFORE UPDATE ON public.feeding_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_house_points_updated_at ON public.house_points;
CREATE TRIGGER set_house_points_updated_at
  BEFORE UPDATE ON public.house_points
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_industry_partners_updated_at ON public.industry_partners;
CREATE TRIGGER set_industry_partners_updated_at
  BEFORE UPDATE ON public.industry_partners
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_invigilator_assignments_updated_at ON public.invigilator_assignments;
CREATE TRIGGER set_invigilator_assignments_updated_at
  BEFORE UPDATE ON public.invigilator_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_jss_practical_assessments_updated_at ON public.jss_practical_assessments;
CREATE TRIGGER set_jss_practical_assessments_updated_at
  BEFORE UPDATE ON public.jss_practical_assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_jss_practical_scores_updated_at ON public.jss_practical_scores;
CREATE TRIGGER set_jss_practical_scores_updated_at
  BEFORE UPDATE ON public.jss_practical_scores
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_kcpe_prep_modules_updated_at ON public.kcpe_prep_modules;
CREATE TRIGGER set_kcpe_prep_modules_updated_at
  BEFORE UPDATE ON public.kcpe_prep_modules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_kcpe_student_progress_updated_at ON public.kcpe_student_progress;
CREATE TRIGGER set_kcpe_student_progress_updated_at
  BEFORE UPDATE ON public.kcpe_student_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_login_attempts_updated_at ON public.login_attempts;
CREATE TRIGGER set_login_attempts_updated_at
  BEFORE UPDATE ON public.login_attempts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_message_recipients_updated_at ON public.message_recipients;
CREATE TRIGGER set_message_recipients_updated_at
  BEFORE UPDATE ON public.message_recipients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_messages_updated_at ON public.messages;
CREATE TRIGGER set_messages_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_nap_logs_updated_at ON public.nap_logs;
CREATE TRIGGER set_nap_logs_updated_at
  BEFORE UPDATE ON public.nap_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_notifications_updated_at ON public.notifications;
CREATE TRIGGER set_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_onboarding_state_updated_at ON public.onboarding_state;
CREATE TRIGGER set_onboarding_state_updated_at
  BEFORE UPDATE ON public.onboarding_state
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_org_users_updated_at ON public.org_users;
CREATE TRIGGER set_org_users_updated_at
  BEFORE UPDATE ON public.org_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_organizations_updated_at ON public.organizations;
CREATE TRIGGER set_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_parental_consents_updated_at ON public.parental_consents;
CREATE TRIGGER set_parental_consents_updated_at
  BEFORE UPDATE ON public.parental_consents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_payment_history_updated_at ON public.payment_history;
CREATE TRIGGER set_payment_history_updated_at
  BEFORE UPDATE ON public.payment_history
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_plan_catalog_updated_at ON public.plan_catalog;
CREATE TRIGGER set_plan_catalog_updated_at
  BEFORE UPDATE ON public.plan_catalog
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_plan_definitions_updated_at ON public.plan_definitions;
CREATE TRIGGER set_plan_definitions_updated_at
  BEFORE UPDATE ON public.plan_definitions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_plan_templates_updated_at ON public.plan_templates;
CREATE TRIGGER set_plan_templates_updated_at
  BEFORE UPDATE ON public.plan_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_prefect_board_updated_at ON public.prefect_board;
CREATE TRIGGER set_prefect_board_updated_at
  BEFORE UPDATE ON public.prefect_board
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_prefect_duty_roster_updated_at ON public.prefect_duty_roster;
CREATE TRIGGER set_prefect_duty_roster_updated_at
  BEFORE UPDATE ON public.prefect_duty_roster
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_principal_transfer_requests_updated_at ON public.principal_transfer_requests;
CREATE TRIGGER set_principal_transfer_requests_updated_at
  BEFORE UPDATE ON public.principal_transfer_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_program_courses_updated_at ON public.program_courses;
CREATE TRIGGER set_program_courses_updated_at
  BEFORE UPDATE ON public.program_courses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DO $$ BEGIN
  DROP TRIGGER IF EXISTS set_public_users_updated_at ON public.public_users;
  CREATE TRIGGER set_public_users_updated_at
    BEFORE UPDATE ON public.public_users
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DROP TRIGGER IF EXISTS set_reading_levels_updated_at ON public.reading_levels;
CREATE TRIGGER set_reading_levels_updated_at
  BEFORE UPDATE ON public.reading_levels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_route_stops_updated_at ON public.route_stops;
CREATE TRIGGER set_route_stops_updated_at
  BEFORE UPDATE ON public.route_stops
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_schools_updated_at ON public.schools;
CREATE TRIGGER set_schools_updated_at
  BEFORE UPDATE ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_security_audit_events_updated_at ON public.security_audit_events;
CREATE TRIGGER set_security_audit_events_updated_at
  BEFORE UPDATE ON public.security_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_security_audit_log_updated_at ON public.security_audit_log;
CREATE TRIGGER set_security_audit_log_updated_at
  BEFORE UPDATE ON public.security_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_sports_team_members_updated_at ON public.sports_team_members;
CREATE TRIGGER set_sports_team_members_updated_at
  BEFORE UPDATE ON public.sports_team_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_staff_departments_updated_at ON public.staff_departments;
CREATE TRIGGER set_staff_departments_updated_at
  BEFORE UPDATE ON public.staff_departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_student_house_assignments_updated_at ON public.student_house_assignments;
CREATE TRIGGER set_student_house_assignments_updated_at
  BEFORE UPDATE ON public.student_house_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_tenant_settings_updated_at ON public.tenant_settings;
CREATE TRIGGER set_tenant_settings_updated_at
  BEFORE UPDATE ON public.tenant_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_tenants_updated_at ON public.tenants;
CREATE TRIGGER set_tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_thesis_submissions_updated_at ON public.thesis_submissions;
CREATE TRIGGER set_thesis_submissions_updated_at
  BEFORE UPDATE ON public.thesis_submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_toilet_training_logs_updated_at ON public.toilet_training_logs;
CREATE TRIGGER set_toilet_training_logs_updated_at
  BEFORE UPDATE ON public.toilet_training_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_trade_departments_updated_at ON public.trade_departments;
CREATE TRIGGER set_trade_departments_updated_at
  BEFORE UPDATE ON public.trade_departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_transcript_requests_updated_at ON public.transcript_requests;
CREATE TRIGGER set_transcript_requests_updated_at
  BEFORE UPDATE ON public.transcript_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_trusted_devices_updated_at ON public.trusted_devices;
CREATE TRIGGER set_trusted_devices_updated_at
  BEFORE UPDATE ON public.trusted_devices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_university_courses_updated_at ON public.university_courses;
CREATE TRIGGER set_university_courses_updated_at
  BEFORE UPDATE ON public.university_courses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_user_invitations_updated_at ON public.user_invitations;
CREATE TRIGGER set_user_invitations_updated_at
  BEFORE UPDATE ON public.user_invitations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_user_mfa_updated_at ON public.user_mfa;
CREATE TRIGGER set_user_mfa_updated_at
  BEFORE UPDATE ON public.user_mfa
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_user_sessions_updated_at ON public.user_sessions;
CREATE TRIGGER set_user_sessions_updated_at
  BEFORE UPDATE ON public.user_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_verification_codes_updated_at ON public.verification_codes;
CREATE TRIGGER set_verification_codes_updated_at
  BEFORE UPDATE ON public.verification_codes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─── 20260404000001_add_financial_soft_deletes.sql ───
-- Add deleted_at to financial models that are missing soft delete
-- Required for: refunds, payment_plans, payment_installments

ALTER TABLE public.refunds
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ(6);

ALTER TABLE public.payment_plans
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ(6);

ALTER TABLE public.payment_installments
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ(6);

-- Add missing indexes
CREATE INDEX IF NOT EXISTS idx_students_status ON public.students (current_status);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_class ON public.student_enrollments (class_section_id);

-- ─── 20260404000002_close_rls_gaps.sql ───
-- Migration: Close RLS gaps for all tenant-scoped tables
-- Every table with tenant_id MUST have RLS enabled + tenant isolation policies
-- Uses get_user_tenant_id() and is_platform_admin() helper functions
-- Idempotent: uses DROP POLICY IF EXISTS before CREATE

BEGIN;

-- ============================================================
-- academic_departments
-- ============================================================
ALTER TABLE public.academic_departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "academic_departments_select_tenant" ON public.academic_departments;
CREATE POLICY "academic_departments_select_tenant" ON public.academic_departments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_departments_insert_tenant" ON public.academic_departments;
CREATE POLICY "academic_departments_insert_tenant" ON public.academic_departments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_departments_update_tenant" ON public.academic_departments;
CREATE POLICY "academic_departments_update_tenant" ON public.academic_departments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_departments_delete_tenant" ON public.academic_departments;
CREATE POLICY "academic_departments_delete_tenant" ON public.academic_departments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- academic_programs
-- ============================================================
ALTER TABLE public.academic_programs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "academic_programs_select_tenant" ON public.academic_programs;
CREATE POLICY "academic_programs_select_tenant" ON public.academic_programs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_programs_insert_tenant" ON public.academic_programs;
CREATE POLICY "academic_programs_insert_tenant" ON public.academic_programs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_programs_update_tenant" ON public.academic_programs;
CREATE POLICY "academic_programs_update_tenant" ON public.academic_programs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_programs_delete_tenant" ON public.academic_programs;
CREATE POLICY "academic_programs_delete_tenant" ON public.academic_programs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- activity_assessments
-- ============================================================
ALTER TABLE public.activity_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "activity_assessments_select_tenant" ON public.activity_assessments;
CREATE POLICY "activity_assessments_select_tenant" ON public.activity_assessments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_assessments_insert_tenant" ON public.activity_assessments;
CREATE POLICY "activity_assessments_insert_tenant" ON public.activity_assessments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_assessments_update_tenant" ON public.activity_assessments;
CREATE POLICY "activity_assessments_update_tenant" ON public.activity_assessments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_assessments_delete_tenant" ON public.activity_assessments;
CREATE POLICY "activity_assessments_delete_tenant" ON public.activity_assessments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- activity_participation
-- ============================================================
ALTER TABLE public.activity_participation ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "activity_participation_select_tenant" ON public.activity_participation;
CREATE POLICY "activity_participation_select_tenant" ON public.activity_participation
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_participation_insert_tenant" ON public.activity_participation;
CREATE POLICY "activity_participation_insert_tenant" ON public.activity_participation
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_participation_update_tenant" ON public.activity_participation;
CREATE POLICY "activity_participation_update_tenant" ON public.activity_participation
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_participation_delete_tenant" ON public.activity_participation;
CREATE POLICY "activity_participation_delete_tenant" ON public.activity_participation
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- activity_sessions
-- ============================================================
ALTER TABLE public.activity_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "activity_sessions_select_tenant" ON public.activity_sessions;
CREATE POLICY "activity_sessions_select_tenant" ON public.activity_sessions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_sessions_insert_tenant" ON public.activity_sessions;
CREATE POLICY "activity_sessions_insert_tenant" ON public.activity_sessions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_sessions_update_tenant" ON public.activity_sessions;
CREATE POLICY "activity_sessions_update_tenant" ON public.activity_sessions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_sessions_delete_tenant" ON public.activity_sessions;
CREATE POLICY "activity_sessions_delete_tenant" ON public.activity_sessions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- admission_number_settings
-- ============================================================
ALTER TABLE public.admission_number_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admission_number_settings_select_tenant" ON public.admission_number_settings;
CREATE POLICY "admission_number_settings_select_tenant" ON public.admission_number_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "admission_number_settings_insert_tenant" ON public.admission_number_settings;
CREATE POLICY "admission_number_settings_insert_tenant" ON public.admission_number_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "admission_number_settings_update_tenant" ON public.admission_number_settings;
CREATE POLICY "admission_number_settings_update_tenant" ON public.admission_number_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "admission_number_settings_delete_tenant" ON public.admission_number_settings;
CREATE POLICY "admission_number_settings_delete_tenant" ON public.admission_number_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- ai_settings
-- ============================================================
ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_settings_select_tenant" ON public.ai_settings;
CREATE POLICY "ai_settings_select_tenant" ON public.ai_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "ai_settings_insert_tenant" ON public.ai_settings;
CREATE POLICY "ai_settings_insert_tenant" ON public.ai_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "ai_settings_update_tenant" ON public.ai_settings;
CREATE POLICY "ai_settings_update_tenant" ON public.ai_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "ai_settings_delete_tenant" ON public.ai_settings;
CREATE POLICY "ai_settings_delete_tenant" ON public.ai_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- alumni
-- ============================================================
ALTER TABLE public.alumni ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alumni_select_tenant" ON public.alumni;
CREATE POLICY "alumni_select_tenant" ON public.alumni
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_insert_tenant" ON public.alumni;
CREATE POLICY "alumni_insert_tenant" ON public.alumni
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_update_tenant" ON public.alumni;
CREATE POLICY "alumni_update_tenant" ON public.alumni
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_delete_tenant" ON public.alumni;
CREATE POLICY "alumni_delete_tenant" ON public.alumni
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- alumni_contributions
-- ============================================================
ALTER TABLE public.alumni_contributions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alumni_contributions_select_tenant" ON public.alumni_contributions;
CREATE POLICY "alumni_contributions_select_tenant" ON public.alumni_contributions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contributions_insert_tenant" ON public.alumni_contributions;
CREATE POLICY "alumni_contributions_insert_tenant" ON public.alumni_contributions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contributions_update_tenant" ON public.alumni_contributions;
CREATE POLICY "alumni_contributions_update_tenant" ON public.alumni_contributions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contributions_delete_tenant" ON public.alumni_contributions;
CREATE POLICY "alumni_contributions_delete_tenant" ON public.alumni_contributions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- alumni_events
-- ============================================================
ALTER TABLE public.alumni_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alumni_events_select_tenant" ON public.alumni_events;
CREATE POLICY "alumni_events_select_tenant" ON public.alumni_events
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_events_insert_tenant" ON public.alumni_events;
CREATE POLICY "alumni_events_insert_tenant" ON public.alumni_events
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_events_update_tenant" ON public.alumni_events;
CREATE POLICY "alumni_events_update_tenant" ON public.alumni_events
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_events_delete_tenant" ON public.alumni_events;
CREATE POLICY "alumni_events_delete_tenant" ON public.alumni_events
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- announcements
-- ============================================================
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "announcements_select_tenant" ON public.announcements;
CREATE POLICY "announcements_select_tenant" ON public.announcements
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "announcements_insert_tenant" ON public.announcements;
CREATE POLICY "announcements_insert_tenant" ON public.announcements
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "announcements_update_tenant" ON public.announcements;
CREATE POLICY "announcements_update_tenant" ON public.announcements
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "announcements_delete_tenant" ON public.announcements;
CREATE POLICY "announcements_delete_tenant" ON public.announcements
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- asset_categories
-- ============================================================
ALTER TABLE public.asset_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "asset_categories_select_tenant" ON public.asset_categories;
CREATE POLICY "asset_categories_select_tenant" ON public.asset_categories
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_categories_insert_tenant" ON public.asset_categories;
CREATE POLICY "asset_categories_insert_tenant" ON public.asset_categories
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_categories_update_tenant" ON public.asset_categories;
CREATE POLICY "asset_categories_update_tenant" ON public.asset_categories
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_categories_delete_tenant" ON public.asset_categories;
CREATE POLICY "asset_categories_delete_tenant" ON public.asset_categories
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- assets
-- ============================================================
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assets_select_tenant" ON public.assets;
CREATE POLICY "assets_select_tenant" ON public.assets
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assets_insert_tenant" ON public.assets;
CREATE POLICY "assets_insert_tenant" ON public.assets
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assets_update_tenant" ON public.assets;
CREATE POLICY "assets_update_tenant" ON public.assets
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assets_delete_tenant" ON public.assets;
CREATE POLICY "assets_delete_tenant" ON public.assets
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- assignment_submissions
-- ============================================================
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assignment_submissions_select_tenant" ON public.assignment_submissions;
CREATE POLICY "assignment_submissions_select_tenant" ON public.assignment_submissions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assignment_submissions_insert_tenant" ON public.assignment_submissions;
CREATE POLICY "assignment_submissions_insert_tenant" ON public.assignment_submissions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assignment_submissions_update_tenant" ON public.assignment_submissions;
CREATE POLICY "assignment_submissions_update_tenant" ON public.assignment_submissions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assignment_submissions_delete_tenant" ON public.assignment_submissions;
CREATE POLICY "assignment_submissions_delete_tenant" ON public.assignment_submissions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- attachment_logbooks
-- ============================================================
ALTER TABLE public.attachment_logbooks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attachment_logbooks_select_tenant" ON public.attachment_logbooks;
CREATE POLICY "attachment_logbooks_select_tenant" ON public.attachment_logbooks
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_logbooks_insert_tenant" ON public.attachment_logbooks;
CREATE POLICY "attachment_logbooks_insert_tenant" ON public.attachment_logbooks
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_logbooks_update_tenant" ON public.attachment_logbooks;
CREATE POLICY "attachment_logbooks_update_tenant" ON public.attachment_logbooks
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_logbooks_delete_tenant" ON public.attachment_logbooks;
CREATE POLICY "attachment_logbooks_delete_tenant" ON public.attachment_logbooks
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- attachment_placements
-- ============================================================
ALTER TABLE public.attachment_placements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attachment_placements_select_tenant" ON public.attachment_placements;
CREATE POLICY "attachment_placements_select_tenant" ON public.attachment_placements
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_placements_insert_tenant" ON public.attachment_placements;
CREATE POLICY "attachment_placements_insert_tenant" ON public.attachment_placements
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_placements_update_tenant" ON public.attachment_placements;
CREATE POLICY "attachment_placements_update_tenant" ON public.attachment_placements
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_placements_delete_tenant" ON public.attachment_placements;
CREATE POLICY "attachment_placements_delete_tenant" ON public.attachment_placements
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- attendance_entries
-- ============================================================
ALTER TABLE public.attendance_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attendance_entries_select_tenant" ON public.attendance_entries;
CREATE POLICY "attendance_entries_select_tenant" ON public.attendance_entries
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_entries_insert_tenant" ON public.attendance_entries;
CREATE POLICY "attendance_entries_insert_tenant" ON public.attendance_entries
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_entries_update_tenant" ON public.attendance_entries;
CREATE POLICY "attendance_entries_update_tenant" ON public.attendance_entries
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_entries_delete_tenant" ON public.attendance_entries;
CREATE POLICY "attendance_entries_delete_tenant" ON public.attendance_entries
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- attendance_records
-- ============================================================
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attendance_records_select_tenant" ON public.attendance_records;
CREATE POLICY "attendance_records_select_tenant" ON public.attendance_records
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_records_insert_tenant" ON public.attendance_records;
CREATE POLICY "attendance_records_insert_tenant" ON public.attendance_records
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_records_update_tenant" ON public.attendance_records;
CREATE POLICY "attendance_records_update_tenant" ON public.attendance_records
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_records_delete_tenant" ON public.attendance_records;
CREATE POLICY "attendance_records_delete_tenant" ON public.attendance_records
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- bed_allocations
-- ============================================================
ALTER TABLE public.bed_allocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bed_allocations_select_tenant" ON public.bed_allocations;
CREATE POLICY "bed_allocations_select_tenant" ON public.bed_allocations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "bed_allocations_insert_tenant" ON public.bed_allocations;
CREATE POLICY "bed_allocations_insert_tenant" ON public.bed_allocations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "bed_allocations_update_tenant" ON public.bed_allocations;
CREATE POLICY "bed_allocations_update_tenant" ON public.bed_allocations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "bed_allocations_delete_tenant" ON public.bed_allocations;
CREATE POLICY "bed_allocations_delete_tenant" ON public.bed_allocations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- behavior_incidents
-- ============================================================
ALTER TABLE public.behavior_incidents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "behavior_incidents_select_tenant" ON public.behavior_incidents;
CREATE POLICY "behavior_incidents_select_tenant" ON public.behavior_incidents
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "behavior_incidents_insert_tenant" ON public.behavior_incidents;
CREATE POLICY "behavior_incidents_insert_tenant" ON public.behavior_incidents
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "behavior_incidents_update_tenant" ON public.behavior_incidents;
CREATE POLICY "behavior_incidents_update_tenant" ON public.behavior_incidents
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "behavior_incidents_delete_tenant" ON public.behavior_incidents;
CREATE POLICY "behavior_incidents_delete_tenant" ON public.behavior_incidents
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- broadcast_logs
-- ============================================================
ALTER TABLE public.broadcast_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "broadcast_logs_select_tenant" ON public.broadcast_logs;
CREATE POLICY "broadcast_logs_select_tenant" ON public.broadcast_logs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "broadcast_logs_insert_tenant" ON public.broadcast_logs;
CREATE POLICY "broadcast_logs_insert_tenant" ON public.broadcast_logs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "broadcast_logs_update_tenant" ON public.broadcast_logs;
CREATE POLICY "broadcast_logs_update_tenant" ON public.broadcast_logs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "broadcast_logs_delete_tenant" ON public.broadcast_logs;
CREATE POLICY "broadcast_logs_delete_tenant" ON public.broadcast_logs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- calendar_events
-- ============================================================
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "calendar_events_select_tenant" ON public.calendar_events;
CREATE POLICY "calendar_events_select_tenant" ON public.calendar_events
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "calendar_events_insert_tenant" ON public.calendar_events;
CREATE POLICY "calendar_events_insert_tenant" ON public.calendar_events
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "calendar_events_update_tenant" ON public.calendar_events;
CREATE POLICY "calendar_events_update_tenant" ON public.calendar_events
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "calendar_events_delete_tenant" ON public.calendar_events;
CREATE POLICY "calendar_events_delete_tenant" ON public.calendar_events
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- career_assessments
-- ============================================================
ALTER TABLE public.career_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "career_assessments_select_tenant" ON public.career_assessments;
CREATE POLICY "career_assessments_select_tenant" ON public.career_assessments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_assessments_insert_tenant" ON public.career_assessments;
CREATE POLICY "career_assessments_insert_tenant" ON public.career_assessments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_assessments_update_tenant" ON public.career_assessments;
CREATE POLICY "career_assessments_update_tenant" ON public.career_assessments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_assessments_delete_tenant" ON public.career_assessments;
CREATE POLICY "career_assessments_delete_tenant" ON public.career_assessments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- career_exploration_activities
-- ============================================================
ALTER TABLE public.career_exploration_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "career_exploration_activities_select_tenant" ON public.career_exploration_activities;
CREATE POLICY "career_exploration_activities_select_tenant" ON public.career_exploration_activities
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_exploration_activities_insert_tenant" ON public.career_exploration_activities;
CREATE POLICY "career_exploration_activities_insert_tenant" ON public.career_exploration_activities
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_exploration_activities_update_tenant" ON public.career_exploration_activities;
CREATE POLICY "career_exploration_activities_update_tenant" ON public.career_exploration_activities
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_exploration_activities_delete_tenant" ON public.career_exploration_activities;
CREATE POLICY "career_exploration_activities_delete_tenant" ON public.career_exploration_activities
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- child_milestone_progress
-- ============================================================
ALTER TABLE public.child_milestone_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "child_milestone_progress_select_tenant" ON public.child_milestone_progress;
CREATE POLICY "child_milestone_progress_select_tenant" ON public.child_milestone_progress
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "child_milestone_progress_insert_tenant" ON public.child_milestone_progress;
CREATE POLICY "child_milestone_progress_insert_tenant" ON public.child_milestone_progress
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "child_milestone_progress_update_tenant" ON public.child_milestone_progress;
CREATE POLICY "child_milestone_progress_update_tenant" ON public.child_milestone_progress
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "child_milestone_progress_delete_tenant" ON public.child_milestone_progress;
CREATE POLICY "child_milestone_progress_delete_tenant" ON public.child_milestone_progress
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- class_sections
-- ============================================================
ALTER TABLE public.class_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "class_sections_select_tenant" ON public.class_sections;
CREATE POLICY "class_sections_select_tenant" ON public.class_sections
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_sections_insert_tenant" ON public.class_sections;
CREATE POLICY "class_sections_insert_tenant" ON public.class_sections
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_sections_update_tenant" ON public.class_sections;
CREATE POLICY "class_sections_update_tenant" ON public.class_sections
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_sections_delete_tenant" ON public.class_sections;
CREATE POLICY "class_sections_delete_tenant" ON public.class_sections
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- class_subjects
-- ============================================================
ALTER TABLE public.class_subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "class_subjects_select_tenant" ON public.class_subjects;
CREATE POLICY "class_subjects_select_tenant" ON public.class_subjects
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_subjects_insert_tenant" ON public.class_subjects;
CREATE POLICY "class_subjects_insert_tenant" ON public.class_subjects
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_subjects_update_tenant" ON public.class_subjects;
CREATE POLICY "class_subjects_update_tenant" ON public.class_subjects
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_subjects_delete_tenant" ON public.class_subjects;
CREATE POLICY "class_subjects_delete_tenant" ON public.class_subjects
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- club_memberships
-- ============================================================
ALTER TABLE public.club_memberships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "club_memberships_select_tenant" ON public.club_memberships;
CREATE POLICY "club_memberships_select_tenant" ON public.club_memberships
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "club_memberships_insert_tenant" ON public.club_memberships;
CREATE POLICY "club_memberships_insert_tenant" ON public.club_memberships
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "club_memberships_update_tenant" ON public.club_memberships;
CREATE POLICY "club_memberships_update_tenant" ON public.club_memberships
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "club_memberships_delete_tenant" ON public.club_memberships;
CREATE POLICY "club_memberships_delete_tenant" ON public.club_memberships
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- communication_templates
-- ============================================================
ALTER TABLE public.communication_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "communication_templates_select_tenant" ON public.communication_templates;
CREATE POLICY "communication_templates_select_tenant" ON public.communication_templates
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "communication_templates_insert_tenant" ON public.communication_templates;
CREATE POLICY "communication_templates_insert_tenant" ON public.communication_templates
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "communication_templates_update_tenant" ON public.communication_templates;
CREATE POLICY "communication_templates_update_tenant" ON public.communication_templates
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "communication_templates_delete_tenant" ON public.communication_templates;
CREATE POLICY "communication_templates_delete_tenant" ON public.communication_templates
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- competency_assessments
-- ============================================================
ALTER TABLE public.competency_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "competency_assessments_select_tenant" ON public.competency_assessments;
CREATE POLICY "competency_assessments_select_tenant" ON public.competency_assessments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_assessments_insert_tenant" ON public.competency_assessments;
CREATE POLICY "competency_assessments_insert_tenant" ON public.competency_assessments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_assessments_update_tenant" ON public.competency_assessments;
CREATE POLICY "competency_assessments_update_tenant" ON public.competency_assessments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_assessments_delete_tenant" ON public.competency_assessments;
CREATE POLICY "competency_assessments_delete_tenant" ON public.competency_assessments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- competency_units
-- ============================================================
ALTER TABLE public.competency_units ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "competency_units_select_tenant" ON public.competency_units;
CREATE POLICY "competency_units_select_tenant" ON public.competency_units
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_units_insert_tenant" ON public.competency_units;
CREATE POLICY "competency_units_insert_tenant" ON public.competency_units
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_units_update_tenant" ON public.competency_units;
CREATE POLICY "competency_units_update_tenant" ON public.competency_units
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_units_delete_tenant" ON public.competency_units;
CREATE POLICY "competency_units_delete_tenant" ON public.competency_units
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- counseling_sessions
-- ============================================================
ALTER TABLE public.counseling_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "counseling_sessions_select_tenant" ON public.counseling_sessions;
CREATE POLICY "counseling_sessions_select_tenant" ON public.counseling_sessions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "counseling_sessions_insert_tenant" ON public.counseling_sessions;
CREATE POLICY "counseling_sessions_insert_tenant" ON public.counseling_sessions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "counseling_sessions_update_tenant" ON public.counseling_sessions;
CREATE POLICY "counseling_sessions_update_tenant" ON public.counseling_sessions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "counseling_sessions_delete_tenant" ON public.counseling_sessions;
CREATE POLICY "counseling_sessions_delete_tenant" ON public.counseling_sessions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- course_enrollments
-- ============================================================
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "course_enrollments_select_tenant" ON public.course_enrollments;
CREATE POLICY "course_enrollments_select_tenant" ON public.course_enrollments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_enrollments_insert_tenant" ON public.course_enrollments;
CREATE POLICY "course_enrollments_insert_tenant" ON public.course_enrollments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_enrollments_update_tenant" ON public.course_enrollments;
CREATE POLICY "course_enrollments_update_tenant" ON public.course_enrollments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_enrollments_delete_tenant" ON public.course_enrollments;
CREATE POLICY "course_enrollments_delete_tenant" ON public.course_enrollments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- course_materials
-- ============================================================
ALTER TABLE public.course_materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "course_materials_select_tenant" ON public.course_materials;
CREATE POLICY "course_materials_select_tenant" ON public.course_materials
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_materials_insert_tenant" ON public.course_materials;
CREATE POLICY "course_materials_insert_tenant" ON public.course_materials
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_materials_update_tenant" ON public.course_materials;
CREATE POLICY "course_materials_update_tenant" ON public.course_materials
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_materials_delete_tenant" ON public.course_materials;
CREATE POLICY "course_materials_delete_tenant" ON public.course_materials
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- course_offerings
-- ============================================================
ALTER TABLE public.course_offerings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "course_offerings_select_tenant" ON public.course_offerings;
CREATE POLICY "course_offerings_select_tenant" ON public.course_offerings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_offerings_insert_tenant" ON public.course_offerings;
CREATE POLICY "course_offerings_insert_tenant" ON public.course_offerings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_offerings_update_tenant" ON public.course_offerings;
CREATE POLICY "course_offerings_update_tenant" ON public.course_offerings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_offerings_delete_tenant" ON public.course_offerings;
CREATE POLICY "course_offerings_delete_tenant" ON public.course_offerings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- course_sections
-- ============================================================
ALTER TABLE public.course_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "course_sections_select_tenant" ON public.course_sections;
CREATE POLICY "course_sections_select_tenant" ON public.course_sections
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_sections_insert_tenant" ON public.course_sections;
CREATE POLICY "course_sections_insert_tenant" ON public.course_sections
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_sections_update_tenant" ON public.course_sections;
CREATE POLICY "course_sections_update_tenant" ON public.course_sections
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_sections_delete_tenant" ON public.course_sections;
CREATE POLICY "course_sections_delete_tenant" ON public.course_sections
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- credit_notes
-- ============================================================
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "credit_notes_select_tenant" ON public.credit_notes;
CREATE POLICY "credit_notes_select_tenant" ON public.credit_notes
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "credit_notes_insert_tenant" ON public.credit_notes;
CREATE POLICY "credit_notes_insert_tenant" ON public.credit_notes
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "credit_notes_update_tenant" ON public.credit_notes;
CREATE POLICY "credit_notes_update_tenant" ON public.credit_notes
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "credit_notes_delete_tenant" ON public.credit_notes;
CREATE POLICY "credit_notes_delete_tenant" ON public.credit_notes
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- daily_activity_reports
-- ============================================================
ALTER TABLE public.daily_activity_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "daily_activity_reports_select_tenant" ON public.daily_activity_reports;
CREATE POLICY "daily_activity_reports_select_tenant" ON public.daily_activity_reports
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "daily_activity_reports_insert_tenant" ON public.daily_activity_reports;
CREATE POLICY "daily_activity_reports_insert_tenant" ON public.daily_activity_reports
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "daily_activity_reports_update_tenant" ON public.daily_activity_reports;
CREATE POLICY "daily_activity_reports_update_tenant" ON public.daily_activity_reports
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "daily_activity_reports_delete_tenant" ON public.daily_activity_reports;
CREATE POLICY "daily_activity_reports_delete_tenant" ON public.daily_activity_reports
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- department_delegations
-- ============================================================
ALTER TABLE public.department_delegations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "department_delegations_select_tenant" ON public.department_delegations;
CREATE POLICY "department_delegations_select_tenant" ON public.department_delegations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "department_delegations_insert_tenant" ON public.department_delegations;
CREATE POLICY "department_delegations_insert_tenant" ON public.department_delegations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "department_delegations_update_tenant" ON public.department_delegations;
CREATE POLICY "department_delegations_update_tenant" ON public.department_delegations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "department_delegations_delete_tenant" ON public.department_delegations;
CREATE POLICY "department_delegations_delete_tenant" ON public.department_delegations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- departments
-- ============================================================
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "departments_select_tenant" ON public.departments;
CREATE POLICY "departments_select_tenant" ON public.departments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "departments_insert_tenant" ON public.departments;
CREATE POLICY "departments_insert_tenant" ON public.departments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "departments_update_tenant" ON public.departments;
CREATE POLICY "departments_update_tenant" ON public.departments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "departments_delete_tenant" ON public.departments;
CREATE POLICY "departments_delete_tenant" ON public.departments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- developmental_milestones
-- ============================================================
ALTER TABLE public.developmental_milestones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "developmental_milestones_select_tenant" ON public.developmental_milestones;
CREATE POLICY "developmental_milestones_select_tenant" ON public.developmental_milestones
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "developmental_milestones_insert_tenant" ON public.developmental_milestones;
CREATE POLICY "developmental_milestones_insert_tenant" ON public.developmental_milestones
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "developmental_milestones_update_tenant" ON public.developmental_milestones;
CREATE POLICY "developmental_milestones_update_tenant" ON public.developmental_milestones
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "developmental_milestones_delete_tenant" ON public.developmental_milestones;
CREATE POLICY "developmental_milestones_delete_tenant" ON public.developmental_milestones
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- disciplinary_hearings
-- ============================================================
ALTER TABLE public.disciplinary_hearings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "disciplinary_hearings_select_tenant" ON public.disciplinary_hearings;
CREATE POLICY "disciplinary_hearings_select_tenant" ON public.disciplinary_hearings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_hearings_insert_tenant" ON public.disciplinary_hearings;
CREATE POLICY "disciplinary_hearings_insert_tenant" ON public.disciplinary_hearings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_hearings_update_tenant" ON public.disciplinary_hearings;
CREATE POLICY "disciplinary_hearings_update_tenant" ON public.disciplinary_hearings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_hearings_delete_tenant" ON public.disciplinary_hearings;
CREATE POLICY "disciplinary_hearings_delete_tenant" ON public.disciplinary_hearings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- disciplinary_sanctions
-- ============================================================
ALTER TABLE public.disciplinary_sanctions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "disciplinary_sanctions_select_tenant" ON public.disciplinary_sanctions;
CREATE POLICY "disciplinary_sanctions_select_tenant" ON public.disciplinary_sanctions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_sanctions_insert_tenant" ON public.disciplinary_sanctions;
CREATE POLICY "disciplinary_sanctions_insert_tenant" ON public.disciplinary_sanctions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_sanctions_update_tenant" ON public.disciplinary_sanctions;
CREATE POLICY "disciplinary_sanctions_update_tenant" ON public.disciplinary_sanctions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_sanctions_delete_tenant" ON public.disciplinary_sanctions;
CREATE POLICY "disciplinary_sanctions_delete_tenant" ON public.disciplinary_sanctions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- discipline_actions
-- ============================================================
ALTER TABLE public.discipline_actions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "discipline_actions_select_tenant" ON public.discipline_actions;
CREATE POLICY "discipline_actions_select_tenant" ON public.discipline_actions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "discipline_actions_insert_tenant" ON public.discipline_actions;
CREATE POLICY "discipline_actions_insert_tenant" ON public.discipline_actions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "discipline_actions_update_tenant" ON public.discipline_actions;
CREATE POLICY "discipline_actions_update_tenant" ON public.discipline_actions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "discipline_actions_delete_tenant" ON public.discipline_actions;
CREATE POLICY "discipline_actions_delete_tenant" ON public.discipline_actions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- dormitories
-- ============================================================
ALTER TABLE public.dormitories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dormitories_select_tenant" ON public.dormitories;
CREATE POLICY "dormitories_select_tenant" ON public.dormitories
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitories_insert_tenant" ON public.dormitories;
CREATE POLICY "dormitories_insert_tenant" ON public.dormitories
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitories_update_tenant" ON public.dormitories;
CREATE POLICY "dormitories_update_tenant" ON public.dormitories
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitories_delete_tenant" ON public.dormitories;
CREATE POLICY "dormitories_delete_tenant" ON public.dormitories
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- dormitory_rooms
-- ============================================================
ALTER TABLE public.dormitory_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dormitory_rooms_select_tenant" ON public.dormitory_rooms;
CREATE POLICY "dormitory_rooms_select_tenant" ON public.dormitory_rooms
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitory_rooms_insert_tenant" ON public.dormitory_rooms;
CREATE POLICY "dormitory_rooms_insert_tenant" ON public.dormitory_rooms
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitory_rooms_update_tenant" ON public.dormitory_rooms;
CREATE POLICY "dormitory_rooms_update_tenant" ON public.dormitory_rooms
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitory_rooms_delete_tenant" ON public.dormitory_rooms;
CREATE POLICY "dormitory_rooms_delete_tenant" ON public.dormitory_rooms
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- driver_vehicle_assignments
-- ============================================================
ALTER TABLE public.driver_vehicle_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "driver_vehicle_assignments_select_tenant" ON public.driver_vehicle_assignments;
CREATE POLICY "driver_vehicle_assignments_select_tenant" ON public.driver_vehicle_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "driver_vehicle_assignments_insert_tenant" ON public.driver_vehicle_assignments;
CREATE POLICY "driver_vehicle_assignments_insert_tenant" ON public.driver_vehicle_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "driver_vehicle_assignments_update_tenant" ON public.driver_vehicle_assignments;
CREATE POLICY "driver_vehicle_assignments_update_tenant" ON public.driver_vehicle_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "driver_vehicle_assignments_delete_tenant" ON public.driver_vehicle_assignments;
CREATE POLICY "driver_vehicle_assignments_delete_tenant" ON public.driver_vehicle_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- exam_seating
-- ============================================================
ALTER TABLE public.exam_seating ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exam_seating_select_tenant" ON public.exam_seating;
CREATE POLICY "exam_seating_select_tenant" ON public.exam_seating
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_seating_insert_tenant" ON public.exam_seating;
CREATE POLICY "exam_seating_insert_tenant" ON public.exam_seating
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_seating_update_tenant" ON public.exam_seating;
CREATE POLICY "exam_seating_update_tenant" ON public.exam_seating
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_seating_delete_tenant" ON public.exam_seating;
CREATE POLICY "exam_seating_delete_tenant" ON public.exam_seating
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- exam_sessions
-- ============================================================
ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exam_sessions_select_tenant" ON public.exam_sessions;
CREATE POLICY "exam_sessions_select_tenant" ON public.exam_sessions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_sessions_insert_tenant" ON public.exam_sessions;
CREATE POLICY "exam_sessions_insert_tenant" ON public.exam_sessions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_sessions_update_tenant" ON public.exam_sessions;
CREATE POLICY "exam_sessions_update_tenant" ON public.exam_sessions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_sessions_delete_tenant" ON public.exam_sessions;
CREATE POLICY "exam_sessions_delete_tenant" ON public.exam_sessions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- exam_timetable_entries
-- ============================================================
ALTER TABLE public.exam_timetable_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exam_timetable_entries_select_tenant" ON public.exam_timetable_entries;
CREATE POLICY "exam_timetable_entries_select_tenant" ON public.exam_timetable_entries
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_timetable_entries_insert_tenant" ON public.exam_timetable_entries;
CREATE POLICY "exam_timetable_entries_insert_tenant" ON public.exam_timetable_entries
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_timetable_entries_update_tenant" ON public.exam_timetable_entries;
CREATE POLICY "exam_timetable_entries_update_tenant" ON public.exam_timetable_entries
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_timetable_entries_delete_tenant" ON public.exam_timetable_entries;
CREATE POLICY "exam_timetable_entries_delete_tenant" ON public.exam_timetable_entries
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- exeat_requests
-- ============================================================
ALTER TABLE public.exeat_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exeat_requests_select_tenant" ON public.exeat_requests;
CREATE POLICY "exeat_requests_select_tenant" ON public.exeat_requests
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exeat_requests_insert_tenant" ON public.exeat_requests;
CREATE POLICY "exeat_requests_insert_tenant" ON public.exeat_requests
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exeat_requests_update_tenant" ON public.exeat_requests;
CREATE POLICY "exeat_requests_update_tenant" ON public.exeat_requests
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exeat_requests_delete_tenant" ON public.exeat_requests;
CREATE POLICY "exeat_requests_delete_tenant" ON public.exeat_requests
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- extra_curricular_activities
-- ============================================================
ALTER TABLE public.extra_curricular_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "extra_curricular_activities_select_tenant" ON public.extra_curricular_activities;
CREATE POLICY "extra_curricular_activities_select_tenant" ON public.extra_curricular_activities
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "extra_curricular_activities_insert_tenant" ON public.extra_curricular_activities;
CREATE POLICY "extra_curricular_activities_insert_tenant" ON public.extra_curricular_activities
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "extra_curricular_activities_update_tenant" ON public.extra_curricular_activities;
CREATE POLICY "extra_curricular_activities_update_tenant" ON public.extra_curricular_activities
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "extra_curricular_activities_delete_tenant" ON public.extra_curricular_activities;
CREATE POLICY "extra_curricular_activities_delete_tenant" ON public.extra_curricular_activities
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- faculties
-- ============================================================
ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "faculties_select_tenant" ON public.faculties;
CREATE POLICY "faculties_select_tenant" ON public.faculties
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "faculties_insert_tenant" ON public.faculties;
CREATE POLICY "faculties_insert_tenant" ON public.faculties
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "faculties_update_tenant" ON public.faculties;
CREATE POLICY "faculties_update_tenant" ON public.faculties
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "faculties_delete_tenant" ON public.faculties;
CREATE POLICY "faculties_delete_tenant" ON public.faculties
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- feeding_logs
-- ============================================================
ALTER TABLE public.feeding_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "feeding_logs_select_tenant" ON public.feeding_logs;
CREATE POLICY "feeding_logs_select_tenant" ON public.feeding_logs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "feeding_logs_insert_tenant" ON public.feeding_logs;
CREATE POLICY "feeding_logs_insert_tenant" ON public.feeding_logs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "feeding_logs_update_tenant" ON public.feeding_logs;
CREATE POLICY "feeding_logs_update_tenant" ON public.feeding_logs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "feeding_logs_delete_tenant" ON public.feeding_logs;
CREATE POLICY "feeding_logs_delete_tenant" ON public.feeding_logs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- grade_levels
-- ============================================================
ALTER TABLE public.grade_levels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "grade_levels_select_tenant" ON public.grade_levels;
CREATE POLICY "grade_levels_select_tenant" ON public.grade_levels
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grade_levels_insert_tenant" ON public.grade_levels;
CREATE POLICY "grade_levels_insert_tenant" ON public.grade_levels
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grade_levels_update_tenant" ON public.grade_levels;
CREATE POLICY "grade_levels_update_tenant" ON public.grade_levels
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grade_levels_delete_tenant" ON public.grade_levels;
CREATE POLICY "grade_levels_delete_tenant" ON public.grade_levels
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- grading_systems
-- ============================================================
ALTER TABLE public.grading_systems ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "grading_systems_select_tenant" ON public.grading_systems;
CREATE POLICY "grading_systems_select_tenant" ON public.grading_systems
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grading_systems_insert_tenant" ON public.grading_systems;
CREATE POLICY "grading_systems_insert_tenant" ON public.grading_systems
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grading_systems_update_tenant" ON public.grading_systems;
CREATE POLICY "grading_systems_update_tenant" ON public.grading_systems
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grading_systems_delete_tenant" ON public.grading_systems;
CREATE POLICY "grading_systems_delete_tenant" ON public.grading_systems
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- guardians
-- ============================================================
ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guardians_select_tenant" ON public.guardians;
CREATE POLICY "guardians_select_tenant" ON public.guardians
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "guardians_insert_tenant" ON public.guardians;
CREATE POLICY "guardians_insert_tenant" ON public.guardians
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "guardians_update_tenant" ON public.guardians;
CREATE POLICY "guardians_update_tenant" ON public.guardians
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "guardians_delete_tenant" ON public.guardians;
CREATE POLICY "guardians_delete_tenant" ON public.guardians
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- hod_assignments
-- ============================================================
ALTER TABLE public.hod_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hod_assignments_select_tenant" ON public.hod_assignments;
CREATE POLICY "hod_assignments_select_tenant" ON public.hod_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hod_assignments_insert_tenant" ON public.hod_assignments;
CREATE POLICY "hod_assignments_insert_tenant" ON public.hod_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hod_assignments_update_tenant" ON public.hod_assignments;
CREATE POLICY "hod_assignments_update_tenant" ON public.hod_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hod_assignments_delete_tenant" ON public.hod_assignments;
CREATE POLICY "hod_assignments_delete_tenant" ON public.hod_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- hostel_allocations
-- ============================================================
ALTER TABLE public.hostel_allocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hostel_allocations_select_tenant" ON public.hostel_allocations;
CREATE POLICY "hostel_allocations_select_tenant" ON public.hostel_allocations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_allocations_insert_tenant" ON public.hostel_allocations;
CREATE POLICY "hostel_allocations_insert_tenant" ON public.hostel_allocations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_allocations_update_tenant" ON public.hostel_allocations;
CREATE POLICY "hostel_allocations_update_tenant" ON public.hostel_allocations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_allocations_delete_tenant" ON public.hostel_allocations;
CREATE POLICY "hostel_allocations_delete_tenant" ON public.hostel_allocations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- hostel_rooms
-- ============================================================
ALTER TABLE public.hostel_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hostel_rooms_select_tenant" ON public.hostel_rooms;
CREATE POLICY "hostel_rooms_select_tenant" ON public.hostel_rooms
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_rooms_insert_tenant" ON public.hostel_rooms;
CREATE POLICY "hostel_rooms_insert_tenant" ON public.hostel_rooms
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_rooms_update_tenant" ON public.hostel_rooms;
CREATE POLICY "hostel_rooms_update_tenant" ON public.hostel_rooms
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_rooms_delete_tenant" ON public.hostel_rooms;
CREATE POLICY "hostel_rooms_delete_tenant" ON public.hostel_rooms
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- house_points
-- ============================================================
ALTER TABLE public.house_points ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "house_points_select_tenant" ON public.house_points;
CREATE POLICY "house_points_select_tenant" ON public.house_points
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "house_points_insert_tenant" ON public.house_points;
CREATE POLICY "house_points_insert_tenant" ON public.house_points
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "house_points_update_tenant" ON public.house_points;
CREATE POLICY "house_points_update_tenant" ON public.house_points
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "house_points_delete_tenant" ON public.house_points;
CREATE POLICY "house_points_delete_tenant" ON public.house_points
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- houses
-- ============================================================
ALTER TABLE public.houses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "houses_select_tenant" ON public.houses;
CREATE POLICY "houses_select_tenant" ON public.houses
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "houses_insert_tenant" ON public.houses;
CREATE POLICY "houses_insert_tenant" ON public.houses
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "houses_update_tenant" ON public.houses;
CREATE POLICY "houses_update_tenant" ON public.houses
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "houses_delete_tenant" ON public.houses;
CREATE POLICY "houses_delete_tenant" ON public.houses
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- industry_attachments
-- ============================================================
ALTER TABLE public.industry_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "industry_attachments_select_tenant" ON public.industry_attachments;
CREATE POLICY "industry_attachments_select_tenant" ON public.industry_attachments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_attachments_insert_tenant" ON public.industry_attachments;
CREATE POLICY "industry_attachments_insert_tenant" ON public.industry_attachments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_attachments_update_tenant" ON public.industry_attachments;
CREATE POLICY "industry_attachments_update_tenant" ON public.industry_attachments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_attachments_delete_tenant" ON public.industry_attachments;
CREATE POLICY "industry_attachments_delete_tenant" ON public.industry_attachments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- industry_partners
-- ============================================================
ALTER TABLE public.industry_partners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "industry_partners_select_tenant" ON public.industry_partners;
CREATE POLICY "industry_partners_select_tenant" ON public.industry_partners
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_partners_insert_tenant" ON public.industry_partners;
CREATE POLICY "industry_partners_insert_tenant" ON public.industry_partners
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_partners_update_tenant" ON public.industry_partners;
CREATE POLICY "industry_partners_update_tenant" ON public.industry_partners
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_partners_delete_tenant" ON public.industry_partners;
CREATE POLICY "industry_partners_delete_tenant" ON public.industry_partners
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- integration_settings
-- ============================================================
ALTER TABLE public.integration_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "integration_settings_select_tenant" ON public.integration_settings;
CREATE POLICY "integration_settings_select_tenant" ON public.integration_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "integration_settings_insert_tenant" ON public.integration_settings;
CREATE POLICY "integration_settings_insert_tenant" ON public.integration_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "integration_settings_update_tenant" ON public.integration_settings;
CREATE POLICY "integration_settings_update_tenant" ON public.integration_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "integration_settings_delete_tenant" ON public.integration_settings;
CREATE POLICY "integration_settings_delete_tenant" ON public.integration_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- invigilator_assignments
-- ============================================================
ALTER TABLE public.invigilator_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invigilator_assignments_select_tenant" ON public.invigilator_assignments;
CREATE POLICY "invigilator_assignments_select_tenant" ON public.invigilator_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invigilator_assignments_insert_tenant" ON public.invigilator_assignments;
CREATE POLICY "invigilator_assignments_insert_tenant" ON public.invigilator_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invigilator_assignments_update_tenant" ON public.invigilator_assignments;
CREATE POLICY "invigilator_assignments_update_tenant" ON public.invigilator_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invigilator_assignments_delete_tenant" ON public.invigilator_assignments;
CREATE POLICY "invigilator_assignments_delete_tenant" ON public.invigilator_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- invoice_items
-- ============================================================
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invoice_items_select_tenant" ON public.invoice_items;
CREATE POLICY "invoice_items_select_tenant" ON public.invoice_items
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invoice_items_insert_tenant" ON public.invoice_items;
CREATE POLICY "invoice_items_insert_tenant" ON public.invoice_items
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invoice_items_update_tenant" ON public.invoice_items;
CREATE POLICY "invoice_items_update_tenant" ON public.invoice_items
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invoice_items_delete_tenant" ON public.invoice_items;
CREATE POLICY "invoice_items_delete_tenant" ON public.invoice_items
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- jss_practical_assessments
-- ============================================================
ALTER TABLE public.jss_practical_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "jss_practical_assessments_select_tenant" ON public.jss_practical_assessments;
CREATE POLICY "jss_practical_assessments_select_tenant" ON public.jss_practical_assessments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_assessments_insert_tenant" ON public.jss_practical_assessments;
CREATE POLICY "jss_practical_assessments_insert_tenant" ON public.jss_practical_assessments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_assessments_update_tenant" ON public.jss_practical_assessments;
CREATE POLICY "jss_practical_assessments_update_tenant" ON public.jss_practical_assessments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_assessments_delete_tenant" ON public.jss_practical_assessments;
CREATE POLICY "jss_practical_assessments_delete_tenant" ON public.jss_practical_assessments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- jss_practical_scores
-- ============================================================
ALTER TABLE public.jss_practical_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "jss_practical_scores_select_tenant" ON public.jss_practical_scores;
CREATE POLICY "jss_practical_scores_select_tenant" ON public.jss_practical_scores
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_scores_insert_tenant" ON public.jss_practical_scores;
CREATE POLICY "jss_practical_scores_insert_tenant" ON public.jss_practical_scores
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_scores_update_tenant" ON public.jss_practical_scores;
CREATE POLICY "jss_practical_scores_update_tenant" ON public.jss_practical_scores
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_scores_delete_tenant" ON public.jss_practical_scores;
CREATE POLICY "jss_practical_scores_delete_tenant" ON public.jss_practical_scores
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- kcpe_prep_modules
-- ============================================================
ALTER TABLE public.kcpe_prep_modules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kcpe_prep_modules_select_tenant" ON public.kcpe_prep_modules;
CREATE POLICY "kcpe_prep_modules_select_tenant" ON public.kcpe_prep_modules
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_prep_modules_insert_tenant" ON public.kcpe_prep_modules;
CREATE POLICY "kcpe_prep_modules_insert_tenant" ON public.kcpe_prep_modules
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_prep_modules_update_tenant" ON public.kcpe_prep_modules;
CREATE POLICY "kcpe_prep_modules_update_tenant" ON public.kcpe_prep_modules
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_prep_modules_delete_tenant" ON public.kcpe_prep_modules;
CREATE POLICY "kcpe_prep_modules_delete_tenant" ON public.kcpe_prep_modules
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- kcpe_student_progress
-- ============================================================
ALTER TABLE public.kcpe_student_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kcpe_student_progress_select_tenant" ON public.kcpe_student_progress;
CREATE POLICY "kcpe_student_progress_select_tenant" ON public.kcpe_student_progress
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_student_progress_insert_tenant" ON public.kcpe_student_progress;
CREATE POLICY "kcpe_student_progress_insert_tenant" ON public.kcpe_student_progress
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_student_progress_update_tenant" ON public.kcpe_student_progress;
CREATE POLICY "kcpe_student_progress_update_tenant" ON public.kcpe_student_progress
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_student_progress_delete_tenant" ON public.kcpe_student_progress;
CREATE POLICY "kcpe_student_progress_delete_tenant" ON public.kcpe_student_progress
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- lab_chemicals
-- ============================================================
ALTER TABLE public.lab_chemicals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lab_chemicals_select_tenant" ON public.lab_chemicals;
CREATE POLICY "lab_chemicals_select_tenant" ON public.lab_chemicals
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_chemicals_insert_tenant" ON public.lab_chemicals;
CREATE POLICY "lab_chemicals_insert_tenant" ON public.lab_chemicals
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_chemicals_update_tenant" ON public.lab_chemicals;
CREATE POLICY "lab_chemicals_update_tenant" ON public.lab_chemicals
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_chemicals_delete_tenant" ON public.lab_chemicals;
CREATE POLICY "lab_chemicals_delete_tenant" ON public.lab_chemicals
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- lab_equipment
-- ============================================================
ALTER TABLE public.lab_equipment ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lab_equipment_select_tenant" ON public.lab_equipment;
CREATE POLICY "lab_equipment_select_tenant" ON public.lab_equipment
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_equipment_insert_tenant" ON public.lab_equipment;
CREATE POLICY "lab_equipment_insert_tenant" ON public.lab_equipment
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_equipment_update_tenant" ON public.lab_equipment;
CREATE POLICY "lab_equipment_update_tenant" ON public.lab_equipment
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_equipment_delete_tenant" ON public.lab_equipment;
CREATE POLICY "lab_equipment_delete_tenant" ON public.lab_equipment
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- lab_maintenance
-- ============================================================
ALTER TABLE public.lab_maintenance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lab_maintenance_select_tenant" ON public.lab_maintenance;
CREATE POLICY "lab_maintenance_select_tenant" ON public.lab_maintenance
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_maintenance_insert_tenant" ON public.lab_maintenance;
CREATE POLICY "lab_maintenance_insert_tenant" ON public.lab_maintenance
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_maintenance_update_tenant" ON public.lab_maintenance;
CREATE POLICY "lab_maintenance_update_tenant" ON public.lab_maintenance
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_maintenance_delete_tenant" ON public.lab_maintenance;
CREATE POLICY "lab_maintenance_delete_tenant" ON public.lab_maintenance
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- library_books
-- ============================================================
ALTER TABLE public.library_books ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "library_books_select_tenant" ON public.library_books;
CREATE POLICY "library_books_select_tenant" ON public.library_books
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_books_insert_tenant" ON public.library_books;
CREATE POLICY "library_books_insert_tenant" ON public.library_books
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_books_update_tenant" ON public.library_books;
CREATE POLICY "library_books_update_tenant" ON public.library_books
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_books_delete_tenant" ON public.library_books;
CREATE POLICY "library_books_delete_tenant" ON public.library_books
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- library_borrowings
-- ============================================================
ALTER TABLE public.library_borrowings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "library_borrowings_select_tenant" ON public.library_borrowings;
CREATE POLICY "library_borrowings_select_tenant" ON public.library_borrowings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_borrowings_insert_tenant" ON public.library_borrowings;
CREATE POLICY "library_borrowings_insert_tenant" ON public.library_borrowings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_borrowings_update_tenant" ON public.library_borrowings;
CREATE POLICY "library_borrowings_update_tenant" ON public.library_borrowings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_borrowings_delete_tenant" ON public.library_borrowings;
CREATE POLICY "library_borrowings_delete_tenant" ON public.library_borrowings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- library_fines
-- ============================================================
ALTER TABLE public.library_fines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "library_fines_select_tenant" ON public.library_fines;
CREATE POLICY "library_fines_select_tenant" ON public.library_fines
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_fines_insert_tenant" ON public.library_fines;
CREATE POLICY "library_fines_insert_tenant" ON public.library_fines
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_fines_update_tenant" ON public.library_fines;
CREATE POLICY "library_fines_update_tenant" ON public.library_fines
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_fines_delete_tenant" ON public.library_fines;
CREATE POLICY "library_fines_delete_tenant" ON public.library_fines
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- library_reservations
-- ============================================================
ALTER TABLE public.library_reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "library_reservations_select_tenant" ON public.library_reservations;
CREATE POLICY "library_reservations_select_tenant" ON public.library_reservations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_reservations_insert_tenant" ON public.library_reservations;
CREATE POLICY "library_reservations_insert_tenant" ON public.library_reservations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_reservations_update_tenant" ON public.library_reservations;
CREATE POLICY "library_reservations_update_tenant" ON public.library_reservations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_reservations_delete_tenant" ON public.library_reservations;
CREATE POLICY "library_reservations_delete_tenant" ON public.library_reservations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- lms_assignments
-- ============================================================
ALTER TABLE public.lms_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lms_assignments_select_tenant" ON public.lms_assignments;
CREATE POLICY "lms_assignments_select_tenant" ON public.lms_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lms_assignments_insert_tenant" ON public.lms_assignments;
CREATE POLICY "lms_assignments_insert_tenant" ON public.lms_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lms_assignments_update_tenant" ON public.lms_assignments;
CREATE POLICY "lms_assignments_update_tenant" ON public.lms_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lms_assignments_delete_tenant" ON public.lms_assignments;
CREATE POLICY "lms_assignments_delete_tenant" ON public.lms_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- medical_records
-- ============================================================
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "medical_records_select_tenant" ON public.medical_records;
CREATE POLICY "medical_records_select_tenant" ON public.medical_records
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "medical_records_insert_tenant" ON public.medical_records;
CREATE POLICY "medical_records_insert_tenant" ON public.medical_records
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "medical_records_update_tenant" ON public.medical_records;
CREATE POLICY "medical_records_update_tenant" ON public.medical_records
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "medical_records_delete_tenant" ON public.medical_records;
CREATE POLICY "medical_records_delete_tenant" ON public.medical_records
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- mess_bills
-- ============================================================
ALTER TABLE public.mess_bills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mess_bills_select_tenant" ON public.mess_bills;
CREATE POLICY "mess_bills_select_tenant" ON public.mess_bills
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mess_bills_insert_tenant" ON public.mess_bills;
CREATE POLICY "mess_bills_insert_tenant" ON public.mess_bills
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mess_bills_update_tenant" ON public.mess_bills;
CREATE POLICY "mess_bills_update_tenant" ON public.mess_bills
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mess_bills_delete_tenant" ON public.mess_bills;
CREATE POLICY "mess_bills_delete_tenant" ON public.mess_bills
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- mpesa_settings
-- ============================================================
ALTER TABLE public.mpesa_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mpesa_settings_select_tenant" ON public.mpesa_settings;
CREATE POLICY "mpesa_settings_select_tenant" ON public.mpesa_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mpesa_settings_insert_tenant" ON public.mpesa_settings;
CREATE POLICY "mpesa_settings_insert_tenant" ON public.mpesa_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mpesa_settings_update_tenant" ON public.mpesa_settings;
CREATE POLICY "mpesa_settings_update_tenant" ON public.mpesa_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mpesa_settings_delete_tenant" ON public.mpesa_settings;
CREATE POLICY "mpesa_settings_delete_tenant" ON public.mpesa_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- nap_logs
-- ============================================================
ALTER TABLE public.nap_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "nap_logs_select_tenant" ON public.nap_logs;
CREATE POLICY "nap_logs_select_tenant" ON public.nap_logs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "nap_logs_insert_tenant" ON public.nap_logs;
CREATE POLICY "nap_logs_insert_tenant" ON public.nap_logs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "nap_logs_update_tenant" ON public.nap_logs;
CREATE POLICY "nap_logs_update_tenant" ON public.nap_logs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "nap_logs_delete_tenant" ON public.nap_logs;
CREATE POLICY "nap_logs_delete_tenant" ON public.nap_logs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- parental_consents
-- ============================================================
ALTER TABLE public.parental_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "parental_consents_select_tenant" ON public.parental_consents;
CREATE POLICY "parental_consents_select_tenant" ON public.parental_consents
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "parental_consents_insert_tenant" ON public.parental_consents;
CREATE POLICY "parental_consents_insert_tenant" ON public.parental_consents
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "parental_consents_update_tenant" ON public.parental_consents;
CREATE POLICY "parental_consents_update_tenant" ON public.parental_consents
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "parental_consents_delete_tenant" ON public.parental_consents;
CREATE POLICY "parental_consents_delete_tenant" ON public.parental_consents
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- payment_history
-- ============================================================
ALTER TABLE public.payment_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payment_history_select_tenant" ON public.payment_history;
CREATE POLICY "payment_history_select_tenant" ON public.payment_history
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_history_insert_tenant" ON public.payment_history;
CREATE POLICY "payment_history_insert_tenant" ON public.payment_history
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_history_update_tenant" ON public.payment_history;
CREATE POLICY "payment_history_update_tenant" ON public.payment_history
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_history_delete_tenant" ON public.payment_history;
CREATE POLICY "payment_history_delete_tenant" ON public.payment_history
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- payment_plans
-- ============================================================
ALTER TABLE public.payment_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payment_plans_select_tenant" ON public.payment_plans;
CREATE POLICY "payment_plans_select_tenant" ON public.payment_plans
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_plans_insert_tenant" ON public.payment_plans;
CREATE POLICY "payment_plans_insert_tenant" ON public.payment_plans
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_plans_update_tenant" ON public.payment_plans;
CREATE POLICY "payment_plans_update_tenant" ON public.payment_plans
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_plans_delete_tenant" ON public.payment_plans;
CREATE POLICY "payment_plans_delete_tenant" ON public.payment_plans
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- prefect_board
-- ============================================================
ALTER TABLE public.prefect_board ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "prefect_board_select_tenant" ON public.prefect_board;
CREATE POLICY "prefect_board_select_tenant" ON public.prefect_board
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_board_insert_tenant" ON public.prefect_board;
CREATE POLICY "prefect_board_insert_tenant" ON public.prefect_board
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_board_update_tenant" ON public.prefect_board;
CREATE POLICY "prefect_board_update_tenant" ON public.prefect_board
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_board_delete_tenant" ON public.prefect_board;
CREATE POLICY "prefect_board_delete_tenant" ON public.prefect_board
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- prefect_duty_roster
-- ============================================================
ALTER TABLE public.prefect_duty_roster ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "prefect_duty_roster_select_tenant" ON public.prefect_duty_roster;
CREATE POLICY "prefect_duty_roster_select_tenant" ON public.prefect_duty_roster
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_duty_roster_insert_tenant" ON public.prefect_duty_roster;
CREATE POLICY "prefect_duty_roster_insert_tenant" ON public.prefect_duty_roster
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_duty_roster_update_tenant" ON public.prefect_duty_roster;
CREATE POLICY "prefect_duty_roster_update_tenant" ON public.prefect_duty_roster
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_duty_roster_delete_tenant" ON public.prefect_duty_roster;
CREATE POLICY "prefect_duty_roster_delete_tenant" ON public.prefect_duty_roster
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- principal_transfer_requests
-- ============================================================
ALTER TABLE public.principal_transfer_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "principal_transfer_requests_select_tenant" ON public.principal_transfer_requests;
CREATE POLICY "principal_transfer_requests_select_tenant" ON public.principal_transfer_requests
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "principal_transfer_requests_insert_tenant" ON public.principal_transfer_requests;
CREATE POLICY "principal_transfer_requests_insert_tenant" ON public.principal_transfer_requests
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "principal_transfer_requests_update_tenant" ON public.principal_transfer_requests;
CREATE POLICY "principal_transfer_requests_update_tenant" ON public.principal_transfer_requests
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "principal_transfer_requests_delete_tenant" ON public.principal_transfer_requests;
CREATE POLICY "principal_transfer_requests_delete_tenant" ON public.principal_transfer_requests
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- programs
-- ============================================================
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "programs_select_tenant" ON public.programs;
CREATE POLICY "programs_select_tenant" ON public.programs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "programs_insert_tenant" ON public.programs;
CREATE POLICY "programs_insert_tenant" ON public.programs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "programs_update_tenant" ON public.programs;
CREATE POLICY "programs_update_tenant" ON public.programs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "programs_delete_tenant" ON public.programs;
CREATE POLICY "programs_delete_tenant" ON public.programs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- public_users — SKIPPED: table may not exist as standalone
-- (Prisma model maps to auth schema or is a view)
-- ============================================================

-- ============================================================
-- reading_levels
-- ============================================================
ALTER TABLE public.reading_levels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reading_levels_select_tenant" ON public.reading_levels;
CREATE POLICY "reading_levels_select_tenant" ON public.reading_levels
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "reading_levels_insert_tenant" ON public.reading_levels;
CREATE POLICY "reading_levels_insert_tenant" ON public.reading_levels
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "reading_levels_update_tenant" ON public.reading_levels;
CREATE POLICY "reading_levels_update_tenant" ON public.reading_levels
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "reading_levels_delete_tenant" ON public.reading_levels;
CREATE POLICY "reading_levels_delete_tenant" ON public.reading_levels
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- refunds
-- ============================================================
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "refunds_select_tenant" ON public.refunds;
CREATE POLICY "refunds_select_tenant" ON public.refunds
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "refunds_insert_tenant" ON public.refunds;
CREATE POLICY "refunds_insert_tenant" ON public.refunds
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "refunds_update_tenant" ON public.refunds;
CREATE POLICY "refunds_update_tenant" ON public.refunds
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "refunds_delete_tenant" ON public.refunds;
CREATE POLICY "refunds_delete_tenant" ON public.refunds
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- research_projects
-- ============================================================
ALTER TABLE public.research_projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "research_projects_select_tenant" ON public.research_projects;
CREATE POLICY "research_projects_select_tenant" ON public.research_projects
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "research_projects_insert_tenant" ON public.research_projects;
CREATE POLICY "research_projects_insert_tenant" ON public.research_projects
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "research_projects_update_tenant" ON public.research_projects;
CREATE POLICY "research_projects_update_tenant" ON public.research_projects
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "research_projects_delete_tenant" ON public.research_projects;
CREATE POLICY "research_projects_delete_tenant" ON public.research_projects
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- route_stops
-- ============================================================
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "route_stops_select_tenant" ON public.route_stops;
CREATE POLICY "route_stops_select_tenant" ON public.route_stops
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "route_stops_insert_tenant" ON public.route_stops;
CREATE POLICY "route_stops_insert_tenant" ON public.route_stops
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "route_stops_update_tenant" ON public.route_stops;
CREATE POLICY "route_stops_update_tenant" ON public.route_stops
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "route_stops_delete_tenant" ON public.route_stops;
CREATE POLICY "route_stops_delete_tenant" ON public.route_stops
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- schools
-- ============================================================
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "schools_select_tenant" ON public.schools;
CREATE POLICY "schools_select_tenant" ON public.schools
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "schools_insert_tenant" ON public.schools;
CREATE POLICY "schools_insert_tenant" ON public.schools
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "schools_update_tenant" ON public.schools;
CREATE POLICY "schools_update_tenant" ON public.schools
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "schools_delete_tenant" ON public.schools;
CREATE POLICY "schools_delete_tenant" ON public.schools
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- security_audit_events
-- ============================================================
ALTER TABLE public.security_audit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "security_audit_events_select_tenant" ON public.security_audit_events;
CREATE POLICY "security_audit_events_select_tenant" ON public.security_audit_events
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_events_insert_tenant" ON public.security_audit_events;
CREATE POLICY "security_audit_events_insert_tenant" ON public.security_audit_events
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_events_update_tenant" ON public.security_audit_events;
CREATE POLICY "security_audit_events_update_tenant" ON public.security_audit_events
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_events_delete_tenant" ON public.security_audit_events;
CREATE POLICY "security_audit_events_delete_tenant" ON public.security_audit_events
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- security_audit_log
-- ============================================================
ALTER TABLE public.security_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "security_audit_log_select_tenant" ON public.security_audit_log;
CREATE POLICY "security_audit_log_select_tenant" ON public.security_audit_log
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_log_insert_tenant" ON public.security_audit_log;
CREATE POLICY "security_audit_log_insert_tenant" ON public.security_audit_log
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_log_update_tenant" ON public.security_audit_log;
CREATE POLICY "security_audit_log_update_tenant" ON public.security_audit_log
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_log_delete_tenant" ON public.security_audit_log;
CREATE POLICY "security_audit_log_delete_tenant" ON public.security_audit_log
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- semesters
-- ============================================================
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "semesters_select_tenant" ON public.semesters;
CREATE POLICY "semesters_select_tenant" ON public.semesters
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "semesters_insert_tenant" ON public.semesters;
CREATE POLICY "semesters_insert_tenant" ON public.semesters
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "semesters_update_tenant" ON public.semesters;
CREATE POLICY "semesters_update_tenant" ON public.semesters
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "semesters_delete_tenant" ON public.semesters;
CREATE POLICY "semesters_delete_tenant" ON public.semesters
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- sms_settings
-- ============================================================
ALTER TABLE public.sms_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sms_settings_select_tenant" ON public.sms_settings;
CREATE POLICY "sms_settings_select_tenant" ON public.sms_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sms_settings_insert_tenant" ON public.sms_settings;
CREATE POLICY "sms_settings_insert_tenant" ON public.sms_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sms_settings_update_tenant" ON public.sms_settings;
CREATE POLICY "sms_settings_update_tenant" ON public.sms_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sms_settings_delete_tenant" ON public.sms_settings;
CREATE POLICY "sms_settings_delete_tenant" ON public.sms_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- sports_events
-- ============================================================
ALTER TABLE public.sports_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sports_events_select_tenant" ON public.sports_events;
CREATE POLICY "sports_events_select_tenant" ON public.sports_events
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_events_insert_tenant" ON public.sports_events;
CREATE POLICY "sports_events_insert_tenant" ON public.sports_events
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_events_update_tenant" ON public.sports_events;
CREATE POLICY "sports_events_update_tenant" ON public.sports_events
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_events_delete_tenant" ON public.sports_events;
CREATE POLICY "sports_events_delete_tenant" ON public.sports_events
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- sports_team_members
-- ============================================================
ALTER TABLE public.sports_team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sports_team_members_select_tenant" ON public.sports_team_members;
CREATE POLICY "sports_team_members_select_tenant" ON public.sports_team_members
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_team_members_insert_tenant" ON public.sports_team_members;
CREATE POLICY "sports_team_members_insert_tenant" ON public.sports_team_members
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_team_members_update_tenant" ON public.sports_team_members;
CREATE POLICY "sports_team_members_update_tenant" ON public.sports_team_members
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_team_members_delete_tenant" ON public.sports_team_members;
CREATE POLICY "sports_team_members_delete_tenant" ON public.sports_team_members
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- sports_teams
-- ============================================================
ALTER TABLE public.sports_teams ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sports_teams_select_tenant" ON public.sports_teams;
CREATE POLICY "sports_teams_select_tenant" ON public.sports_teams
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_teams_insert_tenant" ON public.sports_teams;
CREATE POLICY "sports_teams_insert_tenant" ON public.sports_teams
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_teams_update_tenant" ON public.sports_teams;
CREATE POLICY "sports_teams_update_tenant" ON public.sports_teams
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_teams_delete_tenant" ON public.sports_teams;
CREATE POLICY "sports_teams_delete_tenant" ON public.sports_teams
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- staff_departments
-- ============================================================
ALTER TABLE public.staff_departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_departments_select_tenant" ON public.staff_departments;
CREATE POLICY "staff_departments_select_tenant" ON public.staff_departments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_departments_insert_tenant" ON public.staff_departments;
CREATE POLICY "staff_departments_insert_tenant" ON public.staff_departments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_departments_update_tenant" ON public.staff_departments;
CREATE POLICY "staff_departments_update_tenant" ON public.staff_departments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_departments_delete_tenant" ON public.staff_departments;
CREATE POLICY "staff_departments_delete_tenant" ON public.staff_departments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- staff_leave_balances
-- ============================================================
ALTER TABLE public.staff_leave_balances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_leave_balances_select_tenant" ON public.staff_leave_balances;
CREATE POLICY "staff_leave_balances_select_tenant" ON public.staff_leave_balances
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_balances_insert_tenant" ON public.staff_leave_balances;
CREATE POLICY "staff_leave_balances_insert_tenant" ON public.staff_leave_balances
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_balances_update_tenant" ON public.staff_leave_balances;
CREATE POLICY "staff_leave_balances_update_tenant" ON public.staff_leave_balances
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_balances_delete_tenant" ON public.staff_leave_balances;
CREATE POLICY "staff_leave_balances_delete_tenant" ON public.staff_leave_balances
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- staff_leave_requests
-- ============================================================
ALTER TABLE public.staff_leave_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_leave_requests_select_tenant" ON public.staff_leave_requests;
CREATE POLICY "staff_leave_requests_select_tenant" ON public.staff_leave_requests
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_requests_insert_tenant" ON public.staff_leave_requests;
CREATE POLICY "staff_leave_requests_insert_tenant" ON public.staff_leave_requests
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_requests_update_tenant" ON public.staff_leave_requests;
CREATE POLICY "staff_leave_requests_update_tenant" ON public.staff_leave_requests
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_requests_delete_tenant" ON public.staff_leave_requests;
CREATE POLICY "staff_leave_requests_delete_tenant" ON public.staff_leave_requests
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- staff_subject_assignments
-- ============================================================
ALTER TABLE public.staff_subject_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_subject_assignments_select_tenant" ON public.staff_subject_assignments;
CREATE POLICY "staff_subject_assignments_select_tenant" ON public.staff_subject_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_subject_assignments_insert_tenant" ON public.staff_subject_assignments;
CREATE POLICY "staff_subject_assignments_insert_tenant" ON public.staff_subject_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_subject_assignments_update_tenant" ON public.staff_subject_assignments;
CREATE POLICY "staff_subject_assignments_update_tenant" ON public.staff_subject_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_subject_assignments_delete_tenant" ON public.staff_subject_assignments;
CREATE POLICY "staff_subject_assignments_delete_tenant" ON public.staff_subject_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_achievements
-- ============================================================
ALTER TABLE public.student_achievements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_achievements_select_tenant" ON public.student_achievements;
CREATE POLICY "student_achievements_select_tenant" ON public.student_achievements
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_achievements_insert_tenant" ON public.student_achievements;
CREATE POLICY "student_achievements_insert_tenant" ON public.student_achievements
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_achievements_update_tenant" ON public.student_achievements;
CREATE POLICY "student_achievements_update_tenant" ON public.student_achievements
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_achievements_delete_tenant" ON public.student_achievements;
CREATE POLICY "student_achievements_delete_tenant" ON public.student_achievements
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_certificates
-- ============================================================
ALTER TABLE public.student_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_certificates_select_tenant" ON public.student_certificates;
CREATE POLICY "student_certificates_select_tenant" ON public.student_certificates
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_certificates_insert_tenant" ON public.student_certificates;
CREATE POLICY "student_certificates_insert_tenant" ON public.student_certificates
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_certificates_update_tenant" ON public.student_certificates;
CREATE POLICY "student_certificates_update_tenant" ON public.student_certificates
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_certificates_delete_tenant" ON public.student_certificates;
CREATE POLICY "student_certificates_delete_tenant" ON public.student_certificates
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_clubs
-- ============================================================
ALTER TABLE public.student_clubs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_clubs_select_tenant" ON public.student_clubs;
CREATE POLICY "student_clubs_select_tenant" ON public.student_clubs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_clubs_insert_tenant" ON public.student_clubs;
CREATE POLICY "student_clubs_insert_tenant" ON public.student_clubs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_clubs_update_tenant" ON public.student_clubs;
CREATE POLICY "student_clubs_update_tenant" ON public.student_clubs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_clubs_delete_tenant" ON public.student_clubs;
CREATE POLICY "student_clubs_delete_tenant" ON public.student_clubs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_course_enrollments
-- ============================================================
ALTER TABLE public.student_course_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_course_enrollments_select_tenant" ON public.student_course_enrollments;
CREATE POLICY "student_course_enrollments_select_tenant" ON public.student_course_enrollments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_course_enrollments_insert_tenant" ON public.student_course_enrollments;
CREATE POLICY "student_course_enrollments_insert_tenant" ON public.student_course_enrollments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_course_enrollments_update_tenant" ON public.student_course_enrollments;
CREATE POLICY "student_course_enrollments_update_tenant" ON public.student_course_enrollments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_course_enrollments_delete_tenant" ON public.student_course_enrollments;
CREATE POLICY "student_course_enrollments_delete_tenant" ON public.student_course_enrollments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_enrollments
-- ============================================================
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_enrollments_select_tenant" ON public.student_enrollments;
CREATE POLICY "student_enrollments_select_tenant" ON public.student_enrollments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_enrollments_insert_tenant" ON public.student_enrollments;
CREATE POLICY "student_enrollments_insert_tenant" ON public.student_enrollments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_enrollments_update_tenant" ON public.student_enrollments;
CREATE POLICY "student_enrollments_update_tenant" ON public.student_enrollments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_enrollments_delete_tenant" ON public.student_enrollments;
CREATE POLICY "student_enrollments_delete_tenant" ON public.student_enrollments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_guardians
-- ============================================================
ALTER TABLE public.student_guardians ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_guardians_select_tenant" ON public.student_guardians;
CREATE POLICY "student_guardians_select_tenant" ON public.student_guardians
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_guardians_insert_tenant" ON public.student_guardians;
CREATE POLICY "student_guardians_insert_tenant" ON public.student_guardians
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_guardians_update_tenant" ON public.student_guardians;
CREATE POLICY "student_guardians_update_tenant" ON public.student_guardians
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_guardians_delete_tenant" ON public.student_guardians;
CREATE POLICY "student_guardians_delete_tenant" ON public.student_guardians
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_house_assignments
-- ============================================================
ALTER TABLE public.student_house_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_house_assignments_select_tenant" ON public.student_house_assignments;
CREATE POLICY "student_house_assignments_select_tenant" ON public.student_house_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_house_assignments_insert_tenant" ON public.student_house_assignments;
CREATE POLICY "student_house_assignments_insert_tenant" ON public.student_house_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_house_assignments_update_tenant" ON public.student_house_assignments;
CREATE POLICY "student_house_assignments_update_tenant" ON public.student_house_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_house_assignments_delete_tenant" ON public.student_house_assignments;
CREATE POLICY "student_house_assignments_delete_tenant" ON public.student_house_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_medical_records
-- ============================================================
ALTER TABLE public.student_medical_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_medical_records_select_tenant" ON public.student_medical_records;
CREATE POLICY "student_medical_records_select_tenant" ON public.student_medical_records
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_medical_records_insert_tenant" ON public.student_medical_records;
CREATE POLICY "student_medical_records_insert_tenant" ON public.student_medical_records
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_medical_records_update_tenant" ON public.student_medical_records;
CREATE POLICY "student_medical_records_update_tenant" ON public.student_medical_records
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_medical_records_delete_tenant" ON public.student_medical_records;
CREATE POLICY "student_medical_records_delete_tenant" ON public.student_medical_records
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_program_enrollments
-- ============================================================
ALTER TABLE public.student_program_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_program_enrollments_select_tenant" ON public.student_program_enrollments;
CREATE POLICY "student_program_enrollments_select_tenant" ON public.student_program_enrollments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_program_enrollments_insert_tenant" ON public.student_program_enrollments;
CREATE POLICY "student_program_enrollments_insert_tenant" ON public.student_program_enrollments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_program_enrollments_update_tenant" ON public.student_program_enrollments;
CREATE POLICY "student_program_enrollments_update_tenant" ON public.student_program_enrollments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_program_enrollments_delete_tenant" ON public.student_program_enrollments;
CREATE POLICY "student_program_enrollments_delete_tenant" ON public.student_program_enrollments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_subject_combinations
-- ============================================================
ALTER TABLE public.student_subject_combinations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_subject_combinations_select_tenant" ON public.student_subject_combinations;
CREATE POLICY "student_subject_combinations_select_tenant" ON public.student_subject_combinations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_subject_combinations_insert_tenant" ON public.student_subject_combinations;
CREATE POLICY "student_subject_combinations_insert_tenant" ON public.student_subject_combinations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_subject_combinations_update_tenant" ON public.student_subject_combinations;
CREATE POLICY "student_subject_combinations_update_tenant" ON public.student_subject_combinations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_subject_combinations_delete_tenant" ON public.student_subject_combinations;
CREATE POLICY "student_subject_combinations_delete_tenant" ON public.student_subject_combinations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- subject_assignments
-- ============================================================
ALTER TABLE public.subject_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subject_assignments_select_tenant" ON public.subject_assignments;
CREATE POLICY "subject_assignments_select_tenant" ON public.subject_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_assignments_insert_tenant" ON public.subject_assignments;
CREATE POLICY "subject_assignments_insert_tenant" ON public.subject_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_assignments_update_tenant" ON public.subject_assignments;
CREATE POLICY "subject_assignments_update_tenant" ON public.subject_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_assignments_delete_tenant" ON public.subject_assignments;
CREATE POLICY "subject_assignments_delete_tenant" ON public.subject_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- subject_combinations
-- ============================================================
ALTER TABLE public.subject_combinations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subject_combinations_select_tenant" ON public.subject_combinations;
CREATE POLICY "subject_combinations_select_tenant" ON public.subject_combinations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_combinations_insert_tenant" ON public.subject_combinations;
CREATE POLICY "subject_combinations_insert_tenant" ON public.subject_combinations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_combinations_update_tenant" ON public.subject_combinations;
CREATE POLICY "subject_combinations_update_tenant" ON public.subject_combinations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_combinations_delete_tenant" ON public.subject_combinations;
CREATE POLICY "subject_combinations_delete_tenant" ON public.subject_combinations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- system_settings
-- ============================================================
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "system_settings_select_tenant" ON public.system_settings;
CREATE POLICY "system_settings_select_tenant" ON public.system_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "system_settings_insert_tenant" ON public.system_settings;
CREATE POLICY "system_settings_insert_tenant" ON public.system_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "system_settings_update_tenant" ON public.system_settings;
CREATE POLICY "system_settings_update_tenant" ON public.system_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "system_settings_delete_tenant" ON public.system_settings;
CREATE POLICY "system_settings_delete_tenant" ON public.system_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- tenant_settings
-- ============================================================
ALTER TABLE public.tenant_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_settings_select_tenant" ON public.tenant_settings;
CREATE POLICY "tenant_settings_select_tenant" ON public.tenant_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "tenant_settings_insert_tenant" ON public.tenant_settings;
CREATE POLICY "tenant_settings_insert_tenant" ON public.tenant_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "tenant_settings_update_tenant" ON public.tenant_settings;
CREATE POLICY "tenant_settings_update_tenant" ON public.tenant_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "tenant_settings_delete_tenant" ON public.tenant_settings;
CREATE POLICY "tenant_settings_delete_tenant" ON public.tenant_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- thesis_submissions
-- ============================================================
ALTER TABLE public.thesis_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "thesis_submissions_select_tenant" ON public.thesis_submissions;
CREATE POLICY "thesis_submissions_select_tenant" ON public.thesis_submissions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "thesis_submissions_insert_tenant" ON public.thesis_submissions;
CREATE POLICY "thesis_submissions_insert_tenant" ON public.thesis_submissions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "thesis_submissions_update_tenant" ON public.thesis_submissions;
CREATE POLICY "thesis_submissions_update_tenant" ON public.thesis_submissions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "thesis_submissions_delete_tenant" ON public.thesis_submissions;
CREATE POLICY "thesis_submissions_delete_tenant" ON public.thesis_submissions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- timetable_entries
-- ============================================================
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "timetable_entries_select_tenant" ON public.timetable_entries;
CREATE POLICY "timetable_entries_select_tenant" ON public.timetable_entries
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetable_entries_insert_tenant" ON public.timetable_entries;
CREATE POLICY "timetable_entries_insert_tenant" ON public.timetable_entries
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetable_entries_update_tenant" ON public.timetable_entries;
CREATE POLICY "timetable_entries_update_tenant" ON public.timetable_entries
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetable_entries_delete_tenant" ON public.timetable_entries;
CREATE POLICY "timetable_entries_delete_tenant" ON public.timetable_entries
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- timetables
-- ============================================================
ALTER TABLE public.timetables ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "timetables_select_tenant" ON public.timetables;
CREATE POLICY "timetables_select_tenant" ON public.timetables
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetables_insert_tenant" ON public.timetables;
CREATE POLICY "timetables_insert_tenant" ON public.timetables
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetables_update_tenant" ON public.timetables;
CREATE POLICY "timetables_update_tenant" ON public.timetables
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetables_delete_tenant" ON public.timetables;
CREATE POLICY "timetables_delete_tenant" ON public.timetables
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- toilet_training_logs
-- ============================================================
ALTER TABLE public.toilet_training_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "toilet_training_logs_select_tenant" ON public.toilet_training_logs;
CREATE POLICY "toilet_training_logs_select_tenant" ON public.toilet_training_logs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "toilet_training_logs_insert_tenant" ON public.toilet_training_logs;
CREATE POLICY "toilet_training_logs_insert_tenant" ON public.toilet_training_logs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "toilet_training_logs_update_tenant" ON public.toilet_training_logs;
CREATE POLICY "toilet_training_logs_update_tenant" ON public.toilet_training_logs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "toilet_training_logs_delete_tenant" ON public.toilet_training_logs;
CREATE POLICY "toilet_training_logs_delete_tenant" ON public.toilet_training_logs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- trade_departments
-- ============================================================
ALTER TABLE public.trade_departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "trade_departments_select_tenant" ON public.trade_departments;
CREATE POLICY "trade_departments_select_tenant" ON public.trade_departments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "trade_departments_insert_tenant" ON public.trade_departments;
CREATE POLICY "trade_departments_insert_tenant" ON public.trade_departments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "trade_departments_update_tenant" ON public.trade_departments;
CREATE POLICY "trade_departments_update_tenant" ON public.trade_departments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "trade_departments_delete_tenant" ON public.trade_departments;
CREATE POLICY "trade_departments_delete_tenant" ON public.trade_departments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transcript_requests
-- ============================================================
ALTER TABLE public.transcript_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transcript_requests_select_tenant" ON public.transcript_requests;
CREATE POLICY "transcript_requests_select_tenant" ON public.transcript_requests
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transcript_requests_insert_tenant" ON public.transcript_requests;
CREATE POLICY "transcript_requests_insert_tenant" ON public.transcript_requests
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transcript_requests_update_tenant" ON public.transcript_requests;
CREATE POLICY "transcript_requests_update_tenant" ON public.transcript_requests
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transcript_requests_delete_tenant" ON public.transcript_requests;
CREATE POLICY "transcript_requests_delete_tenant" ON public.transcript_requests
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transport_assignments
-- ============================================================
ALTER TABLE public.transport_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transport_assignments_select_tenant" ON public.transport_assignments;
CREATE POLICY "transport_assignments_select_tenant" ON public.transport_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_assignments_insert_tenant" ON public.transport_assignments;
CREATE POLICY "transport_assignments_insert_tenant" ON public.transport_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_assignments_update_tenant" ON public.transport_assignments;
CREATE POLICY "transport_assignments_update_tenant" ON public.transport_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_assignments_delete_tenant" ON public.transport_assignments;
CREATE POLICY "transport_assignments_delete_tenant" ON public.transport_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transport_drivers
-- ============================================================
ALTER TABLE public.transport_drivers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transport_drivers_select_tenant" ON public.transport_drivers;
CREATE POLICY "transport_drivers_select_tenant" ON public.transport_drivers
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_drivers_insert_tenant" ON public.transport_drivers;
CREATE POLICY "transport_drivers_insert_tenant" ON public.transport_drivers
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_drivers_update_tenant" ON public.transport_drivers;
CREATE POLICY "transport_drivers_update_tenant" ON public.transport_drivers
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_drivers_delete_tenant" ON public.transport_drivers;
CREATE POLICY "transport_drivers_delete_tenant" ON public.transport_drivers
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transport_routes
-- ============================================================
ALTER TABLE public.transport_routes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transport_routes_select_tenant" ON public.transport_routes;
CREATE POLICY "transport_routes_select_tenant" ON public.transport_routes
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_routes_insert_tenant" ON public.transport_routes;
CREATE POLICY "transport_routes_insert_tenant" ON public.transport_routes
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_routes_update_tenant" ON public.transport_routes;
CREATE POLICY "transport_routes_update_tenant" ON public.transport_routes
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_routes_delete_tenant" ON public.transport_routes;
CREATE POLICY "transport_routes_delete_tenant" ON public.transport_routes
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transport_vehicles
-- ============================================================
ALTER TABLE public.transport_vehicles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transport_vehicles_select_tenant" ON public.transport_vehicles;
CREATE POLICY "transport_vehicles_select_tenant" ON public.transport_vehicles
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_vehicles_insert_tenant" ON public.transport_vehicles;
CREATE POLICY "transport_vehicles_insert_tenant" ON public.transport_vehicles
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_vehicles_update_tenant" ON public.transport_vehicles;
CREATE POLICY "transport_vehicles_update_tenant" ON public.transport_vehicles
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_vehicles_delete_tenant" ON public.transport_vehicles;
CREATE POLICY "transport_vehicles_delete_tenant" ON public.transport_vehicles
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- university_applications
-- ============================================================
ALTER TABLE public.university_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "university_applications_select_tenant" ON public.university_applications;
CREATE POLICY "university_applications_select_tenant" ON public.university_applications
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_applications_insert_tenant" ON public.university_applications;
CREATE POLICY "university_applications_insert_tenant" ON public.university_applications
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_applications_update_tenant" ON public.university_applications;
CREATE POLICY "university_applications_update_tenant" ON public.university_applications
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_applications_delete_tenant" ON public.university_applications;
CREATE POLICY "university_applications_delete_tenant" ON public.university_applications
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- university_courses
-- ============================================================
ALTER TABLE public.university_courses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "university_courses_select_tenant" ON public.university_courses;
CREATE POLICY "university_courses_select_tenant" ON public.university_courses
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_courses_insert_tenant" ON public.university_courses;
CREATE POLICY "university_courses_insert_tenant" ON public.university_courses
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_courses_update_tenant" ON public.university_courses;
CREATE POLICY "university_courses_update_tenant" ON public.university_courses
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_courses_delete_tenant" ON public.university_courses;
CREATE POLICY "university_courses_delete_tenant" ON public.university_courses
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- university_hostels
-- ============================================================
ALTER TABLE public.university_hostels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "university_hostels_select_tenant" ON public.university_hostels;
CREATE POLICY "university_hostels_select_tenant" ON public.university_hostels
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_hostels_insert_tenant" ON public.university_hostels;
CREATE POLICY "university_hostels_insert_tenant" ON public.university_hostels
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_hostels_update_tenant" ON public.university_hostels;
CREATE POLICY "university_hostels_update_tenant" ON public.university_hostels
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_hostels_delete_tenant" ON public.university_hostels;
CREATE POLICY "university_hostels_delete_tenant" ON public.university_hostels
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- user_invitations
-- ============================================================
ALTER TABLE public.user_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_invitations_select_tenant" ON public.user_invitations;
CREATE POLICY "user_invitations_select_tenant" ON public.user_invitations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_insert_tenant" ON public.user_invitations;
CREATE POLICY "user_invitations_insert_tenant" ON public.user_invitations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_update_tenant" ON public.user_invitations;
CREATE POLICY "user_invitations_update_tenant" ON public.user_invitations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_delete_tenant" ON public.user_invitations;
CREATE POLICY "user_invitations_delete_tenant" ON public.user_invitations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- user_invitations_v2
-- ============================================================
ALTER TABLE public.user_invitations_v2 ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_invitations_v2_select_tenant" ON public.user_invitations_v2;
CREATE POLICY "user_invitations_v2_select_tenant" ON public.user_invitations_v2
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_v2_insert_tenant" ON public.user_invitations_v2;
CREATE POLICY "user_invitations_v2_insert_tenant" ON public.user_invitations_v2
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_v2_update_tenant" ON public.user_invitations_v2;
CREATE POLICY "user_invitations_v2_update_tenant" ON public.user_invitations_v2
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_v2_delete_tenant" ON public.user_invitations_v2;
CREATE POLICY "user_invitations_v2_delete_tenant" ON public.user_invitations_v2
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- user_sessions
-- ============================================================
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_sessions_select_tenant" ON public.user_sessions;
CREATE POLICY "user_sessions_select_tenant" ON public.user_sessions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_sessions_insert_tenant" ON public.user_sessions;
CREATE POLICY "user_sessions_insert_tenant" ON public.user_sessions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_sessions_update_tenant" ON public.user_sessions;
CREATE POLICY "user_sessions_update_tenant" ON public.user_sessions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_sessions_delete_tenant" ON public.user_sessions;
CREATE POLICY "user_sessions_delete_tenant" ON public.user_sessions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- whatsapp_settings
-- ============================================================
ALTER TABLE public.whatsapp_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "whatsapp_settings_select_tenant" ON public.whatsapp_settings;
CREATE POLICY "whatsapp_settings_select_tenant" ON public.whatsapp_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "whatsapp_settings_insert_tenant" ON public.whatsapp_settings;
CREATE POLICY "whatsapp_settings_insert_tenant" ON public.whatsapp_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "whatsapp_settings_update_tenant" ON public.whatsapp_settings;
CREATE POLICY "whatsapp_settings_update_tenant" ON public.whatsapp_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "whatsapp_settings_delete_tenant" ON public.whatsapp_settings;
CREATE POLICY "whatsapp_settings_delete_tenant" ON public.whatsapp_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

COMMIT;

-- ─── 20260404000003_add_missing_tenant_id_indexes.sql ───
-- Migration: Add missing tenant_id indexes
-- Loop 3 — Dimension C: Multi-Tenant Isolation
-- 30 models have tenant_id but no index on it, causing full table scans on tenant-scoped queries

-- Idempotent: CREATE INDEX IF NOT EXISTS

CREATE INDEX IF NOT EXISTS idx_alumni_employment_tenant_id ON alumni_employment(tenant_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_registrations_tenant_id ON alumni_event_registrations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_career_assessments_tenant_id ON career_assessments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_child_milestone_progress_tenant_id ON child_milestone_progress(tenant_id);
CREATE INDEX IF NOT EXISTS idx_club_memberships_tenant_id ON club_memberships(tenant_id);
CREATE INDEX IF NOT EXISTS idx_competency_units_tenant_id ON competency_units(tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_tenant_id ON conversation_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversation_participants_tenant_id ON conversation_participants(tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_tenant_id ON course_enrollments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_daily_activity_reports_tenant_id ON daily_activity_reports(tenant_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_tenant_id ON department_delegations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_feeding_logs_tenant_id ON feeding_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_hod_assignments_tenant_id ON hod_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_integration_settings_tenant_id ON integration_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_lab_maintenance_tenant_id ON lab_maintenance(tenant_id);
CREATE INDEX IF NOT EXISTS idx_message_recipients_tenant_id ON message_recipients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_mpesa_settings_tenant_id ON mpesa_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_nap_logs_tenant_id ON nap_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_notification_preferences_tenant_id ON notification_preferences(tenant_id);
CREATE INDEX IF NOT EXISTS idx_parental_consents_tenant_id ON parental_consents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_history_tenant_id ON payment_history(tenant_id);
CREATE INDEX IF NOT EXISTS idx_principal_transfer_requests_tenant_id ON principal_transfer_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sms_settings_tenant_id ON sms_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_staff_departments_tenant_id ON staff_departments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_tenant_id ON student_course_enrollments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_program_enrollments_tenant_id ON student_program_enrollments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_combinations_tenant_id ON student_subject_combinations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_settings_tenant_id ON tenant_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_subscription_tenant_id ON tenant_subscription(tenant_id);
CREATE INDEX IF NOT EXISTS idx_toilet_training_logs_tenant_id ON toilet_training_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transcript_requests_tenant_id ON transcript_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_invitations_tenant_id ON user_invitations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_tenant_id ON user_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_settings_tenant_id ON whatsapp_settings(tenant_id);

-- ─── 20260404000004_add_notifications_deleted_at.sql ───
-- Add deleted_at column for soft deletes on notifications
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Index to efficiently filter out soft-deleted rows
CREATE INDEX IF NOT EXISTS idx_notifications_deleted_at
  ON public.notifications (deleted_at)
  WHERE deleted_at IS NULL;

-- ─── 20260405000001_seed_all_african_country_presets.sql ───
-- Seed all 54 African countries into country_presets
-- Idempotent: uses ON CONFLICT to update existing rows and insert new ones

INSERT INTO country_presets (id, name, currency, timezone, education_system, academic_year_start, academic_year_end, grading_system)
VALUES
  -- North Africa
  ('DZ', 'Algeria',              'DZD', 'Africa/Algiers',        NULL,        9,    6,  '{}'),
  ('EG', 'Egypt',                'EGP', 'Africa/Cairo',          NULL,        9,    6,  '{}'),
  ('LY', 'Libya',                'LYD', 'Africa/Tripoli',        NULL,        9,    6,  '{}'),
  ('MA', 'Morocco',              'MAD', 'Africa/Casablanca',     NULL,        9,    6,  '{}'),
  ('SD', 'Sudan',                'SDG', 'Africa/Khartoum',       NULL,        9,    6,  '{}'),
  ('TN', 'Tunisia',              'TND', 'Africa/Tunis',          NULL,        9,    6,  '{}'),

  -- West Africa
  ('BJ', 'Benin',                'XOF', 'Africa/Porto-Novo',     NULL,       10,    7,  '{}'),
  ('BF', 'Burkina Faso',         'XOF', 'Africa/Ouagadougou',    NULL,       10,    7,  '{}'),
  ('CV', 'Cabo Verde',           'CVE', 'Atlantic/Cape_Verde',   NULL,        9,    7,  '{}'),
  ('CI', 'Côte d''Ivoire',       'XOF', 'Africa/Abidjan',       NULL,       10,    7,  '{}'),
  ('GM', 'Gambia',               'GMD', 'Africa/Banjul',         NULL,        9,    7,  '{}'),
  ('GH', 'Ghana',                'GHS', 'Africa/Accra',          '12-year',   9,    7,  '{}'),
  ('GN', 'Guinea',               'GNF', 'Africa/Conakry',        NULL,       10,    7,  '{}'),
  ('GW', 'Guinea-Bissau',        'XOF', 'Africa/Bissau',         NULL,       10,    7,  '{}'),
  ('LR', 'Liberia',              'LRD', 'Africa/Monrovia',       NULL,        9,    7,  '{}'),
  ('ML', 'Mali',                 'XOF', 'Africa/Bamako',         NULL,       10,    7,  '{}'),
  ('MR', 'Mauritania',           'MRU', 'Africa/Nouakchott',     NULL,       10,    7,  '{}'),
  ('NE', 'Niger',                'XOF', 'Africa/Niamey',         NULL,       10,    7,  '{}'),
  ('NG', 'Nigeria',              'NGN', 'Africa/Lagos',          '6-3-3-4',   9,    7,  '{}'),
  ('SN', 'Senegal',              'XOF', 'Africa/Dakar',          NULL,       10,    7,  '{}'),
  ('SL', 'Sierra Leone',         'SLL', 'Africa/Freetown',       NULL,        9,    7,  '{}'),
  ('TG', 'Togo',                 'XOF', 'Africa/Lome',           NULL,       10,    7,  '{}'),

  -- East Africa
  ('BI', 'Burundi',              'BIF', 'Africa/Bujumbura',      NULL,        9,    7,  '{}'),
  ('KM', 'Comoros',              'KMF', 'Indian/Comoro',         NULL,        9,    7,  '{}'),
  ('DJ', 'Djibouti',             'DJF', 'Africa/Djibouti',       NULL,       10,    7,  '{}'),
  ('ER', 'Eritrea',              'ERN', 'Africa/Asmara',         NULL,        9,    7,  '{}'),
  ('ET', 'Ethiopia',             'ETB', 'Africa/Addis_Ababa',    '8-2-2',     9,    7,  '{}'),
  ('KE', 'Kenya',                'KES', 'Africa/Nairobi',        'CBC',       1,   12,  '{}'),
  ('MG', 'Madagascar',           'MGA', 'Indian/Antananarivo',   NULL,       10,    7,  '{}'),
  ('MW', 'Malawi',               'MWK', 'Africa/Blantyre',       '8-4',       9,    7,  '{}'),
  ('MU', 'Mauritius',            'MUR', 'Indian/Mauritius',      NULL,        1,   12,  '{}'),
  ('MZ', 'Mozambique',           'MZN', 'Africa/Maputo',         NULL,        2,   12,  '{}'),
  ('RW', 'Rwanda',               'RWF', 'Africa/Kigali',         'CBC',       1,   12,  '{}'),
  ('SC', 'Seychelles',           'SCR', 'Indian/Mahe',           NULL,        1,   12,  '{}'),
  ('SO', 'Somalia',              'SOS', 'Africa/Mogadishu',      NULL,        9,    6,  '{}'),
  ('SS', 'South Sudan',          'SSP', 'Africa/Juba',           NULL,        2,   12,  '{}'),
  ('TZ', 'Tanzania',             'TZS', 'Africa/Dar_es_Salaam',  '2-7-4-2-3+', 1,  12,  '{}'),
  ('UG', 'Uganda',               'UGX', 'Africa/Kampala',        NULL,        2,   12,  '{}'),

  -- Central Africa
  ('CM', 'Cameroon',             'XAF', 'Africa/Douala',         NULL,        9,    7,  '{}'),
  ('CF', 'Central African Republic', 'XAF', 'Africa/Bangui',     NULL,       10,    7,  '{}'),
  ('TD', 'Chad',                 'XAF', 'Africa/Ndjamena',       NULL,       10,    7,  '{}'),
  ('CG', 'Congo',                'XAF', 'Africa/Brazzaville',    NULL,       10,    7,  '{}'),
  ('CD', 'Congo (DRC)',          'CDF', 'Africa/Kinshasa',       NULL,        9,    7,  '{}'),
  ('GQ', 'Equatorial Guinea',    'XAF', 'Africa/Malabo',         NULL,        9,    7,  '{}'),
  ('GA', 'Gabon',                'XAF', 'Africa/Libreville',     NULL,       10,    7,  '{}'),
  ('ST', 'São Tomé and Príncipe','STN', 'Africa/Sao_Tome',       NULL,        9,    7,  '{}'),

  -- Southern Africa
  ('AO', 'Angola',               'AOA', 'Africa/Luanda',         NULL,        2,   12,  '{}'),
  ('BW', 'Botswana',             'BWP', 'Africa/Gaborone',       NULL,        1,   12,  '{}'),
  ('SZ', 'Eswatini',             'SZL', 'Africa/Mbabane',        NULL,        1,   12,  '{}'),
  ('LS', 'Lesotho',              'LSL', 'Africa/Maseru',         NULL,        1,   12,  '{}'),
  ('NA', 'Namibia',              'NAD', 'Africa/Windhoek',       NULL,        1,   12,  '{}'),
  ('ZA', 'South Africa',         'ZAR', 'Africa/Johannesburg',   'CAPS',      1,   12,  '{}'),
  ('ZM', 'Zambia',               'ZMW', 'Africa/Lusaka',         NULL,        1,   12,  '{}'),
  ('ZW', 'Zimbabwe',             'ZWL', 'Africa/Harare',         'ZIMSEC',    1,   12,  '{}')

ON CONFLICT (id) DO UPDATE SET
  name             = EXCLUDED.name,
  currency         = EXCLUDED.currency,
  timezone         = EXCLUDED.timezone,
  education_system = COALESCE(EXCLUDED.education_system, country_presets.education_system),
  academic_year_start = COALESCE(EXCLUDED.academic_year_start, country_presets.academic_year_start),
  academic_year_end   = COALESCE(EXCLUDED.academic_year_end, country_presets.academic_year_end),
  grading_system   = COALESCE(EXCLUDED.grading_system, country_presets.grading_system);

-- ─── 20260405000002_add_impersonation_expires_at.sql ───
-- Add expires_at column to impersonation_logs for session timeout enforcement
-- Sessions default to 1 hour TTL, enforced in application code

ALTER TABLE "public"."impersonation_logs"
  ADD COLUMN IF NOT EXISTS "expires_at" TIMESTAMPTZ(6);

-- Backfill existing open sessions: set expires_at to 1 hour after started_at
UPDATE "public"."impersonation_logs"
  SET "expires_at" = "started_at" + INTERVAL '1 hour'
  WHERE "expires_at" IS NULL AND "ended_at" IS NULL;

COMMENT ON COLUMN "public"."impersonation_logs"."expires_at"
  IS 'Hard TTL for impersonation session. Enforced in application code.';

-- ─── 20260419200000_enable_rls_on_182_remaining_tables.sql ───
-- Migration: Enable RLS on the 182 tables that were still missing it
-- Date: 2026-04-19
-- Audit finding: memory/project_rls_gap_finding.md
--
-- Context
-- -------
-- After baseline (20260117000000) creates ~395 tables and the follow-up
-- migrations (20260117000008_comprehensive_rls, 20260321000001_enable_
-- rls_on_remaining_tables, 20260404000002_close_rls_gaps, etc.) enable
-- RLS on 213 of them, 182 tables are still exposed. That violates
-- CLAUDE.md rule #5 ("Enable RLS on all new tables") and is the only
-- reason 228 transactional tables can be queried via PostgREST with a
-- user JWT and return cross-tenant data.
--
-- This migration only ENABLES RLS — no policies are added. The default
-- effect is "deny all for authenticated role". That is exactly what we
-- want: the backend uses Prisma over `DATABASE_URL` (role with
-- BYPASSRLS), so every API path keeps working, but any direct
-- supabase.from('…') call from a client — whether added intentionally
-- later or injected by a compromised frontend — is blocked until an
-- explicit policy is written for that table.
--
-- Follow-up: task #90 in the auto-memory queue will add per-table
-- tenant-iso / platform-global / user-owned policies as access patterns
-- are audited. Until then, a deny-by-default posture is strictly better
-- than the current "anyone authenticated can read the world".

BEGIN;

ALTER TABLE public.academic_advisors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_coverage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_account_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_transfer_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bece_prep_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boarding_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boarding_houses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broadcast_message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_event_attendees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_subject_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counseling_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.country_calendar_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.country_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_erasure_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_export_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_processing_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinary_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinary_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinary_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_forums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dormitory_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_whitelist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.error_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_prep_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_venue_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_reminder_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_ranking_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fuel_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_scale_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_trends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_rubrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_scales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.immunization_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.impersonation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instructor_unit_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ip_whitelist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.it_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.it_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logbook_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mean_score_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_opt_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mfa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mtn_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offline_pack_downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offline_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.online_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_student_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_teacher_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patrol_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateway_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_parent_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policy_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practical_assessment_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practical_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.program_credit_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_requisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pwa_installations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reconciliation_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_usage_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.risk_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rubric_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rubric_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scholarships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_class_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_performance_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_requisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_career_interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_course_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_exam_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_gpa_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_pathway_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_prefects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_report_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_risk_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_transport ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_welfare_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_pathways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_rubric_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supervisor_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_security_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.term_grade_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tertiary_exam_invigilators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tertiary_exam_timetable ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_snapshots_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_2fa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_identity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_invitations_v2 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_security_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workshop_equipment ENABLE ROW LEVEL SECURITY;

COMMIT;

-- ─── 20260420120000_add_tenant_iso_policies_to_178_tables.sql ───
-- Migration: Add tenant-isolation policies to the 178 tables where RLS
--            was enabled in 20260419200000 without any policy yet.
-- Date: 2026-04-20
-- Prior context: memory/project_rls_gap_finding.md
--
-- Phase 1 (commit 49ab32ca) enabled RLS on 182 tables with no policies,
-- giving them a safe deny-all default. That works because:
--   - backend queries through Prisma (BYPASSRLS), unaffected
--   - portal + marketing don't issue direct supabase.from() calls, so no
--     client path relied on these tables
--
-- Phase 2 (this migration) adds the real policies so that when a future
-- feature DOES need direct PostgREST reads (e.g. Supabase Studio, a
-- realtime subscription, or an offline sync client), the right rows come
-- back. Pattern per category:
--
--   Tenant-scoped (178 tables with tenant_id column):
--     FOR ALL USING (tenant_id = public.get_user_tenant_id()
--                    OR public.is_platform_admin())
--     WITH CHECK (same predicate)
--
--   Platform global (policy_templates):
--     FOR SELECT USING (true)         -- any authenticated user can read
--     FOR ALL    USING (public.is_platform_admin()) WITH CHECK (...)
--
-- Helper functions (get_user_tenant_id, is_platform_admin) are defined
-- in 20260117000008_comprehensive_rls.sql. They use SELECT auth.uid().

BEGIN;

-- ============================================================
-- TENANT-SCOPED (178 tables)
-- ============================================================
DROP POLICY IF EXISTS academic_advisors_tenant_iso ON public.academic_advisors;
CREATE POLICY academic_advisors_tenant_iso ON public.academic_advisors
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS activity_participants_tenant_iso ON public.activity_participants;
CREATE POLICY activity_participants_tenant_iso ON public.activity_participants
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS analytics_events_tenant_iso ON public.analytics_events;
CREATE POLICY analytics_events_tenant_iso ON public.analytics_events
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS api_keys_tenant_iso ON public.api_keys;
CREATE POLICY api_keys_tenant_iso ON public.api_keys
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assessment_coverage_tenant_iso ON public.assessment_coverage;
CREATE POLICY assessment_coverage_tenant_iso ON public.assessment_coverage
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assessment_types_tenant_iso ON public.assessment_types;
CREATE POLICY assessment_types_tenant_iso ON public.assessment_types
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS asset_assignments_tenant_iso ON public.asset_assignments;
CREATE POLICY asset_assignments_tenant_iso ON public.asset_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assignment_files_tenant_iso ON public.assignment_files;
CREATE POLICY assignment_files_tenant_iso ON public.assignment_files
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assignment_reminder_rules_tenant_iso ON public.assignment_reminder_rules;
CREATE POLICY assignment_reminder_rules_tenant_iso ON public.assignment_reminder_rules
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assignments_tenant_iso ON public.assignments;
CREATE POLICY assignments_tenant_iso ON public.assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS attendance_patterns_tenant_iso ON public.attendance_patterns;
CREATE POLICY attendance_patterns_tenant_iso ON public.attendance_patterns
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS automation_workflows_tenant_iso ON public.automation_workflows;
CREATE POLICY automation_workflows_tenant_iso ON public.automation_workflows
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bank_account_settings_tenant_iso ON public.bank_account_settings;
CREATE POLICY bank_account_settings_tenant_iso ON public.bank_account_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bank_accounts_tenant_iso ON public.bank_accounts;
CREATE POLICY bank_accounts_tenant_iso ON public.bank_accounts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bank_transfer_requests_tenant_iso ON public.bank_transfer_requests;
CREATE POLICY bank_transfer_requests_tenant_iso ON public.bank_transfer_requests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bank_transfers_tenant_iso ON public.bank_transfers;
CREATE POLICY bank_transfers_tenant_iso ON public.bank_transfers
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS batch_operations_tenant_iso ON public.batch_operations;
CREATE POLICY batch_operations_tenant_iso ON public.batch_operations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bece_prep_modules_tenant_iso ON public.bece_prep_modules;
CREATE POLICY bece_prep_modules_tenant_iso ON public.bece_prep_modules
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS billing_history_tenant_iso ON public.billing_history;
CREATE POLICY billing_history_tenant_iso ON public.billing_history
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS boarding_allocations_tenant_iso ON public.boarding_allocations;
CREATE POLICY boarding_allocations_tenant_iso ON public.boarding_allocations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS boarding_houses_tenant_iso ON public.boarding_houses;
CREATE POLICY boarding_houses_tenant_iso ON public.boarding_houses
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS book_loans_tenant_iso ON public.book_loans;
CREATE POLICY book_loans_tenant_iso ON public.book_loans
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS broadcast_message_logs_tenant_iso ON public.broadcast_message_logs;
CREATE POLICY broadcast_message_logs_tenant_iso ON public.broadcast_message_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS calendar_event_attendees_tenant_iso ON public.calendar_event_attendees;
CREATE POLICY calendar_event_attendees_tenant_iso ON public.calendar_event_attendees
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS class_subject_teachers_tenant_iso ON public.class_subject_teachers;
CREATE POLICY class_subject_teachers_tenant_iso ON public.class_subject_teachers
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS clinic_visits_tenant_iso ON public.clinic_visits;
CREATE POLICY clinic_visits_tenant_iso ON public.clinic_visits
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communication_logs_tenant_iso ON public.communication_logs;
CREATE POLICY communication_logs_tenant_iso ON public.communication_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communication_permissions_tenant_iso ON public.communication_permissions;
CREATE POLICY communication_permissions_tenant_iso ON public.communication_permissions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communication_recipients_tenant_iso ON public.communication_recipients;
CREATE POLICY communication_recipients_tenant_iso ON public.communication_recipients
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communication_settings_tenant_iso ON public.communication_settings;
CREATE POLICY communication_settings_tenant_iso ON public.communication_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communications_tenant_iso ON public.communications;
CREATE POLICY communications_tenant_iso ON public.communications
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS contract_overrides_tenant_iso ON public.contract_overrides;
CREATE POLICY contract_overrides_tenant_iso ON public.contract_overrides
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS counseling_notes_tenant_iso ON public.counseling_notes;
CREATE POLICY counseling_notes_tenant_iso ON public.counseling_notes
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS country_calendar_settings_tenant_iso ON public.country_calendar_settings;
CREATE POLICY country_calendar_settings_tenant_iso ON public.country_calendar_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS data_erasure_requests_tenant_iso ON public.data_erasure_requests;
CREATE POLICY data_erasure_requests_tenant_iso ON public.data_erasure_requests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS data_export_requests_tenant_iso ON public.data_export_requests;
CREATE POLICY data_export_requests_tenant_iso ON public.data_export_requests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS data_processing_consents_tenant_iso ON public.data_processing_consents;
CREATE POLICY data_processing_consents_tenant_iso ON public.data_processing_consents
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS disciplinary_actions_tenant_iso ON public.disciplinary_actions;
CREATE POLICY disciplinary_actions_tenant_iso ON public.disciplinary_actions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS disciplinary_incidents_tenant_iso ON public.disciplinary_incidents;
CREATE POLICY disciplinary_incidents_tenant_iso ON public.disciplinary_incidents
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS disciplinary_records_tenant_iso ON public.disciplinary_records;
CREATE POLICY disciplinary_records_tenant_iso ON public.disciplinary_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS discussion_forums_tenant_iso ON public.discussion_forums;
CREATE POLICY discussion_forums_tenant_iso ON public.discussion_forums
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS document_access_logs_tenant_iso ON public.document_access_logs;
CREATE POLICY document_access_logs_tenant_iso ON public.document_access_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS documents_tenant_iso ON public.documents;
CREATE POLICY documents_tenant_iso ON public.documents
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS dormitory_assignments_tenant_iso ON public.dormitory_assignments;
CREATE POLICY dormitory_assignments_tenant_iso ON public.dormitory_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS email_logs_tenant_iso ON public.email_logs;
CREATE POLICY email_logs_tenant_iso ON public.email_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS email_whitelist_tenant_iso ON public.email_whitelist;
CREATE POLICY email_whitelist_tenant_iso ON public.email_whitelist
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS error_logs_tenant_iso ON public.error_logs;
CREATE POLICY error_logs_tenant_iso ON public.error_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS exam_periods_tenant_iso ON public.exam_periods;
CREATE POLICY exam_periods_tenant_iso ON public.exam_periods
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS exam_prep_modules_tenant_iso ON public.exam_prep_modules;
CREATE POLICY exam_prep_modules_tenant_iso ON public.exam_prep_modules
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS exam_venue_allocations_tenant_iso ON public.exam_venue_allocations;
CREATE POLICY exam_venue_allocations_tenant_iso ON public.exam_venue_allocations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS exam_venues_tenant_iso ON public.exam_venues;
CREATE POLICY exam_venues_tenant_iso ON public.exam_venues
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS expense_approvals_tenant_iso ON public.expense_approvals;
CREATE POLICY expense_approvals_tenant_iso ON public.expense_approvals
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS facilities_tenant_iso ON public.facilities;
CREATE POLICY facilities_tenant_iso ON public.facilities
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fee_assignments_tenant_iso ON public.fee_assignments;
CREATE POLICY fee_assignments_tenant_iso ON public.fee_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fee_profiles_tenant_iso ON public.fee_profiles;
CREATE POLICY fee_profiles_tenant_iso ON public.fee_profiles
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fee_reminder_logs_tenant_iso ON public.fee_reminder_logs;
CREATE POLICY fee_reminder_logs_tenant_iso ON public.fee_reminder_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fee_reminder_rules_tenant_iso ON public.fee_reminder_rules;
CREATE POLICY fee_reminder_rules_tenant_iso ON public.fee_reminder_rules
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS food_orders_tenant_iso ON public.food_orders;
CREATE POLICY food_orders_tenant_iso ON public.food_orders
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS form_ranking_history_tenant_iso ON public.form_ranking_history;
CREATE POLICY form_ranking_history_tenant_iso ON public.form_ranking_history
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS form_streams_tenant_iso ON public.form_streams;
CREATE POLICY form_streams_tenant_iso ON public.form_streams
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS forum_posts_tenant_iso ON public.forum_posts;
CREATE POLICY forum_posts_tenant_iso ON public.forum_posts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fuel_logs_tenant_iso ON public.fuel_logs;
CREATE POLICY fuel_logs_tenant_iso ON public.fuel_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS gate_passes_tenant_iso ON public.gate_passes;
CREATE POLICY gate_passes_tenant_iso ON public.gate_passes
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS grade_scale_settings_tenant_iso ON public.grade_scale_settings;
CREATE POLICY grade_scale_settings_tenant_iso ON public.grade_scale_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS grade_trends_tenant_iso ON public.grade_trends;
CREATE POLICY grade_trends_tenant_iso ON public.grade_trends
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS grading_rubrics_tenant_iso ON public.grading_rubrics;
CREATE POLICY grading_rubrics_tenant_iso ON public.grading_rubrics
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS grading_scales_tenant_iso ON public.grading_scales;
CREATE POLICY grading_scales_tenant_iso ON public.grading_scales
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS homework_assignments_tenant_iso ON public.homework_assignments;
CREATE POLICY homework_assignments_tenant_iso ON public.homework_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS homework_submissions_tenant_iso ON public.homework_submissions;
CREATE POLICY homework_submissions_tenant_iso ON public.homework_submissions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS households_tenant_iso ON public.households;
CREATE POLICY households_tenant_iso ON public.households
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS immunization_records_tenant_iso ON public.immunization_records;
CREATE POLICY immunization_records_tenant_iso ON public.immunization_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS impersonation_logs_tenant_iso ON public.impersonation_logs;
CREATE POLICY impersonation_logs_tenant_iso ON public.impersonation_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS instructor_unit_assignments_tenant_iso ON public.instructor_unit_assignments;
CREATE POLICY instructor_unit_assignments_tenant_iso ON public.instructor_unit_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS integrations_tenant_iso ON public.integrations;
CREATE POLICY integrations_tenant_iso ON public.integrations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS inventory_items_tenant_iso ON public.inventory_items;
CREATE POLICY inventory_items_tenant_iso ON public.inventory_items
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS ip_whitelist_tenant_iso ON public.ip_whitelist;
CREATE POLICY ip_whitelist_tenant_iso ON public.ip_whitelist
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS it_devices_tenant_iso ON public.it_devices;
CREATE POLICY it_devices_tenant_iso ON public.it_devices
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS it_tickets_tenant_iso ON public.it_tickets;
CREATE POLICY it_tickets_tenant_iso ON public.it_tickets
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS kitchen_inventory_tenant_iso ON public.kitchen_inventory;
CREATE POLICY kitchen_inventory_tenant_iso ON public.kitchen_inventory
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS learning_materials_tenant_iso ON public.learning_materials;
CREATE POLICY learning_materials_tenant_iso ON public.learning_materials
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS leave_balances_tenant_iso ON public.leave_balances;
CREATE POLICY leave_balances_tenant_iso ON public.leave_balances
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS library_transactions_tenant_iso ON public.library_transactions;
CREATE POLICY library_transactions_tenant_iso ON public.library_transactions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS logbook_entries_tenant_iso ON public.logbook_entries;
CREATE POLICY logbook_entries_tenant_iso ON public.logbook_entries
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS maintenance_requests_tenant_iso ON public.maintenance_requests;
CREATE POLICY maintenance_requests_tenant_iso ON public.maintenance_requests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS meal_plans_tenant_iso ON public.meal_plans;
CREATE POLICY meal_plans_tenant_iso ON public.meal_plans
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS mean_score_cache_tenant_iso ON public.mean_score_cache;
CREATE POLICY mean_score_cache_tenant_iso ON public.mean_score_cache
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_approvals_tenant_iso ON public.message_approvals;
CREATE POLICY message_approvals_tenant_iso ON public.message_approvals
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_channels_tenant_iso ON public.message_channels;
CREATE POLICY message_channels_tenant_iso ON public.message_channels
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_deliveries_tenant_iso ON public.message_deliveries;
CREATE POLICY message_deliveries_tenant_iso ON public.message_deliveries
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_opt_ins_tenant_iso ON public.message_opt_ins;
CREATE POLICY message_opt_ins_tenant_iso ON public.message_opt_ins
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_templates_tenant_iso ON public.message_templates;
CREATE POLICY message_templates_tenant_iso ON public.message_templates
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS mfa_settings_tenant_iso ON public.mfa_settings;
CREATE POLICY mfa_settings_tenant_iso ON public.mfa_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS mtn_settings_tenant_iso ON public.mtn_settings;
CREATE POLICY mtn_settings_tenant_iso ON public.mtn_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS offline_pack_downloads_tenant_iso ON public.offline_pack_downloads;
CREATE POLICY offline_pack_downloads_tenant_iso ON public.offline_pack_downloads
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS offline_packs_tenant_iso ON public.offline_packs;
CREATE POLICY offline_packs_tenant_iso ON public.offline_packs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS onboarding_analytics_tenant_iso ON public.onboarding_analytics;
CREATE POLICY onboarding_analytics_tenant_iso ON public.onboarding_analytics
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS online_quizzes_tenant_iso ON public.online_quizzes;
CREATE POLICY online_quizzes_tenant_iso ON public.online_quizzes
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS organization_institutions_tenant_iso ON public.organization_institutions;
CREATE POLICY organization_institutions_tenant_iso ON public.organization_institutions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS parent_student_links_tenant_iso ON public.parent_student_links;
CREATE POLICY parent_student_links_tenant_iso ON public.parent_student_links
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS parent_teacher_conversations_tenant_iso ON public.parent_teacher_conversations;
CREATE POLICY parent_teacher_conversations_tenant_iso ON public.parent_teacher_conversations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS parent_verifications_tenant_iso ON public.parent_verifications;
CREATE POLICY parent_verifications_tenant_iso ON public.parent_verifications
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS patrol_rounds_tenant_iso ON public.patrol_rounds;
CREATE POLICY patrol_rounds_tenant_iso ON public.patrol_rounds
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS payment_gateway_settings_tenant_iso ON public.payment_gateway_settings;
CREATE POLICY payment_gateway_settings_tenant_iso ON public.payment_gateway_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS payment_gateways_tenant_iso ON public.payment_gateways;
CREATE POLICY payment_gateways_tenant_iso ON public.payment_gateways
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS payment_transactions_tenant_iso ON public.payment_transactions;
CREATE POLICY payment_transactions_tenant_iso ON public.payment_transactions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS pending_parent_accounts_tenant_iso ON public.pending_parent_accounts;
CREATE POLICY pending_parent_accounts_tenant_iso ON public.pending_parent_accounts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS performance_metrics_tenant_iso ON public.performance_metrics;
CREATE POLICY performance_metrics_tenant_iso ON public.performance_metrics
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS practical_assessment_scores_tenant_iso ON public.practical_assessment_scores;
CREATE POLICY practical_assessment_scores_tenant_iso ON public.practical_assessment_scores
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS practical_assessments_tenant_iso ON public.practical_assessments;
CREATE POLICY practical_assessments_tenant_iso ON public.practical_assessments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS program_credit_requirements_tenant_iso ON public.program_credit_requirements;
CREATE POLICY program_credit_requirements_tenant_iso ON public.program_credit_requirements
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS purchase_orders_tenant_iso ON public.purchase_orders;
CREATE POLICY purchase_orders_tenant_iso ON public.purchase_orders
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS purchase_requisitions_tenant_iso ON public.purchase_requisitions;
CREATE POLICY purchase_requisitions_tenant_iso ON public.purchase_requisitions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS pwa_installations_tenant_iso ON public.pwa_installations;
CREATE POLICY pwa_installations_tenant_iso ON public.pwa_installations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS rate_limit_configs_tenant_iso ON public.rate_limit_configs;
CREATE POLICY rate_limit_configs_tenant_iso ON public.rate_limit_configs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS reconciliation_records_tenant_iso ON public.reconciliation_records;
CREATE POLICY reconciliation_records_tenant_iso ON public.reconciliation_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS reminder_schedule_tenant_iso ON public.reminder_schedule;
CREATE POLICY reminder_schedule_tenant_iso ON public.reminder_schedule
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS report_templates_tenant_iso ON public.report_templates;
CREATE POLICY report_templates_tenant_iso ON public.report_templates
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS resource_permissions_tenant_iso ON public.resource_permissions;
CREATE POLICY resource_permissions_tenant_iso ON public.resource_permissions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS resource_usage_log_tenant_iso ON public.resource_usage_log;
CREATE POLICY resource_usage_log_tenant_iso ON public.resource_usage_log
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS risk_alerts_tenant_iso ON public.risk_alerts;
CREATE POLICY risk_alerts_tenant_iso ON public.risk_alerts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS roles_tenant_iso ON public.roles;
CREATE POLICY roles_tenant_iso ON public.roles
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS rooms_tenant_iso ON public.rooms;
CREATE POLICY rooms_tenant_iso ON public.rooms
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS rubric_criteria_tenant_iso ON public.rubric_criteria;
CREATE POLICY rubric_criteria_tenant_iso ON public.rubric_criteria
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS rubric_levels_tenant_iso ON public.rubric_levels;
CREATE POLICY rubric_levels_tenant_iso ON public.rubric_levels
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS scheduled_jobs_tenant_iso ON public.scheduled_jobs;
CREATE POLICY scheduled_jobs_tenant_iso ON public.scheduled_jobs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS scholarships_tenant_iso ON public.scholarships;
CREATE POLICY scholarships_tenant_iso ON public.scholarships
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS security_events_tenant_iso ON public.security_events;
CREATE POLICY security_events_tenant_iso ON public.security_events
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS security_incidents_tenant_iso ON public.security_incidents;
CREATE POLICY security_incidents_tenant_iso ON public.security_incidents
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS sms_logs_tenant_iso ON public.sms_logs;
CREATE POLICY sms_logs_tenant_iso ON public.sms_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS sms_messages_tenant_iso ON public.sms_messages;
CREATE POLICY sms_messages_tenant_iso ON public.sms_messages
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS sms_templates_tenant_iso ON public.sms_templates;
CREATE POLICY sms_templates_tenant_iso ON public.sms_templates
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS staff_class_assignments_tenant_iso ON public.staff_class_assignments;
CREATE POLICY staff_class_assignments_tenant_iso ON public.staff_class_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS staff_performance_reviews_tenant_iso ON public.staff_performance_reviews;
CREATE POLICY staff_performance_reviews_tenant_iso ON public.staff_performance_reviews
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS store_items_tenant_iso ON public.store_items;
CREATE POLICY store_items_tenant_iso ON public.store_items
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS store_requisitions_tenant_iso ON public.store_requisitions;
CREATE POLICY store_requisitions_tenant_iso ON public.store_requisitions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS store_transactions_tenant_iso ON public.store_transactions;
CREATE POLICY store_transactions_tenant_iso ON public.store_transactions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS stripe_settings_tenant_iso ON public.stripe_settings;
CREATE POLICY stripe_settings_tenant_iso ON public.stripe_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_career_interests_tenant_iso ON public.student_career_interests;
CREATE POLICY student_career_interests_tenant_iso ON public.student_career_interests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_course_registrations_tenant_iso ON public.student_course_registrations;
CREATE POLICY student_course_registrations_tenant_iso ON public.student_course_registrations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_exam_registrations_tenant_iso ON public.student_exam_registrations;
CREATE POLICY student_exam_registrations_tenant_iso ON public.student_exam_registrations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_fees_tenant_iso ON public.student_fees;
CREATE POLICY student_fees_tenant_iso ON public.student_fees
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_gpa_records_tenant_iso ON public.student_gpa_records;
CREATE POLICY student_gpa_records_tenant_iso ON public.student_gpa_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_pathway_selections_tenant_iso ON public.student_pathway_selections;
CREATE POLICY student_pathway_selections_tenant_iso ON public.student_pathway_selections
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_prefects_tenant_iso ON public.student_prefects;
CREATE POLICY student_prefects_tenant_iso ON public.student_prefects
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_report_cards_tenant_iso ON public.student_report_cards;
CREATE POLICY student_report_cards_tenant_iso ON public.student_report_cards
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_risk_scores_tenant_iso ON public.student_risk_scores;
CREATE POLICY student_risk_scores_tenant_iso ON public.student_risk_scores
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_transport_tenant_iso ON public.student_transport;
CREATE POLICY student_transport_tenant_iso ON public.student_transport
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_welfare_records_tenant_iso ON public.student_welfare_records;
CREATE POLICY student_welfare_records_tenant_iso ON public.student_welfare_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS subject_pathways_tenant_iso ON public.subject_pathways;
CREATE POLICY subject_pathways_tenant_iso ON public.subject_pathways
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS submission_files_tenant_iso ON public.submission_files;
CREATE POLICY submission_files_tenant_iso ON public.submission_files
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS submission_rubric_scores_tenant_iso ON public.submission_rubric_scores;
CREATE POLICY submission_rubric_scores_tenant_iso ON public.submission_rubric_scores
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS subscription_invoices_tenant_iso ON public.subscription_invoices;
CREATE POLICY subscription_invoices_tenant_iso ON public.subscription_invoices
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS subscription_payments_tenant_iso ON public.subscription_payments;
CREATE POLICY subscription_payments_tenant_iso ON public.subscription_payments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS supervisor_evaluations_tenant_iso ON public.supervisor_evaluations;
CREATE POLICY supervisor_evaluations_tenant_iso ON public.supervisor_evaluations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS suppliers_tenant_iso ON public.suppliers;
CREATE POLICY suppliers_tenant_iso ON public.suppliers
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS support_tickets_tenant_iso ON public.support_tickets;
CREATE POLICY support_tickets_tenant_iso ON public.support_tickets
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_config_tenant_iso ON public.tenant_config;
CREATE POLICY tenant_config_tenant_iso ON public.tenant_config
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_feature_flags_tenant_iso ON public.tenant_feature_flags;
CREATE POLICY tenant_feature_flags_tenant_iso ON public.tenant_feature_flags
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_feature_overrides_tenant_iso ON public.tenant_feature_overrides;
CREATE POLICY tenant_feature_overrides_tenant_iso ON public.tenant_feature_overrides
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_plans_tenant_iso ON public.tenant_plans;
CREATE POLICY tenant_plans_tenant_iso ON public.tenant_plans
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_security_settings_tenant_iso ON public.tenant_security_settings;
CREATE POLICY tenant_security_settings_tenant_iso ON public.tenant_security_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS term_grade_summaries_tenant_iso ON public.term_grade_summaries;
CREATE POLICY term_grade_summaries_tenant_iso ON public.term_grade_summaries
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tertiary_exam_invigilators_tenant_iso ON public.tertiary_exam_invigilators;
CREATE POLICY tertiary_exam_invigilators_tenant_iso ON public.tertiary_exam_invigilators
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tertiary_exam_timetable_tenant_iso ON public.tertiary_exam_timetable;
CREATE POLICY tertiary_exam_timetable_tenant_iso ON public.tertiary_exam_timetable
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS timetable_slots_tenant_iso ON public.timetable_slots;
CREATE POLICY timetable_slots_tenant_iso ON public.timetable_slots
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS transcripts_tenant_iso ON public.transcripts;
CREATE POLICY transcripts_tenant_iso ON public.transcripts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS translations_tenant_iso ON public.translations;
CREATE POLICY translations_tenant_iso ON public.translations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS transport_stops_tenant_iso ON public.transport_stops;
CREATE POLICY transport_stops_tenant_iso ON public.transport_stops
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS transport_trips_tenant_iso ON public.transport_trips;
CREATE POLICY transport_trips_tenant_iso ON public.transport_trips
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS usage_snapshots_daily_tenant_iso ON public.usage_snapshots_daily;
CREATE POLICY usage_snapshots_daily_tenant_iso ON public.usage_snapshots_daily
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS user_identity_tenant_iso ON public.user_identity;
CREATE POLICY user_identity_tenant_iso ON public.user_identity
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS user_security_settings_tenant_iso ON public.user_security_settings;
CREATE POLICY user_security_settings_tenant_iso ON public.user_security_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS users_tenant_iso ON public.users;
CREATE POLICY users_tenant_iso ON public.users
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS visitor_logs_tenant_iso ON public.visitor_logs;
CREATE POLICY visitor_logs_tenant_iso ON public.visitor_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS webhook_deliveries_tenant_iso ON public.webhook_deliveries;
CREATE POLICY webhook_deliveries_tenant_iso ON public.webhook_deliveries
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS webhook_endpoints_tenant_iso ON public.webhook_endpoints;
CREATE POLICY webhook_endpoints_tenant_iso ON public.webhook_endpoints
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS workflow_executions_tenant_iso ON public.workflow_executions;
CREATE POLICY workflow_executions_tenant_iso ON public.workflow_executions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS workshop_equipment_tenant_iso ON public.workshop_equipment;
CREATE POLICY workshop_equipment_tenant_iso ON public.workshop_equipment
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- PLATFORM GLOBAL — policy_templates
-- Shared template definitions; any authenticated user may read,
-- only platform admins may write.
-- ============================================================
DROP POLICY IF EXISTS policy_templates_read ON public.policy_templates;
CREATE POLICY policy_templates_read ON public.policy_templates
  FOR SELECT USING (true);

DROP POLICY IF EXISTS policy_templates_admin_write ON public.policy_templates
  ;
CREATE POLICY policy_templates_admin_write ON public.policy_templates
  FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

COMMIT;

-- ─── 20260420140000_grant_postgrest_access.sql ───
-- Migration: Grant PostgREST roles SELECT/INSERT/UPDATE/DELETE on all
--            public tables, so the REST API can reach them.
-- Date: 2026-04-20
--
-- Problem
-- -------
-- Sampling the live Supabase PostgREST (/rest/v1/) against `service_role`
-- on 2026-04-20 returned 403 on ~95% of `public` tables (all the ones
-- created by the Prisma-generated baseline migration). Only a handful
-- that had targeted grants in later migrations returned 200.
--
-- Supabase expects three roles to be able to talk to tables:
--   - `service_role`: bypasses RLS; used by backend admin API
--   - `authenticated`: subject to RLS; used for logged-in PostgREST calls
--   - `anon`: subject to RLS; used for public endpoints
--
-- Prisma migrations don't add these grants automatically the way
-- Supabase's own CLI does, so every table created by
-- `20260117000000_baseline.sql` ended up ungranted. That made every
-- direct PostgREST call 403, regardless of whether the caller's JWT
-- was otherwise valid.
--
-- Safety
-- ------
-- Granting INSERT/UPDATE/DELETE to `authenticated` only lets them
-- *attempt* the operation — RLS policies still decide which rows they
-- can actually see or modify. As of 20260420120000 every `public` table
-- has both RLS enabled AND a policy attached (tenant-iso for most,
-- platform-global or user-owned for a handful). So after this migration
-- the effective access is still "only your tenant's rows", just now
-- over PostgREST in addition to Prisma.
--
-- Default privileges are also set so any *future* `CREATE TABLE` in the
-- public schema gets the same grants without needing another migration.

BEGIN;

-- Existing tables
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon;

-- Future tables (belongs to whoever ran the baseline — typically `postgres`)
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO anon;

COMMIT;

-- ─── 20260504000001_rename_user_roles_school_id_to_organization_id.sql ───
-- Migration: rename user_roles.school_id → user_roles.organization_id
--
-- Rationale: the column is named `school_id` but its FK has always been
-- `REFERENCES organizations(id)` — i.e. it stores organization IDs, not
-- school IDs. The misleading name caused a workaround in
-- backend/src/owner/owner-dashboard.service.ts:127 where
-- `school.organization_id` is used as the lookup value into
-- `user_roles.school_id`. Renaming the column to its actual semantics
-- removes the cognitive dissonance and unblocks future school-level
-- role scoping (a separate `school_id` FK to `schools(id)` can be added
-- later in a follow-up migration if needed).
--
-- This migration is non-destructive: it only renames the column,
-- index, FK, and unique index. All existing data and FK behaviour is
-- preserved exactly.
--
-- Companion changes (committed alongside this migration; ALL must
-- deploy together — see PR description for the deploy checklist):
--   1. backend/prisma/schema.prisma — rename the field
--   2. backend/src/owner/owner-dashboard.service.ts — drop the
--      `school.organization_id` workaround (use the new field name)
--   3. backend/src/onboarding/onboarding-invitations.controller.ts —
--      rename the field reference (the value being assigned is already
--      an organization_id; no logic change)
--   4. tests that reference user_roles.school_id (auto-search-replace)
--
-- Reversibility: trivial — re-run the migration with the names swapped.
--
-- profiles.school_id and user_invitations_v2.school_id have the same
-- naming bug. They are NOT touched in this migration to keep the
-- blast radius small. Follow-up migrations:
--   - 20260504000002_rename_user_invitations_v2_school_id.sql (deferred)
--   - 20260504000003_rename_profiles_school_id.sql (deferred)
-- Both follow this same pattern.

BEGIN;

-- 1. Rename the column.
ALTER TABLE "public"."user_roles"
  RENAME COLUMN "school_id" TO "organization_id";

-- 2. Rename the per-column index.
ALTER INDEX "public"."idx_user_roles_school"
  RENAME TO "idx_user_roles_organization";

-- 3. Rename the FK constraint so its name matches the column.
ALTER TABLE "public"."user_roles"
  RENAME CONSTRAINT "user_roles_new_school_id_fkey"
  TO "user_roles_organization_id_fkey";

-- 4. Rename the unique index that backs the (user_id, tenant_id,
--    school_id, role) tuple. This is a UNIQUE INDEX created by the
--    Prisma baseline, not a UNIQUE CONSTRAINT — verified on prod by
--    pg_indexes — so the rename uses ALTER INDEX, not
--    ALTER TABLE RENAME CONSTRAINT.
ALTER INDEX "public"."user_roles_new_user_id_tenant_id_school_id_role_key"
  RENAME TO "user_roles_user_id_tenant_id_organization_id_role_key";

-- Sanity-check (will raise NOTICE on success): every existing row
-- still has a valid organization reference. The FK enforcement
-- already guarantees this; the assertion is documentation.
DO $$
DECLARE
  orphan_count integer;
BEGIN
  SELECT COUNT(*) INTO orphan_count
  FROM public.user_roles ur
  WHERE ur.organization_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.organizations o WHERE o.id = ur.organization_id
    );

  IF orphan_count > 0 THEN
    RAISE EXCEPTION
      'Found % orphaned user_roles.organization_id values — FK should have prevented this',
      orphan_count;
  END IF;

  RAISE NOTICE 'user_roles.organization_id rename complete; 0 orphans verified';
END $$;

COMMIT;

-- ─── 20260504170000_add_organization_id_columns_for_expand_contract.sql ───
-- ============================================================================
-- Expand step: introduce `organization_id` columns alongside misnamed
-- `school_id` columns on `profiles`, `user_invitations_v2`, `departments`.
--
-- Rationale: these three columns FK to `organizations(id)` despite the
-- legacy column name `school_id` (same naming bug we already fixed for
-- `user_roles` in 20260504000001). Unlike that fix, these three columns
-- are returned in the API responses Portal + Flutter consume, so a hard
-- rename is a breaking change.
--
-- This migration is the **expand** half of the expand-contract pattern:
--   1. Add `organization_id` column (nullable initially).
--   2. Backfill `organization_id = school_id` for every existing row.
--   3. Add a matching FK constraint on `organization_id`.
--   4. Add an index mirroring the old `idx_*_school` index.
--
-- The `school_id` column stays in place with all its existing data and
-- relations. Step 5 (DTO/API code emitting both fields) lands in the
-- backend on the same deploy. Steps 6 (client switch to organization_id)
-- and 7 (drop school_id) are follow-ups in their own migrations.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. profiles.organization_id
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.profiles
   SET organization_id = school_id
 WHERE organization_id IS NULL
   AND school_id IS NOT NULL;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_organization_id_fkey;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_organization_id_fkey
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id)
  ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX IF NOT EXISTS idx_profiles_organization
  ON public.profiles(organization_id);

-- ----------------------------------------------------------------------------
-- 2. user_invitations_v2.organization_id
-- ----------------------------------------------------------------------------

ALTER TABLE public.user_invitations_v2
  ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.user_invitations_v2
   SET organization_id = school_id
 WHERE organization_id IS NULL
   AND school_id IS NOT NULL;

ALTER TABLE public.user_invitations_v2
  DROP CONSTRAINT IF EXISTS user_invitations_v2_organization_id_fkey;

ALTER TABLE public.user_invitations_v2
  ADD CONSTRAINT user_invitations_v2_organization_id_fkey
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id)
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_organization_id_fk
  ON public.user_invitations_v2(organization_id);

-- ----------------------------------------------------------------------------
-- 3. departments.organization_id
--    (departments.school_id has no FK in the live schema today — the
--     Prisma model has `school_id String?` with no @relation. We add the
--     column AND the FK in one shot since we know it should reference
--     organizations.)
-- ----------------------------------------------------------------------------

ALTER TABLE public.departments
  ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.departments
   SET organization_id = school_id
 WHERE organization_id IS NULL
   AND school_id IS NOT NULL;

ALTER TABLE public.departments
  DROP CONSTRAINT IF EXISTS departments_organization_id_fkey;

ALTER TABLE public.departments
  ADD CONSTRAINT departments_organization_id_fkey
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id)
  ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX IF NOT EXISTS idx_departments_organization
  ON public.departments(organization_id);

-- ----------------------------------------------------------------------------
-- 4. Sanity-check: orphan rows (organization_id pointing at a non-existent
--    organization) would block the FK creation above. We expect zero, but
--    if the assertion ever fails, investigate manually before re-running.
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  orphan_profiles  int;
  orphan_invites   int;
  orphan_depts     int;
BEGIN
  SELECT count(*) INTO orphan_profiles
    FROM public.profiles p
   WHERE p.organization_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = p.organization_id);

  SELECT count(*) INTO orphan_invites
    FROM public.user_invitations_v2 i
   WHERE i.organization_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = i.organization_id);

  SELECT count(*) INTO orphan_depts
    FROM public.departments d
   WHERE d.organization_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = d.organization_id);

  IF orphan_profiles > 0 OR orphan_invites > 0 OR orphan_depts > 0 THEN
    RAISE EXCEPTION
      'Orphan rows after backfill — profiles=%, user_invitations_v2=%, departments=%',
      orphan_profiles, orphan_invites, orphan_depts;
  END IF;

  RAISE NOTICE 'Backfill OK: profiles, user_invitations_v2, departments — 0 orphans.';
END;
$$;

COMMIT;

-- ─── 20260504180000_enable_rls_on_user_2fa_and_invitations_v2.sql ───
-- Migration: Enable RLS on the last 2 public tables that lacked it
--
-- After 20260419200000 enabled RLS on the 182 leftover tables, two more
-- crept in via newer migrations and were never protected:
--   - user_2fa  (user-owned: stores a user's TOTP secret + backup codes)
--   - user_invitations_v2  (tenant-scoped: pending invites by tenant)
--
-- Both contain sensitive data that must NOT leak across users. Enable
-- RLS with deny-by-default (no policies) — matching the pattern from
-- the 182-table batch. The backend already uses Prisma over a role
-- with BYPASSRLS, so all API paths keep working. Direct
-- `supabase.from('user_2fa')` calls from clients are blocked, which
-- is what we want.
--
-- Per-table policies for these will follow once we audit which read
-- paths (if any) legitimately need user-side Supabase access.
-- See memory/project_rls_gap_finding.md for the full audit.

BEGIN;

ALTER TABLE public.user_2fa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_invitations_v2 ENABLE ROW LEVEL SECURITY;

-- Sanity: confirm both tables now have rls enabled.
DO $$
DECLARE
  unprotected text[];
BEGIN
  SELECT array_agg(tablename ORDER BY tablename) INTO unprotected
    FROM pg_tables
   WHERE schemaname = 'public'
     AND tablename IN ('user_2fa', 'user_invitations_v2')
     AND NOT EXISTS (
       SELECT 1 FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public'
         AND c.relname = pg_tables.tablename
         AND c.relrowsecurity = true
     );

  IF unprotected IS NOT NULL AND array_length(unprotected, 1) > 0 THEN
    RAISE EXCEPTION 'RLS still disabled on: %', unprotected;
  END IF;

  RAISE NOTICE 'RLS now enabled on user_2fa and user_invitations_v2.';
END;
$$;

COMMIT;

-- ─── 20260504190000_advisor_cleanup_search_path_dup_index_prisma_migrations.sql ───
-- Migration: address Supabase advisor findings after the 2026-05-04 push.
--
-- The advisor surfaced (verified via `supabase db advisors --linked`):
--
-- 1. ERROR  rls_disabled_in_public on `_prisma_migrations`
--    Prisma's bookkeeping table sits in `public` and lacks RLS. Backend
--    talks to it via Prisma's connection (BYPASSRLS), so enabling RLS
--    deny-by-default is safe. End-users should never read it directly.
--
-- 2. WARN   function_search_path_mutable on `set_updated_at` and
--    `update_tenant_feature_overrides_updated_at`
--    These are SECURITY DEFINER trigger helpers; an unset search_path
--    would let a privileged caller name-shadow `now()` etc. Pin both
--    to `pg_catalog, public`.
--
-- 3. WARN   duplicate_index on `message_recipients` —
--    `idx_message_recipients_tenant` and
--    `idx_message_recipients_tenant_id` both index `(tenant_id)`.
--    Drop the `_id`-suffixed variant; project convention uses
--    `idx_<table>_<column>` without the redundant `_id`.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. RLS on _prisma_migrations
-- ---------------------------------------------------------------------------

ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 2. Pin search_path on the two flagged trigger helpers
-- ---------------------------------------------------------------------------

ALTER FUNCTION public.set_updated_at()
  SET search_path = pg_catalog, public;

ALTER FUNCTION public.update_tenant_feature_overrides_updated_at()
  SET search_path = pg_catalog, public;

-- ---------------------------------------------------------------------------
-- 3. Drop the duplicate index on message_recipients
-- ---------------------------------------------------------------------------

DROP INDEX IF EXISTS public.idx_message_recipients_tenant_id;

COMMIT;

-- ─── 20260504200000_revoke_postgrest_access_to_rls_helpers.sql ───
-- Migration: revoke PostgREST EXECUTE on RLS-helper SECURITY DEFINER functions
--
-- Supabase advisor flagged that `public.is_org_admin()`,
-- `public.is_platform_admin()`, and `public.get_user_tenant_id()` are
-- callable as SECURITY DEFINER functions via /rest/v1/rpc/<name> by
-- both the `anon` and `authenticated` roles.
--
-- These three are RLS *helpers* — they exist to be used INSIDE policy
-- predicates (e.g. `USING (tenant_id = public.get_user_tenant_id())`).
-- Exposing them as REST endpoints lets a user enumerate "am I a
-- platform admin? whose tenant am I in?" via cross-origin calls,
-- which is unnecessary surface area. The policies that USE them still
-- work after we revoke EXECUTE, because policy evaluation runs in the
-- session role with the function's SECURITY DEFINER privileges.
--
-- The signup helpers (`create_profile_for_signup`,
-- `create_tenant_for_signup`, `initialize_tenant_for_signup`,
-- `initialize_tenant_for_group_signup`) intentionally remain
-- callable by `anon` — that's their purpose: a brand-new user with
-- no JWT yet calls them via REST to bootstrap their tenant. The
-- advisor warning on those is a false positive and is left in place.

BEGIN;

REVOKE EXECUTE ON FUNCTION public.is_org_admin() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.is_platform_admin() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.get_user_tenant_id() FROM anon, authenticated, public;

-- These functions are still invoked from policy predicates running as
-- the session role; that path uses the SECURITY DEFINER privilege of
-- the function owner, not the caller's EXECUTE permission, so the
-- revoke does not break RLS evaluation.

COMMIT;

-- ─── 20260504210000_consolidate_redundant_per_command_policies.sql ───
-- Migration: drop redundant per-command policies that duplicate the
--            FOR ALL `<table>_tenant_iso` policy on 178 tables.
--
-- Background
-- ----------
-- Earlier migrations created the per-command policies
-- `<table>_tenant_select`, `_insert`, `_update`, `_delete` on each
-- tenant-scoped table. The 2026-04-20 RLS pass (`add_tenant_iso_
-- policies_to_178_tables.sql`) layered an additional FOR ALL policy
-- `<table>_tenant_iso` whose USING / WITH CHECK is
--   `(tenant_id = get_user_tenant_id() OR is_platform_admin())`.
--
-- Result: every command runs through TWO permissive RLS predicates
-- combined with OR. Postgres `pg_policy` shows 5 policies per table,
-- and Supabase advisor flags 7800 `multiple_permissive_policies`
-- warnings (178 tables × 4 commands × roles).
--
-- Equivalence proof
-- -----------------
-- For every per-command policy `_X`, when combined with `_iso`:
--
--   permissive(USING)      = _iso.using OR _X.using
--                          = (t = me OR pa) OR (t = me)
--                          = (t = me OR pa)              -- == _iso.using
--   permissive(WITH CHECK) = _iso.check OR _X.check
--                          = (t = me OR pa) OR (t = me)
--                          = (t = me OR pa)              -- == _iso.check
--
-- (where `t = me` is `tenant_id = get_user_tenant_id()` and
--  `pa` is `is_platform_admin()`.)
--
-- Conclusion: the per-command policies are strict subsets of
-- `_iso`. Dropping them does NOT change effective access — for any
-- of the four commands, the OR-combined rule reduces to `_iso`'s
-- rule alone. Verified manually on `assignments` and confirmed via
-- pg_policy inspection on a sample of tables.
--
-- This migration is purely a perf cleanup — RLS evaluation now runs
-- a single predicate per row instead of two — and removes 712 of
-- the 7800 multiple_permissive_policies advisor warnings.
--
-- The remaining advisor warnings are about other layered policies
-- (e.g. tables with both a tenant-iso AND a platform-admin-only
-- policy); those need per-table review and are out of scope here.

BEGIN;

DO $$
DECLARE
  rec RECORD;
  cmd_suffix text;
  policy_name text;
BEGIN
  FOR rec IN
    SELECT cls.relname AS tbl
      FROM pg_policy pol
      JOIN pg_class cls ON cls.oid = pol.polrelid
      JOIN pg_namespace n ON n.oid = cls.relnamespace
     WHERE n.nspname = 'public'
     GROUP BY cls.relname
    HAVING count(*) FILTER (WHERE pol.polname LIKE '%_tenant_iso') > 0
       AND count(*) FILTER (WHERE pol.polname ~ '_(select|insert|update|delete)$') > 0
  LOOP
    FOREACH cmd_suffix IN ARRAY ARRAY['select', 'insert', 'update', 'delete']
    LOOP
      policy_name := rec.tbl || '_tenant_' || cmd_suffix;
      IF EXISTS (
        SELECT 1 FROM pg_policy
         WHERE polname = policy_name
           AND polrelid = ('public.' || quote_ident(rec.tbl))::regclass
      ) THEN
        EXECUTE format('DROP POLICY %I ON public.%I', policy_name, rec.tbl);
      END IF;
    END LOOP;
  END LOOP;

  RAISE NOTICE 'Consolidation complete — per-command duplicate policies dropped.';
END
$$;

COMMIT;

-- ─── 20260504220000_tighten_conversation_rls.sql ───
-- Migration: tighten conversation/messages RLS — drop the tenant-broad
-- policies that leak DM data within a tenant.
--
-- Finding (2026-05-04, audit after the per-command consolidation):
-- `conversations`, `conversation_messages`, and
-- `conversation_participants` each have BOTH:
--   1. Strict participant-based policies (`conv_*_select`,
--      `conv_*_insert`, `conv_*_update_own`, etc) — only members
--      of a conversation can see/modify it.
--   2. Tenant-broad policies (`<table>_tenant_select`,
--      `_tenant_insert`, `_tenant_update`, `_tenant_delete`) —
--      any user in the tenant can see/modify any conversation.
--
-- Permissive policies are OR'd, so the effective access is the
-- broader of the two. That means a direct `supabase.from('conversations')`
-- call from the portal/Flutter clients would return every conversation
-- in the tenant, not just the user's own.
--
-- The backend uses Prisma over a BYPASSRLS role, so this never
-- actually leaked through the API path. But CLAUDE.md rule #8
-- requires "three layers" of tenant isolation, and the third layer
-- (RLS) currently has the wrong policy attached for these three
-- tables. This migration removes the tenant-broad policies; the
-- strict participant-based policies remain and provide the right
-- access pattern. service_role still bypasses all of them via the
-- `_service_role` policy (kept).
--
-- Confirmed before dropping: each of the 12 tenant-broad policies
-- has a strict participant-based counterpart, so dropping them
-- doesn't remove the only layer of protection — it removes the
-- TOO-PERMISSIVE layer that was overriding the strict one.

BEGIN;

-- conversations
DROP POLICY IF EXISTS conversations_tenant_select ON public.conversations;
DROP POLICY IF EXISTS conversations_tenant_insert ON public.conversations;
DROP POLICY IF EXISTS conversations_tenant_update ON public.conversations;
DROP POLICY IF EXISTS conversations_tenant_delete ON public.conversations;

-- conversation_messages
DROP POLICY IF EXISTS conversation_messages_tenant_select ON public.conversation_messages;
DROP POLICY IF EXISTS conversation_messages_tenant_insert ON public.conversation_messages;
DROP POLICY IF EXISTS conversation_messages_tenant_update ON public.conversation_messages;
DROP POLICY IF EXISTS conversation_messages_tenant_delete ON public.conversation_messages;

-- conversation_participants
DROP POLICY IF EXISTS conversation_participants_tenant_select ON public.conversation_participants;
DROP POLICY IF EXISTS conversation_participants_tenant_insert ON public.conversation_participants;
DROP POLICY IF EXISTS conversation_participants_tenant_update ON public.conversation_participants;
DROP POLICY IF EXISTS conversation_participants_tenant_delete ON public.conversation_participants;

-- Sanity-check: every one of the three tables should still have at
-- least one SELECT and one INSERT policy attached, otherwise we
-- accidentally locked out legitimate participant access.
DO $$
DECLARE
  tbl text;
  cmds char[];
BEGIN
  FOREACH tbl IN ARRAY ARRAY['conversations', 'conversation_messages', 'conversation_participants']
  LOOP
    SELECT array_agg(DISTINCT polcmd) INTO cmds
      FROM pg_policy
     WHERE polrelid = ('public.' || tbl)::regclass;

    -- 'r' = SELECT, 'a' = INSERT, '*' = ALL (covers everything via service_role).
    IF NOT ('*' = ANY(cmds) OR 'r' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % has no SELECT-permitting policy after the drop', tbl;
    END IF;
    IF NOT ('*' = ANY(cmds) OR 'a' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % has no INSERT-permitting policy after the drop', tbl;
    END IF;
  END LOOP;

  RAISE NOTICE 'Conversation RLS tighten OK — strict participant policies remain.';
END
$$;

COMMIT;

-- ─── 20260504230000_consolidate_dual_named_tenant_policies.sql ───
-- Migration: drop duplicate `_tenant_<verb>` policies on tables that
-- already have an equivalent `_<verb>_tenant` policy.
--
-- Background
-- ----------
-- 137 tables carry two naming variants of the same tenant-iso policy
-- per command:
--   1. `<table>_<verb>_tenant`  — newer, broader: tenant_id = me OR is_platform_admin()
--   2. `<table>_tenant_<verb>`  — older, stricter: tenant_id = me
--
-- Permissive policies are OR'd, so the effective rule reduces to the
-- broader of the two — i.e. the newer `_<verb>_tenant`. The older
-- `_tenant_<verb>` adds nothing.
--
-- Equivalence
-- -----------
-- Permissive USING (and WITH CHECK):
--    new ∨ old
--  = (t = me ∨ pa) ∨ (t = me)
--  = (t = me ∨ pa)                 -- == new
--
-- For DELETE/SELECT (which only use USING) and INSERT/UPDATE (which
-- use WITH CHECK), the analysis is identical. Confirmed by reading
-- pg_policy on `assignment_submissions` and a sample of other
-- affected tables.
--
-- Result: drop the 137 × 4 = 548 redundant `_tenant_<verb>` policies.
-- Effective access stays exactly the same; the advisor's
-- `multiple_permissive_policies` warning count drops by ~1300.

BEGIN;

DO $$
DECLARE
  rec RECORD;
  policy_name text;
  cmd_suffix text;
BEGIN
  FOR rec IN
    SELECT cls.relname AS tbl
      FROM pg_class cls
      JOIN pg_namespace n ON n.oid = cls.relnamespace
     WHERE n.nspname = 'public'
       AND EXISTS (
         SELECT 1 FROM pg_policy
          WHERE polrelid = cls.oid
            AND polname ~ ('^' || cls.relname || '_(select|insert|update|delete)_tenant$')
       )
       AND EXISTS (
         SELECT 1 FROM pg_policy
          WHERE polrelid = cls.oid
            AND polname ~ ('^' || cls.relname || '_tenant_(select|insert|update|delete)$')
       )
  LOOP
    FOREACH cmd_suffix IN ARRAY ARRAY['select', 'insert', 'update', 'delete']
    LOOP
      policy_name := rec.tbl || '_tenant_' || cmd_suffix;
      IF EXISTS (
        SELECT 1 FROM pg_policy
         WHERE polname = policy_name
           AND polrelid = ('public.' || quote_ident(rec.tbl))::regclass
      ) AND EXISTS (
        SELECT 1 FROM pg_policy
         WHERE polname = (rec.tbl || '_' || cmd_suffix || '_tenant')
           AND polrelid = ('public.' || quote_ident(rec.tbl))::regclass
      ) THEN
        EXECUTE format('DROP POLICY %I ON public.%I', policy_name, rec.tbl);
      END IF;
    END LOOP;
  END LOOP;

  RAISE NOTICE 'Dual-named tenant policy consolidation complete.';
END
$$;

COMMIT;

-- ─── 20260504240000_drop_duplicate_indexes_v2.sql ───
-- Migration: drop 6 more duplicate indexes flagged by Supabase advisor.
--
-- All six pairs have the same column tuple but the longer name has a
-- redundant `_id` suffix. The shorter name matches project convention
-- (`idx_<table>_<column>`), so drop the `_id`-suffixed variant.
--
-- Already addressed in 20260504190000:
--   idx_message_recipients_tenant_id (the prototypical case)
--
-- Remaining six (this migration):
--   alumni_employment             — _tenant / _tenant_id
--   alumni_event_registrations    — _tenant / _tenant_id
--   conversation_messages         — sender / sender_id
--   conversation_messages         — tenant / tenant_id
--   conversation_participants     — tenant / tenant_id
--   conversation_participants     — user / user_id

BEGIN;

DROP INDEX IF EXISTS public.idx_alumni_employment_tenant_id;
DROP INDEX IF EXISTS public.idx_alumni_event_registrations_tenant_id;
DROP INDEX IF EXISTS public.idx_conversation_messages_sender_id;
DROP INDEX IF EXISTS public.idx_conversation_messages_tenant_id;
DROP INDEX IF EXISTS public.idx_conversation_participants_tenant_id;
DROP INDEX IF EXISTS public.idx_conversation_participants_user_id;

COMMIT;

-- ─── 20260504250000_wrap_auth_calls_in_rls_policies.sql ───
-- Migration: wrap `auth.uid()` and `current_setting()` calls in RLS
--            policies inside `(SELECT ...)` so Postgres evaluates
--            them once per query, not once per row.
--
-- Background: Supabase's database advisor flagged 18 RLS policies
-- across conversations, conversation_messages, conversation_participants,
-- message_read_receipts, and webhook_logs that re-evaluate auth.uid()
-- per row. At scale this is the difference between O(1) and O(rows)
-- function calls per query.
--
-- The fix is mechanical: every `auth.uid()` becomes `(SELECT auth.uid())`,
-- every `current_setting('request.jwt.claims', true)` becomes
-- `(SELECT current_setting('request.jwt.claims', true))`.
-- The wrapped expression evaluates once per query, then the result
-- is constant-folded into the per-row predicate.
--
-- Note: verification_codes_*_own policies already use
-- `(SELECT (auth.jwt() ->> 'email'))` and aren't included here.
-- The advisor's regex flagged them as a false positive on the
-- inner `auth.jwt()`, but the SELECT wrapper is already in place.

BEGIN;

-- =========================================================================
-- conversations
-- =========================================================================

DROP POLICY IF EXISTS conversations_insert_auth ON public.conversations;
CREATE POLICY conversations_insert_auth ON public.conversations
  FOR INSERT TO public
  WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL) AND (tenant_id IS NOT NULL)
  );

DROP POLICY IF EXISTS conversations_select_participant ON public.conversations;
CREATE POLICY conversations_select_participant ON public.conversations
  FOR SELECT TO public
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
       WHERE cp.conversation_id = conversations.id
         AND cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conversations_update_participant ON public.conversations;
CREATE POLICY conversations_update_participant ON public.conversations
  FOR UPDATE TO public
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
       WHERE cp.conversation_id = conversations.id
         AND cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conversations_service_role ON public.conversations;
CREATE POLICY conversations_service_role ON public.conversations
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

-- =========================================================================
-- conversation_messages
-- =========================================================================

DROP POLICY IF EXISTS conv_messages_insert ON public.conversation_messages;
CREATE POLICY conv_messages_insert ON public.conversation_messages
  FOR INSERT TO public
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM conversation_participants cp
       WHERE cp.conversation_id = conversation_messages.conversation_id
         AND cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conv_messages_select ON public.conversation_messages;
CREATE POLICY conv_messages_select ON public.conversation_messages
  FOR SELECT TO public
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
       WHERE cp.conversation_id = conversation_messages.conversation_id
         AND cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conv_messages_update_own ON public.conversation_messages;
CREATE POLICY conv_messages_update_own ON public.conversation_messages
  FOR UPDATE TO public
  USING (sender_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS conv_messages_service_role ON public.conversation_messages;
CREATE POLICY conv_messages_service_role ON public.conversation_messages
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

-- =========================================================================
-- conversation_participants
-- =========================================================================

DROP POLICY IF EXISTS conv_participants_insert ON public.conversation_participants;
CREATE POLICY conv_participants_insert ON public.conversation_participants
  FOR INSERT TO public
  WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL) AND (tenant_id IS NOT NULL)
  );

DROP POLICY IF EXISTS conv_participants_select ON public.conversation_participants;
CREATE POLICY conv_participants_select ON public.conversation_participants
  FOR SELECT TO public
  USING (
    conversation_id IN (
      SELECT cp.conversation_id FROM conversation_participants cp
       WHERE cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conv_participants_update_self ON public.conversation_participants;
CREATE POLICY conv_participants_update_self ON public.conversation_participants
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS conv_participants_service_role ON public.conversation_participants;
CREATE POLICY conv_participants_service_role ON public.conversation_participants
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

-- =========================================================================
-- message_read_receipts
-- =========================================================================

DROP POLICY IF EXISTS msg_read_receipts_insert_own ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_insert_own ON public.message_read_receipts
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS msg_read_receipts_select_own ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_select_own ON public.message_read_receipts
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS msg_read_receipts_update_own ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_update_own ON public.message_read_receipts
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS msg_read_receipts_service_role ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_service_role ON public.message_read_receipts
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

-- =========================================================================
-- webhook_logs
-- =========================================================================

DROP POLICY IF EXISTS webhook_logs_select_tenant ON public.webhook_logs;
CREATE POLICY webhook_logs_select_tenant ON public.webhook_logs
  FOR SELECT TO public
  USING (
    tenant_id IN (
      SELECT p.tenant_id FROM profiles p WHERE p.id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS webhook_logs_service_role ON public.webhook_logs;
CREATE POLICY webhook_logs_service_role ON public.webhook_logs
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

COMMIT;

-- ─── 20260504260000_drop_verification_codes_all_policy.sql ───
-- Migration: drop the dangerously broad `verification_codes_all` policy.
--
-- Security finding (2026-05-04, advisor cleanup pass):
--   pg_policy row for `verification_codes_all` is:
--     polcmd       = '*'  (ALL commands)
--     polroles     = '{-}' (PUBLIC — every role, incl. anon)
--     polqual      = 'true'
--     polwithcheck = NULL
--
-- That means any anonymous, authenticated, or service caller could
-- SELECT/INSERT/UPDATE/DELETE every verification code in the system.
-- A direct `supabase.from('verification_codes').select('*')` call from
-- the portal or Flutter would have returned every signup/password-reset
-- code for every email in the project — the email is the identifier,
-- and `auth.jwt() ->> 'email'` is therefore not a meaningful guard.
--
-- The proper policies are already in place:
--   - `verification_codes_select_own` / `_insert_own` / `_delete_own`
--     restrict authenticated callers to rows where
--     `identifier = auth.jwt() ->> 'email'`.
--   - `verification_codes_service_role` lets the backend (Prisma over
--     BYPASSRLS, or service_role JWT) do everything.
--
-- The unauthenticated email-verification flow does NOT need
-- `_all` either: signup happens through SECURITY DEFINER functions
-- (`create_profile_for_signup`, `initialize_tenant_for_signup`) and
-- through the NestJS API which uses the service_role connection. No
-- direct PostgREST access is needed by an unauthenticated user.
--
-- Per CLAUDE.md rule #3, clients never call Supabase directly for
-- business data, so dropping `_all` does not break any documented
-- code path.
--
-- This migration also drops the parallel auditor warnings
-- (`rls_policy_always_true` on `verification_codes_all`) and reduces
-- four `multiple_permissive_policies` warnings on this table.

BEGIN;

DROP POLICY IF EXISTS verification_codes_all ON public.verification_codes;

-- Sanity-check: keep at least one SELECT, INSERT, DELETE policy in place
-- so legitimate authenticated-user flows still work.
DO $$
DECLARE
  cmds char[];
BEGIN
  SELECT array_agg(DISTINCT polcmd) INTO cmds
    FROM pg_policy
   WHERE polrelid = 'public.verification_codes'::regclass;

  -- 'r' = SELECT, 'a' = INSERT, 'd' = DELETE, '*' = ALL.
  IF NOT ('*' = ANY(cmds) OR 'r' = ANY(cmds)) THEN
    RAISE EXCEPTION 'verification_codes lost SELECT-permitting policy';
  END IF;
  IF NOT ('*' = ANY(cmds) OR 'a' = ANY(cmds)) THEN
    RAISE EXCEPTION 'verification_codes lost INSERT-permitting policy';
  END IF;
  IF NOT ('*' = ANY(cmds) OR 'd' = ANY(cmds)) THEN
    RAISE EXCEPTION 'verification_codes lost DELETE-permitting policy';
  END IF;
END
$$;

COMMIT;

-- ─── 20260504270000_scope_service_role_policies_to_role.sql ───
-- Migration: scope `*_service_role` policies to the `service_role` role.
--
-- Background
-- ----------
-- Five tables (conversations, conversation_messages,
-- conversation_participants, message_read_receipts, webhook_logs) carry
-- a `_service_role` policy that:
--    polcmd   = '*'   (ALL commands)
--    polroles = '{-}' (PUBLIC — every role)
--    USING    = (current_setting('request.jwt.claims') ->> 'role') = 'service_role'
--
-- The USING clause filters at runtime so only sessions with a
-- service_role JWT actually see anything, but the planner records the
-- policy as attached to PUBLIC. The advisor therefore counts it as
-- "another permissive SELECT/INSERT/UPDATE/DELETE policy" for every
-- non-service role (anon, authenticated, dashboard_user, …) — adding
-- 5 × 4 commands × 6 roles = 120 multiple_permissive warnings.
--
-- Fix: re-create each policy with `TO service_role` and the simpler
-- `USING (true)`. Effective behavior is identical (only service_role
-- sessions ever match), but the planner now skips the policy for
-- every other role, which removes the warnings.
--
-- Note: Prisma reaches Postgres on a BYPASSRLS connection (see
-- `prisma/schema.prisma`'s shadow + direct URLs), so backend traffic
-- is unaffected either way. This is purely a metadata cleanup with
-- a small planning-cost win for direct PostgREST callers.

BEGIN;

-- conversations
DROP POLICY IF EXISTS conversations_service_role ON public.conversations;
CREATE POLICY conversations_service_role
  ON public.conversations
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- conversation_messages
DROP POLICY IF EXISTS conv_messages_service_role ON public.conversation_messages;
CREATE POLICY conv_messages_service_role
  ON public.conversation_messages
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- conversation_participants
DROP POLICY IF EXISTS conv_participants_service_role ON public.conversation_participants;
CREATE POLICY conv_participants_service_role
  ON public.conversation_participants
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- message_read_receipts
DROP POLICY IF EXISTS msg_read_receipts_service_role ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_service_role
  ON public.message_read_receipts
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- webhook_logs
DROP POLICY IF EXISTS webhook_logs_service_role ON public.webhook_logs;
CREATE POLICY webhook_logs_service_role
  ON public.webhook_logs
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

COMMIT;

-- ─── 20260504280000_split_for_all_write_policies.sql ───
-- Migration: split `_write` FOR ALL policies into per-command policies.
--
-- Background
-- ----------
-- 17 platform-config tables carry a public `_read` (USING true / org-iso)
-- policy AND a `_write` policy attached as `FOR ALL` with a stricter
-- USING clause (e.g. `is_platform_admin()`). Because FOR ALL covers
-- SELECT as well as INSERT/UPDATE/DELETE, the planner counts both
-- policies as candidates for a SELECT, raising
-- `multiple_permissive_policies` for every role × command pair.
--
-- The runtime semantics are unchanged when we split the FOR ALL policy
-- into three explicit `FOR INSERT`, `FOR UPDATE`, `FOR DELETE` policies:
--   - SELECT: `_read` covers everyone (USING true / org-iso). The
--     write predicate is a strict subset (only platform_admin), so
--     OR-combining adds nothing — dropping the SELECT branch from
--     `_write` does not remove access.
--   - INSERT/UPDATE/DELETE: only the write predicate applies, identical
--     to before.
--
-- Confirmed before applying:
--   * Every `_write` row had `polcmd = '*'`.
--   * `policy_templates_admin_write` had matching USING and WITH CHECK
--     (`is_platform_admin()`), so its INSERT branch needs the same
--     expression. The other 16 had `WITH CHECK = NULL`, which means
--     PG synthesizes WITH CHECK from USING for INSERT.
--
-- Net advisor delta: ~96 multiple_permissive warnings removed.

BEGIN;

-- ----------------------------------------------------------------
-- Helper: rebuild a "_write FOR ALL" policy as 3 per-command policies.
-- We call it for each table by passing the original write policy name,
-- the USING expression, the CHECK expression (defaults to USING when
-- null in source), and the prefix to use for the three new policies.
-- ----------------------------------------------------------------

CREATE OR REPLACE FUNCTION pg_temp.split_for_all_write(
  table_name text,
  old_policy_name text,
  new_prefix text,
  predicate text
) RETURNS void
LANGUAGE plpgsql
AS $fn$
BEGIN
  -- Drop the old FOR ALL write policy.
  EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', old_policy_name, table_name);

  -- INSERT — needs WITH CHECK
  EXECUTE format(
    'CREATE POLICY %I ON public.%I AS PERMISSIVE FOR INSERT WITH CHECK (%s)',
    new_prefix || '_insert', table_name, predicate
  );

  -- UPDATE — needs both USING and WITH CHECK
  EXECUTE format(
    'CREATE POLICY %I ON public.%I AS PERMISSIVE FOR UPDATE USING (%s) WITH CHECK (%s)',
    new_prefix || '_update', table_name, predicate, predicate
  );

  -- DELETE — needs USING only
  EXECUTE format(
    'CREATE POLICY %I ON public.%I AS PERMISSIVE FOR DELETE USING (%s)',
    new_prefix || '_delete', table_name, predicate
  );
END
$fn$;

-- ----------------------------------------------------------------
-- 16 tables with predicate = `is_platform_admin()`
-- ----------------------------------------------------------------

SELECT pg_temp.split_for_all_write('analytics_monthly_metrics', 'analytics_monthly_metrics_write', 'analytics_monthly_metrics_write', 'is_platform_admin()');
SELECT pg_temp.split_for_all_write('currency_rates',           'currency_rates_write',           'currency_rates_write',           'is_platform_admin()');
SELECT pg_temp.split_for_all_write('department_presets',       'department_presets_write',       'department_presets_write',       'is_platform_admin()');
SELECT pg_temp.split_for_all_write('permissions',              'permissions_write',              'permissions_write',              'is_platform_admin()');
SELECT pg_temp.split_for_all_write('plan_definitions',         'plan_definitions_write',         'plan_definitions_write',         'is_platform_admin()');
SELECT pg_temp.split_for_all_write('plan_entitlements',        'plan_entitlements_write',        'plan_entitlements_write',        'is_platform_admin()');
SELECT pg_temp.split_for_all_write('platform_payment_settings','platform_payment_settings_write','platform_payment_settings_write','is_platform_admin()');
SELECT pg_temp.split_for_all_write('platform_settings',        'platform_settings_write',        'platform_settings_write',        'is_platform_admin()');
SELECT pg_temp.split_for_all_write('pricing_tiers',            'pricing_tiers_write',            'pricing_tiers_write',            'is_platform_admin()');
SELECT pg_temp.split_for_all_write('role_permissions',         'role_permissions_write',         'role_permissions_write',         'is_platform_admin()');
SELECT pg_temp.split_for_all_write('subscription_addons',      'subscription_addons_write',      'subscription_addons_write',      'is_platform_admin()');
SELECT pg_temp.split_for_all_write('subscription_plans',       'subscription_plans_write',       'subscription_plans_write',       'is_platform_admin()');
SELECT pg_temp.split_for_all_write('supported_locales',        'supported_locales_write',        'supported_locales_write',        'is_platform_admin()');
SELECT pg_temp.split_for_all_write('system_health_metrics',    'system_health_metrics_write',    'system_health_metrics_write',    'is_platform_admin()');
SELECT pg_temp.split_for_all_write('system_notifications',     'system_notifications_write',     'system_notifications_write',     'is_platform_admin()');
SELECT pg_temp.split_for_all_write('policy_templates',         'policy_templates_admin_write',   'policy_templates_admin_write',   'is_platform_admin()');

-- ----------------------------------------------------------------
-- 1 table with predicate = `(is_org_admin() OR is_platform_admin())`.
-- Note its `_read` policy carries the SAME predicate, so OR'd against
-- the new write policies is identical. Drop `_read` to eliminate the
-- redundancy entirely.
-- ----------------------------------------------------------------

SELECT pg_temp.split_for_all_write(
  'organization_billing_contacts',
  'org_billing_contacts_write',
  'org_billing_contacts_write',
  '(is_org_admin() OR is_platform_admin())'
);
DROP POLICY IF EXISTS org_billing_contacts_read ON public.organization_billing_contacts;

-- After the drop, recreate a SELECT-only equivalent so the predicate
-- remains documented at the SELECT layer (no FOR ALL on this table now).
CREATE POLICY org_billing_contacts_read
  ON public.organization_billing_contacts
  AS PERMISSIVE
  FOR SELECT
  USING (is_org_admin() OR is_platform_admin());

-- ----------------------------------------------------------------
-- Sanity-check: every affected table must still have at least
-- INSERT/UPDATE/DELETE permitting policies after the rewrite.
-- ----------------------------------------------------------------

DO $$
DECLARE
  tbl text;
  cmds char[];
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'analytics_monthly_metrics','currency_rates','department_presets',
    'permissions','plan_definitions','plan_entitlements',
    'platform_payment_settings','platform_settings','policy_templates',
    'pricing_tiers','role_permissions','subscription_addons',
    'subscription_plans','supported_locales','system_health_metrics',
    'system_notifications','organization_billing_contacts'
  ]
  LOOP
    SELECT array_agg(DISTINCT polcmd) INTO cmds
      FROM pg_policy
     WHERE polrelid = ('public.' || tbl)::regclass;

    IF NOT ('a' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost INSERT-permitting policy', tbl;
    END IF;
    IF NOT ('w' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost UPDATE-permitting policy', tbl;
    END IF;
    IF NOT ('d' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost DELETE-permitting policy', tbl;
    END IF;
    IF NOT ('r' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost SELECT-permitting policy', tbl;
    END IF;
  END LOOP;
END
$$;

COMMIT;

-- ─── 20260504290000_tighten_contract_overrides_and_tenant_feature_overrides.sql ───
-- Migration: drop over-permissive `_tenant_iso` policies that silently
-- override stricter per-command policies on platform-admin tables;
-- split `org_users_admin` FOR ALL into per-command for SELECT/{write}.
--
-- Same class of bug as the conversation_messages tighten (migration
-- 20260504220000): a permissive `_tenant_iso` (USING tenant OR
-- is_platform_admin) is OR'd with stricter per-command policies that
-- want to restrict writes to platform_admin only. The OR-combination
-- means tenant members can currently insert/update/delete platform
-- contract overrides and tenant feature overrides, which contradicts
-- the per-command policy intent.
--
-- Tables fixed:
--   contract_overrides         — admin-only writes intended; tenant
--                                members can read.
--   tenant_feature_overrides   — admin-only writes intended; tenant
--                                members can read their own tenant.
--   org_users                  — admin can do all; members can read
--                                themselves. Split admin FOR ALL to
--                                stop overlapping with member SELECT.
--
-- Effective access AFTER this migration:
--   contract_overrides:
--     SELECT: platform/super admin OR same-tenant user (via _select)
--     INSERT/UPDATE/DELETE: platform/super admin only (was: tenant
--                          members could too via _tenant_iso)
--   tenant_feature_overrides:
--     SELECT: platform admin OR same-tenant user
--     INSERT/UPDATE/DELETE: platform admin only (was: tenant members
--                          could too via _tenant_iso)
--   org_users:
--     SELECT: org admin / platform admin / self
--     INSERT/UPDATE/DELETE: org admin / platform admin only
--                          (semantics unchanged — just splits the
--                          policy attachment)
--
-- Backend uses Prisma over BYPASSRLS so direct API access remains
-- unaffected. CLAUDE.md rule #8 (three layers of tenant isolation)
-- requires the RLS layer to enforce the documented intent — this
-- closes that gap.

BEGIN;

-- contract_overrides: drop the over-broad FOR ALL policy.
DROP POLICY IF EXISTS contract_overrides_tenant_iso ON public.contract_overrides;

-- tenant_feature_overrides: drop the over-broad FOR ALL policy.
DROP POLICY IF EXISTS tenant_feature_overrides_tenant_iso ON public.tenant_feature_overrides;

-- org_users: split FOR ALL admin into per-command policies.
DROP POLICY IF EXISTS org_users_admin ON public.org_users;

CREATE POLICY org_users_admin_insert
  ON public.org_users
  AS PERMISSIVE
  FOR INSERT
  WITH CHECK (is_org_admin() OR is_platform_admin());

CREATE POLICY org_users_admin_update
  ON public.org_users
  AS PERMISSIVE
  FOR UPDATE
  USING (is_org_admin() OR is_platform_admin())
  WITH CHECK (is_org_admin() OR is_platform_admin());

CREATE POLICY org_users_admin_delete
  ON public.org_users
  AS PERMISSIVE
  FOR DELETE
  USING (is_org_admin() OR is_platform_admin());

-- Note: admin SELECT was previously implicit via FOR ALL. We add an
-- explicit `_admin_select` so org admins still see all rows in their
-- org (members would only see their own row through `_member`).
CREATE POLICY org_users_admin_select
  ON public.org_users
  AS PERMISSIVE
  FOR SELECT
  USING (is_org_admin() OR is_platform_admin());

-- Sanity check.
DO $$
DECLARE
  tbl text;
  cmds char[];
BEGIN
  FOREACH tbl IN ARRAY ARRAY['contract_overrides', 'tenant_feature_overrides', 'org_users']
  LOOP
    SELECT array_agg(DISTINCT polcmd) INTO cmds
      FROM pg_policy
     WHERE polrelid = ('public.' || tbl)::regclass;

    IF NOT ('a' = ANY(cmds) OR '*' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost INSERT-permitting policy', tbl;
    END IF;
    IF NOT ('w' = ANY(cmds) OR '*' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost UPDATE-permitting policy', tbl;
    END IF;
    IF NOT ('d' = ANY(cmds) OR '*' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost DELETE-permitting policy', tbl;
    END IF;
    IF NOT ('r' = ANY(cmds) OR '*' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost SELECT-permitting policy', tbl;
    END IF;
  END LOOP;
END
$$;

COMMIT;

-- ─── 20260504300000_use_auth_email_in_verification_codes_policies.sql ───
-- Migration: rewrite verification_codes _own policies to use the
-- canonical `(SELECT auth.email())` form.
--
-- The current predicate is:
--    identifier = (SELECT (auth.jwt() ->> 'email'::text))
--
-- That expression already evaluates auth.jwt() once per query (it sits
-- inside a scalar subquery), so the runtime characteristics are correct.
-- However the Supabase advisor's `auth_rls_initplan` heuristic still
-- flags it — it looks for the literal `auth.<function>` token outside
-- a `(SELECT auth.<function>())` shape and the cast / arrow operator
-- inside the SELECT confuses the regex.
--
-- Rewriting to `(SELECT auth.email())` produces an equivalent value
-- (auth.email() is Supabase's documented shorthand for
-- `auth.jwt() ->> 'email'`) AND matches the advisor's expected shape,
-- removing the three remaining `auth_rls_initplan` warnings on this
-- table.

BEGIN;

DROP POLICY IF EXISTS verification_codes_select_own ON public.verification_codes;
CREATE POLICY verification_codes_select_own
  ON public.verification_codes
  AS PERMISSIVE
  FOR SELECT
  USING (identifier = (SELECT auth.email()));

DROP POLICY IF EXISTS verification_codes_insert_own ON public.verification_codes;
CREATE POLICY verification_codes_insert_own
  ON public.verification_codes
  AS PERMISSIVE
  FOR INSERT
  WITH CHECK (identifier = (SELECT auth.email()));

DROP POLICY IF EXISTS verification_codes_delete_own ON public.verification_codes;
CREATE POLICY verification_codes_delete_own
  ON public.verification_codes
  AS PERMISSIVE
  FOR DELETE
  USING (identifier = (SELECT auth.email()));

COMMIT;

-- ─── 20260528000001_drop_legacy_school_id.sql ───
-- ============================================================================
-- Contract step (Q-3 step 7): drop legacy `school_id` columns from
-- profiles, user_invitations_v2, departments.
--
-- DRAFTED 2026-05-28, NOT YET APPLIED. Do not run until:
--   1. Backend deploy carrying the dual-write code is live on Render.
--      (Commits 57453761, 86d41339 are required — both already on main
--       but Render is suspended Q-1 so the deploy hasn't run.)
--   2. ≥ 48 hours of production traffic on the new code with zero
--      `school_id`-only reads in logs.
--   3. `scripts/check-supabase-advisor.mjs` baseline still passes.
--
-- This migration assumes the expand half (20260504170000) has applied and
-- backfilled `organization_id = school_id` on every row. Pre-flight asserts
-- that invariant before any DDL touches the columns.
--
-- After applying this migration, the Prisma schema must be patched in the
-- same backend deploy:
--   - `model profiles`         : remove `school_id` field, change
--                                 `organizations` relation to use
--                                 `organization_id`, drop `@@index([school_id])`.
--   - `model user_invitations_v2`: same.
--   - `model departments`       : remove `school_id` field
--                                 (no Prisma relation was declared).
-- See docs/LAUNCH_RUNBOOK.md §Q-3-step-7 for the exact diff + deploy order.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. Pre-flight: assert backfill is complete. Fail loudly if any row would
--    lose data by dropping school_id.
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  unbackfilled_profiles    int;
  unbackfilled_invites     int;
  unbackfilled_depts       int;
  divergent_profiles       int;
  divergent_invites        int;
  divergent_depts          int;
BEGIN
  -- Rows where school_id is set but organization_id is null = expand backfill missed them.
  SELECT count(*) INTO unbackfilled_profiles
    FROM public.profiles
   WHERE school_id IS NOT NULL AND organization_id IS NULL;

  SELECT count(*) INTO unbackfilled_invites
    FROM public.user_invitations_v2
   WHERE school_id IS NOT NULL AND organization_id IS NULL;

  SELECT count(*) INTO unbackfilled_depts
    FROM public.departments
   WHERE school_id IS NOT NULL AND organization_id IS NULL;

  -- Rows where both columns are set but disagree = post-expand write drift.
  -- (The dual-write code in commits 57453761/86d41339 keeps them in sync, but
  -- if it regressed at any point this catches it.)
  SELECT count(*) INTO divergent_profiles
    FROM public.profiles
   WHERE school_id IS NOT NULL
     AND organization_id IS NOT NULL
     AND school_id <> organization_id;

  SELECT count(*) INTO divergent_invites
    FROM public.user_invitations_v2
   WHERE school_id IS NOT NULL
     AND organization_id IS NOT NULL
     AND school_id <> organization_id;

  SELECT count(*) INTO divergent_depts
    FROM public.departments
   WHERE school_id IS NOT NULL
     AND organization_id IS NOT NULL
     AND school_id <> organization_id;

  IF unbackfilled_profiles > 0 OR unbackfilled_invites > 0 OR unbackfilled_depts > 0 THEN
    RAISE EXCEPTION
      'Backfill incomplete — refusing to drop school_id. Unbackfilled rows: profiles=%, user_invitations_v2=%, departments=%. Re-run 20260504170000 first.',
      unbackfilled_profiles, unbackfilled_invites, unbackfilled_depts;
  END IF;

  IF divergent_profiles > 0 OR divergent_invites > 0 OR divergent_depts > 0 THEN
    RAISE EXCEPTION
      'Divergent rows where school_id != organization_id — refusing to drop. profiles=%, user_invitations_v2=%, departments=%. Investigate dual-write drift.',
      divergent_profiles, divergent_invites, divergent_depts;
  END IF;

  RAISE NOTICE 'Pre-flight OK: backfill complete, no drift.';
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles
--    FK:    profiles_school_id_fkey (from baseline 20260117000000)
--    Index: idx_profiles_school
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_school_id_fkey;

DROP INDEX IF EXISTS public.idx_profiles_school;

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS school_id;

-- ----------------------------------------------------------------------------
-- 2. user_invitations_v2
--    FK:    user_invitations_v2_school_id_fkey
--    Index: idx_user_invitations_v2_school_id_fk
-- ----------------------------------------------------------------------------

ALTER TABLE public.user_invitations_v2
  DROP CONSTRAINT IF EXISTS user_invitations_v2_school_id_fkey;

DROP INDEX IF EXISTS public.idx_user_invitations_v2_school_id_fk;

ALTER TABLE public.user_invitations_v2
  DROP COLUMN IF EXISTS school_id;

-- ----------------------------------------------------------------------------
-- 3. departments
--    No FK ever existed on departments.school_id (confirmed via grep of
--    baseline migration). No index either. Just the column.
-- ----------------------------------------------------------------------------

ALTER TABLE public.departments
  DROP COLUMN IF EXISTS school_id;

-- ----------------------------------------------------------------------------
-- 4. Post-flight: confirm the columns are gone and the organization_id
--    columns are still intact with their FKs/indexes.
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  still_has_school_col int;
  missing_org_col      int;
BEGIN
  SELECT count(*) INTO still_has_school_col
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND column_name = 'school_id'
     AND table_name IN ('profiles', 'user_invitations_v2', 'departments');

  SELECT 3 - count(*) INTO missing_org_col
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND column_name = 'organization_id'
     AND table_name IN ('profiles', 'user_invitations_v2', 'departments');

  IF still_has_school_col > 0 THEN
    RAISE EXCEPTION 'school_id still exists on % table(s) after drop.', still_has_school_col;
  END IF;

  IF missing_org_col > 0 THEN
    RAISE EXCEPTION 'organization_id is missing on % table(s) — expand migration regressed.', missing_org_col;
  END IF;

  RAISE NOTICE 'Contract OK: 0 lingering school_id columns, 3/3 organization_id columns present.';
END;
$$;

COMMIT;

-- ─── 20260529000000_job_queue.sql ───
-- Migration: durable Postgres-backed job queue (Render→Vercel migration, Phase 2).
--
-- Replaces BullMQ/Redis with a single `public.job_queue` table that the backend
-- drains via `SELECT ... FOR UPDATE SKIP LOCKED`. The table is touched ONLY by
-- the backend's Prisma connection (BYPASSRLS service role); no client — web,
-- Flutter, or PostgREST — should ever read or write it.
--
-- RLS posture: ENABLE ROW LEVEL SECURITY with NO policies = deny-all. This is
-- the same internal-table pattern used for `_prisma_migrations` (see
-- 20260504190000_advisor_cleanup_*.sql) and keeps the Supabase advisor at
-- 0 ERROR (no `rls_disabled_in_public` finding) while granting end-users zero
-- access. Prisma bypasses RLS, so the drain worker is unaffected.

BEGIN;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.job_queue (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  queue        text        NOT NULL,   -- email | report | sms | import
  name         text        NOT NULL,   -- job name, e.g. 'send-email'
  payload      jsonb       NOT NULL,
  status       text        NOT NULL DEFAULT 'pending', -- pending | processing | completed | failed
  attempts     int         NOT NULL DEFAULT 0,
  max_attempts int         NOT NULL DEFAULT 3,
  run_after    timestamptz NOT NULL DEFAULT now(),
  locked_at    timestamptz,
  last_error   text,
  tenant_id    uuid,
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now(),
  CONSTRAINT job_queue_pkey PRIMARY KEY (id),
  CONSTRAINT job_queue_queue_check
    CHECK (queue IN ('email', 'report', 'sms', 'import')),
  CONSTRAINT job_queue_status_check
    CHECK (status IN ('pending', 'processing', 'completed', 'failed'))
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Drain hot path: WHERE status = 'pending' AND run_after <= now() ORDER BY run_after.
CREATE INDEX IF NOT EXISTS idx_job_queue_status_run_after
  ON public.job_queue (status, run_after);

-- Per-queue status counts for getQueueStatus / getAllQueueStatuses.
CREATE INDEX IF NOT EXISTS idx_job_queue_queue_status
  ON public.job_queue (queue, status);

-- ---------------------------------------------------------------------------
-- RLS: deny-all (no policies). Backend Prisma role bypasses RLS.
-- ---------------------------------------------------------------------------

ALTER TABLE public.job_queue ENABLE ROW LEVEL SECURITY;

COMMIT;

-- ─── 20260529010000_cache_rate_limit.sql ───
-- Migration: Postgres-native cache support tables (Render→Vercel migration, Phase 3).
--
-- Phase 3 moves best-effort caching to an in-process per-instance cache and
-- replaces the Redis-backed rate-limiter + request-idempotency store with
-- Postgres so they survive across serverless instances without ioredis:
--
--   * public.idempotency_keys — cross-instance request idempotency. A client
--     sends `X-Idempotency-Key: <uuid>` per logical mutation; the row stores the
--     captured response so a retry returns the same result within the 24h TTL.
--   * public.rate_limit       — fixed-window rate limiter. window_start is the
--     bucket = floor(epoch_seconds / window_seconds); count is incremented via an
--     atomic ON CONFLICT upsert by the backend.
--
-- Both tables are touched ONLY by the backend's Prisma connection (BYPASSRLS
-- service role); no client — web, Flutter, or PostgREST — should ever read or
-- write them.
--
-- RLS posture: ENABLE ROW LEVEL SECURITY with NO policies = deny-all. This is
-- the same internal-table pattern used for `public.job_queue` (see
-- 20260529000000_job_queue.sql) and `_prisma_migrations` (see
-- 20260504190000_advisor_cleanup_*.sql) and keeps the Supabase advisor at
-- 0 ERROR (no `rls_disabled_in_public` finding) while granting end-users zero
-- access. Prisma bypasses RLS, so the backend is unaffected.

BEGIN;

-- ---------------------------------------------------------------------------
-- idempotency_keys
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  key         text        NOT NULL,
  method      text        NOT NULL,
  path        text        NOT NULL,
  response    jsonb,
  status_code int,
  tenant_id   uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  CONSTRAINT idempotency_keys_pkey PRIMARY KEY (key)
);

-- Reaper hot path: DELETE FROM idempotency_keys WHERE expires_at < now().
CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires_at
  ON public.idempotency_keys (expires_at);

ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- rate_limit
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.rate_limit (
  identifier   text        NOT NULL,
  window_start bigint      NOT NULL,   -- floor(epoch_seconds / window_seconds)
  count        int         NOT NULL DEFAULT 0,
  expires_at   timestamptz NOT NULL,
  CONSTRAINT rate_limit_pkey PRIMARY KEY (identifier, window_start)
);

-- Reaper hot path: DELETE FROM rate_limit WHERE expires_at < now().
CREATE INDEX IF NOT EXISTS idx_rate_limit_expires_at
  ON public.rate_limit (expires_at);

ALTER TABLE public.rate_limit ENABLE ROW LEVEL SECURITY;

COMMIT;

-- ─── 20260529020000_notifications_realtime.sql ───
-- Migration: enable Supabase Realtime on public.notifications (Render→Vercel Phase 4).
--
-- Replaces the removed Redis pub/sub realtime path. On Vercel serverless the
-- backend cannot hold long-lived SSE/WebSocket connections, so realtime fan-out
-- is delegated to Supabase Realtime: clients subscribe to postgres_changes on
-- public.notifications (filtered by recipient_id) and receive new rows as the
-- backend inserts them. No backend pub/sub required.
--
-- Security: notifications already has RLS enabled with a SELECT policy
-- (recipient_id = auth.uid() OR tenant_id = get_user_tenant_id() OR
-- is_platform_admin()). Supabase Realtime enforces that same RLS for the
-- subscribing (authenticated) client, so a user only receives rows they may
-- read. Clients should still subscribe with a `recipient_id=eq.<uid>` filter
-- for a personal feed.
--
-- Idempotent: only adds the table if it is not already in the publication.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;

-- ─── 20260529030000_fix_signup_rpc_user_roles_school_id.sql ───
-- Fix: initialize_tenant_for_signup inserted into user_roles.school_id, a column
-- that no longer exists (user_roles uses organization_id now). school_id was
-- always NULL there, so the fix is to drop it from the column list. Without this,
-- school-admin signup fails ("column school_id does not exist") after creating
-- the tenant/org/profile. Applied to prod 2026-05-29.
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(p_user_id uuid, p_school_name text, p_country_code text, p_currency text, p_school_type text, p_full_name text, p_email text)
 RETURNS TABLE(tenant_id uuid, organization_id uuid, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_tenant_id UUID;
  v_org_id    UUID;
  v_slug      TEXT;
BEGIN
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot create tenant for another user';
  END IF;

  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email     = COALESCE(EXCLUDED.email,     public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, role)
    VALUES (p_user_id, v_tenant_id, 'admin');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$function$;

-- ─── 20260529040000_fix_group_signup_rpc_user_roles_school_id.sql ───
-- Same fix as initialize_tenant_for_signup, for the multi-academy-trust path:
-- drop the non-existent user_roles.school_id from the insert. Without this,
-- group/MAT signup fails after creating the tenant/org/profile. Applied to prod
-- 2026-05-29.
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(p_user_id uuid, p_org_name text, p_country_code text, p_currency text, p_full_name text, p_email text)
 RETURNS TABLE(tenant_id uuid, organization_id uuid, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_tenant_id UUID;
  v_org_id    UUID;
  v_slug      TEXT;
BEGIN
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot create tenant for another user';
  END IF;

  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email     = COALESCE(EXCLUDED.email,     public.profiles.email);

  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, role)
    VALUES (p_user_id, v_tenant_id, 'owner');
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$function$;

-- ─── 20260529194000_harden_signup_rpc_revoke_public_execute.sql ───
-- Security advisor 0028/0029: the signup SECURITY DEFINER functions were
-- executable by the anon AND authenticated roles via PostgREST /rest/v1/rpc/.
-- They are only ever invoked by the NestJS backend over its direct `postgres`
-- connection (the function OWNER) — the sole callers live in
-- backend/src/organization/organization-init.service.ts; no portal/edge client
-- calls them. Revoke EXECUTE from PUBLIC/anon/authenticated; the owner retains
-- EXECUTE via ownership, so signup keeps working while the public RPC surface is
-- closed. Re-running the security advisor after this shows 0 of these WARNs.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'create_tenant_for_signup',
        'create_profile_for_signup',
        'initialize_tenant_for_signup',
        'initialize_tenant_for_group_signup'
      )
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', r.sig);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM anon', r.sig);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated', r.sig);
  END LOOP;
END $$;

-- ─── 20260529194500_harden_login_attempts_insert_policy.sql ───
-- Security advisor 0024 (rls_policy_always_true): login_attempts_insert used
-- WITH CHECK (true), letting any PostgREST client (anon/authenticated) insert
-- spoofed login records. login_attempts rows are ONLY written by the backend
-- (security-lockout.service.ts / security-sessions.service.ts) via Prisma over
-- the `postgres` connection, which has rolbypassrls=true and therefore bypasses
-- RLS entirely. No client legitimately inserts. Lock client inserts to deny-all;
-- the backend keeps writing normally. Clears the advisor WARN.
DROP POLICY IF EXISTS "login_attempts_insert" ON public.login_attempts;
CREATE POLICY "login_attempts_insert" ON public.login_attempts
  FOR INSERT WITH CHECK (false);

-- ─── 20260529195000_mfa_backup_codes.sql ───
-- Migration: MFA recovery backup codes (security workstream).
--
-- Problem: security-mfa.controller.ts generated 10 backup codes on MFA enable
-- but NEVER persisted or verified them. Losing the authenticator app therefore
-- meant permanent account lockout. This table persists single-use, hashed
-- recovery codes so a user can recover MFA access without the authenticator.
--
-- The table is touched ONLY by the backend's Prisma connection (the `postgres`
-- role, rolbypassrls=true). No client — web, Flutter, or PostgREST — should ever
-- read or write it; the plaintext codes are returned to the user exactly once at
-- enable/regenerate time and only the SHA-256 hash is stored here.
--
-- RLS posture: ENABLE ROW LEVEL SECURITY with NO policies = deny-all to
-- anon/authenticated. This matches the internal-table pattern used by
-- public.job_queue (20260529000000_job_queue.sql) and public.rate_limit
-- (20260529010000_cache_rate_limit.sql) and keeps the Supabase advisor at
-- 0 ERROR (no `rls_disabled_in_public` finding) while granting end-users zero
-- direct access. Prisma bypasses RLS, so the backend read/write path is
-- unaffected.

BEGIN;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.mfa_backup_codes (
  id         uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL,
  tenant_id  uuid,
  code_hash  text        NOT NULL,
  used_at    timestamptz,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT mfa_backup_codes_pkey PRIMARY KEY (id),
  CONSTRAINT mfa_backup_codes_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Verify hot path: WHERE user_id = $1 AND used_at IS NULL. Partial index keeps
-- only the still-usable codes (typically <= 10 per user) in the index.
CREATE INDEX IF NOT EXISTS idx_mfa_backup_codes_user_active
  ON public.mfa_backup_codes (user_id)
  WHERE used_at IS NULL;

-- ---------------------------------------------------------------------------
-- RLS: deny-all (no policies). Backend Prisma role bypasses RLS.
-- ---------------------------------------------------------------------------

ALTER TABLE public.mfa_backup_codes ENABLE ROW LEVEL SECURITY;

COMMIT;

-- ─── 20260529195500_user_consents.sql ───
-- Migration: GDPR consent capture + versioning (user self-service workstream).
--
-- Problem: BrightPath captured no auditable record of a user accepting the
-- Privacy Policy / Terms of Service. profiles.consents (jsonb) existed but is a
-- single overwriteable blob — it cannot prove WHICH version a user accepted, WHEN
-- they accepted it, or that they later withdrew. GDPR Art. 7(1) requires the
-- controller to *demonstrate* consent, which means an append-only, versioned,
-- timestamped record per purpose.
--
-- Solution: a dedicated append-only public.user_consents table. Every accept and
-- every withdrawal is a NEW row (status is never mutated in place), so the full
-- consent history per (user, purpose) is preserved for audit. The application
-- reads "current" consent as the most-recent row per purpose.
--
-- The existing public.data_processing_consents table is mutated in place (it has
-- granted/revoked_at columns on a single row) and tracks marketing/analytics-style
-- processing consent — it has no `version` column and is not append-only, so it
-- cannot satisfy the policy-version-tracking requirement. user_consents is the
-- canonical source for Privacy Policy / Terms acceptance going forward.
--
-- RLS posture: this table IS client-facing. The portal writes a row directly via
-- the Supabase client at signup/onboarding and at withdrawal (an auth-adjacent
-- self-service flow, not a business-data flow). Policies restrict every row to its
-- owner: a user may SELECT and INSERT rows where user_id = auth.uid(). There is
-- deliberately NO UPDATE or DELETE policy — consent history is append-only and
-- immutable from the client. The backend's Prisma `postgres` role (rolbypassrls)
-- can still service-read everything for the gdpr-export-data edge function.

BEGIN;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.user_consents (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL,
  -- Nullable: consent is captured at SIGNUP, before a tenant exists for the
  -- very first owner. Backfilled / set on subsequent (post-tenant) consents.
  tenant_id   uuid,
  -- Machine key for the consent purpose, e.g. 'privacy_policy', 'terms_of_service'.
  purpose     text        NOT NULL,
  -- Document version the user acted on, e.g. '2026-05-29'. Lets us re-prompt when
  -- a policy changes and prove which text was agreed to.
  version     text        NOT NULL,
  -- true = accepted/granted, false = withdrawn. A withdrawal is a new row.
  accepted    boolean     NOT NULL DEFAULT true,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  -- Best-effort client IP for the audit trail (may be null; INET tolerates it).
  ip_address  inet,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_consents_pkey PRIMARY KEY (id),
  CONSTRAINT user_consents_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT user_consents_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Hot path: "latest consent per (user, purpose)" — ORDER BY accepted_at DESC.
CREATE INDEX IF NOT EXISTS idx_user_consents_user_purpose
  ON public.user_consents (user_id, purpose, accepted_at DESC);

-- Tenant-scoped audit / export queries.
CREATE INDEX IF NOT EXISTS idx_user_consents_tenant
  ON public.user_consents (tenant_id, accepted_at DESC);

-- ---------------------------------------------------------------------------
-- RLS: owner-scoped SELECT + INSERT only (append-only, no UPDATE/DELETE).
-- auth.uid() is wrapped in (SELECT ...) so it evaluates once per query, not
-- per row (matches 20260504250000_wrap_auth_calls_in_rls_policies.sql).
-- ---------------------------------------------------------------------------

ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_consents_select_own ON public.user_consents;
CREATE POLICY user_consents_select_own ON public.user_consents
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_consents_insert_own ON public.user_consents;
CREATE POLICY user_consents_insert_own ON public.user_consents
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

-- ---------------------------------------------------------------------------
-- Grants: PostgREST exposes the table to the authenticated role; RLS above
-- still confines each role to its own rows. No DELETE/UPDATE grant — the
-- table is append-only from clients.
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT ON public.user_consents TO authenticated;

COMMIT;

-- ─── 20260604130000_rls_helpers_stable.sql ───
-- =============================================================================
-- Mark RLS helper functions STABLE (planner perf at scale)
-- =============================================================================
-- get_user_tenant_id(), is_platform_admin(), is_org_admin() are SECURITY DEFINER
-- helpers used INSIDE RLS policy predicates across ~178 tenant tables, e.g.
--   USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
--
-- They were created without a volatility marker, so PostgreSQL treats them as
-- VOLATILE. A VOLATILE function in a row predicate cannot be hoisted, so the
-- planner re-evaluates the profiles / user_roles lookup FOR EVERY ROW scanned.
-- On a realtime/direct-Supabase-client query over a large table that turns a
-- single index lookup into O(rows) extra lookups against profiles/user_roles.
--
-- These helpers only READ within a single statement (and their result is
-- constant for the duration of a statement for a given auth.uid()), so STABLE
-- is correct: the planner evaluates them once (InitPlan) and reuses the result.
-- ALTER FUNCTION ... STABLE changes ONLY the volatility marker — the function
-- bodies, SECURITY DEFINER privilege, and search_path are untouched. Fully
-- reversible with ALTER FUNCTION ... VOLATILE.
--
-- Verify after apply: EXPLAIN a SELECT on an RLS-protected table and confirm
-- the helper appears in an InitPlan (once), not the per-row Filter; re-run the
-- Supabase advisor (auth_rls_initplan) — it should report 0 warnings for these.
-- =============================================================================

BEGIN;

ALTER FUNCTION public.get_user_tenant_id() STABLE;
ALTER FUNCTION public.is_platform_admin() STABLE;
ALTER FUNCTION public.is_org_admin() STABLE;

COMMIT;

-- ─── 20260604150000_normalize_invoice_status.sql ───
-- Normalize the invoice status vocabulary to a single canonical set and enforce
-- it with a CHECK constraint. The application contract lives in
-- backend/src/finance/invoice-status.ts (INVOICE_STATUSES + normalizeInvoiceStatus).
--
-- Why: the same logical state was spelled multiple ways — 'issued' (created by
-- fee generation) was missed by every outstanding/reconciliation query, and
-- 'partially_paid' (reconciliation) vs 'partial' (payments) each fell outside
-- the other's filters. Both are real bugs that hid unpaid invoices.

-- 1. Backfill legacy / alternate spellings to canonical.
UPDATE public.invoices SET status = 'partial'
  WHERE lower(status) IN ('partially_paid', 'partially-paid');
UPDATE public.invoices SET status = 'pending'
  WHERE lower(status) IN ('issued', 'sent', 'unpaid');
UPDATE public.invoices SET status = 'paid'
  WHERE lower(status) IN ('completed', 'complete', 'settled');
UPDATE public.invoices SET status = 'cancelled'
  WHERE lower(status) IN ('void', 'voided', 'canceled');
UPDATE public.invoices SET status = 'refunded'
  WHERE lower(status) = 'refund';
-- Canonicalize casing for anything already canonical-ish.
UPDATE public.invoices SET status = lower(status)
  WHERE status <> lower(status);

-- 2. Enforce the canonical vocabulary going forward (defense in depth, in
--    addition to the DTO @IsIn validation). A residual non-canonical value
--    fails the ADD (fail-closed) rather than being silently accepted.
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_status_check;
ALTER TABLE public.invoices
  ADD CONSTRAINT invoices_status_check
  CHECK (status IN (
    'draft', 'pending', 'partial', 'paid', 'overdue', 'cancelled', 'refunded'
  ));

-- ─── 20260604160000_drop_redundant_invoice_status_check.sql ───
-- Remove the legacy, redundant invoice status CHECK constraint.
--
-- `chk_invoices_status` allowed a broader vocabulary (incl. 'sent', 'void')
-- than the canonical `invoices_status_check` added in
-- 20260604150000_normalize_invoice_status.sql. Both CHECKs apply with AND, so
-- the effective allowed set is already the canonical 7 — the legacy constraint
-- is pure redundancy. The application normalizes 'sent' -> 'pending' and
-- 'void' -> 'cancelled' (backend/src/finance/invoice-status.ts), so those
-- spellings are never persisted. Keep the canonical constraint, drop the legacy.
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS chk_invoices_status;

-- ─── 20260604161000_fix_policy_templates_rls_tenant_bypass.sql ───
-- Close a cross-tenant read bypass on public.policy_templates.
--
-- `policy_templates_read` used USING (true) for SELECT to the public role.
-- Because RLS policies for the same command are OR'd together, that permissive
-- policy overrode the org-scoped `policy_templates_select` and let any caller
-- read EVERY organization's templates — a tenant-isolation bypass (also flagged
-- by the advisor as multiple_permissive_policies for SELECT).
--
-- Fix:
--   1. Drop the permissive read policy.
--   2. Recreate the org-scoped read so it also exposes system templates
--      (organization_id IS NULL), which are global by design — organization_id
--      is nullable. Net result: a caller sees only their own organizations'
--      templates plus shared system templates, and nothing else.
DROP POLICY IF EXISTS policy_templates_read ON public.policy_templates;

-- TO authenticated: policy_templates is internal configuration; there is no
-- reason for anonymous callers to read even system templates.
DROP POLICY IF EXISTS policy_templates_select ON public.policy_templates;
CREATE POLICY policy_templates_select ON public.policy_templates
  FOR SELECT
  TO authenticated
  USING (
    organization_id IS NULL
    OR organization_id IN (
      SELECT org_users.organization_id
      FROM org_users
      WHERE org_users.user_id = (SELECT auth.uid())
    )
  );

-- ─── 20260604170000_rls_org_scope_and_notification_reads.sql ───
-- ============================================================================
-- RLS hardening (audit 2026-06-04 findings #12, #13, #25)
--   #12 org_users: admin policies were gated ONLY by is_org_admin() (global) —
--       an admin of ANY org could read/write membership rows for EVERY org.
--   #13 organization_billing_contacts: read+write gated only by
--       (is_org_admin() OR is_platform_admin()) with no org scope — billing PII
--       exposed cross-tenant.
--   #25 notifications_select: allowed tenant_id = get_user_tenant_id(), letting
--       ANY tenant member read EVERY notification in the tenant.
--
-- RESIDUAL (accepted, tracked): is_org_admin() is global (admin-anywhere). The
-- write policies below scope to organization_id IN user_org_ids(), so the blast
-- radius shrinks from "every org" to "orgs the caller is a member of" — but a
-- user who is an admin in org A and a plain member of org B can still write B's
-- org_users/billing rows. Fully closing this needs an is_org_admin_of(uuid)
-- helper (future). This migration is a strict improvement over the prior global
-- hole, not a complete closure.
-- ============================================================================

-- Helper: the org ids the caller is an ACTIVE member of. SECURITY DEFINER so it
-- bypasses RLS on org_users (no recursion when used inside org_users' own
-- policies). search_path pinned (advisor hygiene).
CREATE OR REPLACE FUNCTION public.user_org_ids()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT organization_id
  FROM public.org_users
  WHERE user_id = (SELECT auth.uid()) AND status = 'active';
$$;
-- Policy-internal helper: not exposed over PostgREST. RLS evaluation uses the
-- definer's privilege regardless of the caller's EXECUTE grant, so revoking it
-- from anon/authenticated keeps every policy working while removing the
-- /rest/v1/rpc/user_org_ids attack surface (matches 20260504200000).
REVOKE ALL ON FUNCTION public.user_org_ids() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.user_org_ids() FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- #12 org_users — scope every admin policy to the caller's own organizations.
-- (org_users_member SELECT — "see your own memberships" — is left intact.)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS org_users_admin_select ON public.org_users;
CREATE POLICY org_users_admin_select ON public.org_users FOR SELECT
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_users_admin_insert ON public.org_users;
CREATE POLICY org_users_admin_insert ON public.org_users FOR INSERT
  WITH CHECK (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_users_admin_update ON public.org_users;
CREATE POLICY org_users_admin_update ON public.org_users FOR UPDATE
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  )
  WITH CHECK (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_users_admin_delete ON public.org_users;
CREATE POLICY org_users_admin_delete ON public.org_users FOR DELETE
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

-- ---------------------------------------------------------------------------
-- #13 organization_billing_contacts — scope read+write to the caller's orgs.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS org_billing_contacts_read ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_read ON public.organization_billing_contacts FOR SELECT
  USING (
    organization_id IN (SELECT public.user_org_ids())
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_billing_contacts_write_insert ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_write_insert ON public.organization_billing_contacts FOR INSERT
  WITH CHECK (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_billing_contacts_write_update ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_write_update ON public.organization_billing_contacts FOR UPDATE
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  )
  WITH CHECK (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_billing_contacts_write_delete ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_write_delete ON public.organization_billing_contacts FOR DELETE
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

-- ---------------------------------------------------------------------------
-- #25 notifications — reads are per-recipient (or platform admin) only.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications FOR SELECT
  USING (
    recipient_id = (SELECT auth.uid())
    OR is_platform_admin()
  );

-- ─── 20260604180000_rls_role_gate_sensitive_tables.sql ───
-- ============================================================================
-- Audit #14 (targeted): the most SENSITIVE tenant tables (payment-gateway
-- secrets, bank accounts, children's medical records) were readable/writable by
-- ANY tenant member — the blanket FOR ALL / per-command policies checked only
-- tenant membership, not role. Add an intra-tenant ROLE gate so a low-privileged
-- member (teacher/student/parent) cannot read/write them. Defense-in-depth:
-- clients use the NestJS backend (RolesGuard) for business data, but direct
-- Supabase access must also be role-gated.
--
-- Scope: the highest-sensitivity subset. The broader 178-table per-command
-- split remains a separate follow-up; tenant isolation already holds elsewhere.
-- ============================================================================

-- Helper: true iff the caller holds ANY of the given roles IN THEIR OWN TENANT.
-- SECURITY DEFINER so it bypasses RLS on user_roles; not PostgREST-exposed.
CREATE OR REPLACE FUNCTION public.user_has_role(p_roles text[])
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = (SELECT auth.uid())
      AND ur.tenant_id = public.get_user_tenant_id()
      AND lower(ur.role::text) = ANY (SELECT lower(r) FROM unnest(p_roles) AS r)
  );
$$;
REVOKE ALL ON FUNCTION public.user_has_role(text[]) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.user_has_role(text[]) FROM anon, authenticated;

-- Financial / integration-secret tables: admin/owner/finance roles only.
DO $mig$
DECLARE
  t text;
  fin text := $$ARRAY['owner','school_owner','org_admin','admin','school_admin','bursar','finance','university_bursar']$$;
  tbls text[] := ARRAY[
    'bank_accounts','payment_gateway_settings',
    'mpesa_settings','sms_settings','whatsapp_settings'
  ];
  p text;
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    -- drop every existing policy on the table (names vary: *_tenant_iso, *_select_tenant, ...)
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p, t);
    END LOOP;
    EXECUTE format($f$
      CREATE POLICY %1$s_role_select ON public.%1$I FOR SELECT
        USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin());
      CREATE POLICY %1$s_role_insert ON public.%1$I FOR INSERT
        WITH CHECK ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin());
      CREATE POLICY %1$s_role_update ON public.%1$I FOR UPDATE
        USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin())
        WITH CHECK ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin());
      CREATE POLICY %1$s_role_delete ON public.%1$I FOR DELETE
        USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%2$s)) OR public.is_platform_admin());
    $f$, t, fin);
  END LOOP;
END
$mig$;

-- Children's medical records: clinical + leadership roles only.
DO $mig$
DECLARE
  med text := $$ARRAY['owner','school_owner','org_admin','admin','school_admin','principal','deputy_principal','nurse','matron','counselor']$$;
  p text;
BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='student_medical_records' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.student_medical_records', p);
  END LOOP;
  EXECUTE format($f$
    CREATE POLICY student_medical_records_role_select ON public.student_medical_records FOR SELECT
      USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin());
    CREATE POLICY student_medical_records_role_insert ON public.student_medical_records FOR INSERT
      WITH CHECK ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin());
    CREATE POLICY student_medical_records_role_update ON public.student_medical_records FOR UPDATE
      USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin())
      WITH CHECK ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin());
    CREATE POLICY student_medical_records_role_delete ON public.student_medical_records FOR DELETE
      USING ((tenant_id = public.get_user_tenant_id() AND public.user_has_role(%1$s)) OR public.is_platform_admin());
  $f$, med);
END
$mig$;

-- ─── 20260604200000_clinic_visits_add_status.sql ───
-- Clinic visits: add an explicit disposition `status`.
--
-- The nurse "Log Clinic Visit" workflow tracks a 4-way disposition
-- (observation / discharged / admitted / referred) that the existing
-- columns can't represent unambiguously — `return_to_class` (bool) +
-- `referred_to` (text) cannot distinguish "observation" from "admitted"
-- (both keep the student out of class with no referral). A dedicated,
-- constrained `status` column captures it cleanly and round-trips to the UI.
--
-- Additive + safe: NOT NULL with a default, and the table is small/new.

ALTER TABLE public.clinic_visits
  ADD COLUMN IF NOT EXISTS status varchar(20) NOT NULL DEFAULT 'observation';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'clinic_visits_status_check'
  ) THEN
    ALTER TABLE public.clinic_visits
      ADD CONSTRAINT clinic_visits_status_check
      CHECK (status IN ('observation', 'discharged', 'admitted', 'referred'));
  END IF;
END $$;

COMMENT ON COLUMN public.clinic_visits.status IS
  'Visit disposition: observation | discharged | admitted | referred';

-- ─── 20260604210000_counseling_sessions_counselor_nullable.sql ───
-- Counseling sessions can be scheduled before a counselor is assigned, so
-- counselor_id must be nullable. The frontend already models it as
-- `counselor_id: string | null` and the "Schedule Session" form posts null.
-- Safe + additive: relaxing NOT NULL never invalidates existing rows.

ALTER TABLE public.counseling_sessions
  ALTER COLUMN counselor_id DROP NOT NULL;

-- ─── 20260604220000_create_welfare_records.sql ───
-- Student welfare records (counselor "Student Welfare" board). No table existed;
-- the frontend WelfareRecord type defines the shape. Tenant-scoped with the
-- same RLS pattern as the rest of the schema (get_user_tenant_id() OR
-- is_platform_admin(), FOR ALL).

CREATE TABLE IF NOT EXISTS public.welfare_records (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id  uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  category    varchar(30) NOT NULL,
  severity    varchar(20) NOT NULL DEFAULT 'low',
  description text NOT NULL DEFAULT '',
  status      varchar(20) NOT NULL DEFAULT 'open',
  -- Free-text label captured from the "Reported By" form field (a staff name,
  -- not necessarily a system user). Authoritative reporter provenance lives in
  -- the audit log (userId = JWT sub on CREATE).
  reported_by varchar(255),
  reported_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by varchar(255),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT welfare_records_category_check CHECK (category IN ('mental_health','family','financial','social','health','other')),
  CONSTRAINT welfare_records_severity_check CHECK (severity IN ('low','medium','high','critical')),
  CONSTRAINT welfare_records_status_check   CHECK (status IN ('open','monitoring','resolved','referred'))
);

ALTER TABLE public.welfare_records ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='welfare_records_tenant_iso' AND polrelid='public.welfare_records'::regclass) THEN
    CREATE POLICY welfare_records_tenant_iso ON public.welfare_records
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_welfare_records_tenant     ON public.welfare_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_welfare_records_student    ON public.welfare_records(student_id);
CREATE INDEX IF NOT EXISTS idx_welfare_records_status     ON public.welfare_records(status);
CREATE INDEX IF NOT EXISTS idx_welfare_records_created_at ON public.welfare_records(created_at DESC);

-- ─── 20260605120000_create_communication_role_permissions.sql ───
-- Per-(role, channel) communication permissions for the Communication Settings
-- dialog's "Role Permissions" matrix. The existing communication_permissions
-- table is per-USER with granular can_send_to_* flags — it cannot represent the
-- "role X can_send/can_broadcast on channel Y" model the portal configures, so
-- this is a distinct table. Tenant-scoped with the standard RLS pattern.

CREATE TABLE IF NOT EXISTS public.communication_role_permissions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  role              varchar(50) NOT NULL,
  channel           varchar(30) NOT NULL DEFAULT 'email',
  can_send          boolean NOT NULL DEFAULT false,
  can_broadcast     boolean NOT NULL DEFAULT false,
  requires_approval boolean NOT NULL DEFAULT false,
  daily_limit       integer,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT communication_role_permissions_unique UNIQUE (tenant_id, role, channel)
);

ALTER TABLE public.communication_role_permissions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy
    WHERE polname='communication_role_permissions_tenant_iso'
      AND polrelid='public.communication_role_permissions'::regclass
  ) THEN
    CREATE POLICY communication_role_permissions_tenant_iso
      ON public.communication_role_permissions
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_comm_role_perms_tenant ON public.communication_role_permissions(tenant_id);

-- ─── 20260607191553_user_roles_add_department_title.sql ───
-- Role-context fields: a user_role can carry an optional department + title
-- (e.g. "hod" role with department='Mathematics', title='Head of Department').
-- The roles-contexts endpoints (CreateRoleContextDto/UpdateRoleContextDto) and
-- the portal role-context UI expect these; they were previously referenced in
-- code but never existed in the table, breaking create/update at runtime and
-- the backend type-check build. Nullable + additive (no backfill needed).
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS department text;
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS title text;

-- ─── 20260607193000_inventory_items.sql ───
-- Inventory items (admin "/admin/inventory" board). The portal InventoryItem
-- type (apps/portal/src/lib/api/inventory.ts) defines the canonical shape.
-- Tenant-scoped with the same RLS pattern as the rest of the schema
-- (get_user_tenant_id() OR is_platform_admin(), FOR ALL). Served by the backend
-- /assets/inventory endpoints; tenant_id is resolved from the JWT, never trusted
-- from the client.
--
-- NOTE: a procurement-style inventory_items table pre-existed in the remote DB
-- (empty). This CREATE is a no-op there; the companion migration
-- 20260607193100_inventory_items_align_portal_contract.sql reconciles that
-- legacy table to the portal contract. On a fresh DB this block creates the
-- contract shape directly.

CREATE TABLE IF NOT EXISTS public.inventory_items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  item_name     text NOT NULL,
  item_code     text,
  category      text,
  quantity      integer NOT NULL DEFAULT 0,
  unit          text,
  unit_price    numeric,
  reorder_level integer,
  location      text,
  supplier      text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='inventory_items_tenant_iso' AND polrelid='public.inventory_items'::regclass) THEN
    CREATE POLICY inventory_items_tenant_iso ON public.inventory_items
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_inventory_items_tenant     ON public.inventory_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_inventory_items_created_at ON public.inventory_items(created_at DESC);

-- ─── 20260607193100_inventory_items_align_portal_contract.sql ───
-- The inventory_items table pre-existed in the remote DB with a different
-- (procurement-style) shape: organization_id/unit_of_measure/current_stock/
-- unit_cost/is_active, and NOT NULL item_code/category/unit_of_measure. It is
-- empty (0 rows), so we reconcile it to the portal InventoryItem contract
-- (apps/portal/src/lib/api/inventory.ts) non-destructively: add the contract
-- columns, backfill from the renamed legacy columns, and relax over-strict
-- NOT NULLs so a create with a minimal body (item_name + quantity) works.
-- Idempotent — safe to re-run and a no-op on a fresh DB created from the
-- companion 20260607193000_inventory_items.sql.

-- Contract columns the portal expects.
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS quantity   integer;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS unit       text;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS unit_price numeric;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS location   text;

-- Carry over any values from the legacy columns if they exist.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='inventory_items'
               AND column_name='current_stock') THEN
    UPDATE public.inventory_items SET quantity = COALESCE(quantity, current_stock::integer) WHERE quantity IS NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='inventory_items'
               AND column_name='unit_of_measure') THEN
    UPDATE public.inventory_items SET unit = COALESCE(unit, unit_of_measure) WHERE unit IS NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='inventory_items'
               AND column_name='unit_cost') THEN
    UPDATE public.inventory_items SET unit_price = COALESCE(unit_price, unit_cost) WHERE unit_price IS NULL;
  END IF;
END $$;

ALTER TABLE public.inventory_items ALTER COLUMN quantity SET DEFAULT 0;
UPDATE public.inventory_items SET quantity = 0 WHERE quantity IS NULL;
ALTER TABLE public.inventory_items ALTER COLUMN quantity SET NOT NULL;

-- Relax legacy NOT NULLs the portal treats as optional (guarded so this is a
-- no-op on a fresh DB where these legacy columns don't exist).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inventory_items' AND column_name='organization_id') THEN
    ALTER TABLE public.inventory_items ALTER COLUMN organization_id DROP NOT NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inventory_items' AND column_name='unit_of_measure') THEN
    ALTER TABLE public.inventory_items ALTER COLUMN unit_of_measure DROP NOT NULL;
  END IF;
END $$;

ALTER TABLE public.inventory_items ALTER COLUMN item_code     DROP NOT NULL;
ALTER TABLE public.inventory_items ALTER COLUMN category      DROP NOT NULL;
ALTER TABLE public.inventory_items ALTER COLUMN reorder_level DROP NOT NULL;
ALTER TABLE public.inventory_items ALTER COLUMN reorder_level DROP DEFAULT;

-- ─── 20260608120100_security_ops.sql ───
-- Security operations — patrol rounds for the campus security team (native app
-- field workflow; must work offline). Tenant-scoped with the standard RLS
-- pattern. Served by the backend /security-ops endpoints; tenant_id + officer_id
-- resolved from the JWT, never trusted from the client. Clients supply the id so
-- offline replay is an idempotent upsert.
--
-- NOTE: a richer `security_incidents` table already exists in the remote DB
-- (incident_type/title/description/location/occurred_at/reported_by/severity/
-- status/witnesses/persons_involved/action_taken/resolution/…), RLS-enabled with
-- a tenant policy — the security feature reuses it rather than redefining it.
-- This migration only adds the new patrol-rounds table.

CREATE TABLE IF NOT EXISTS public.security_rounds (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  officer_id    uuid,
  checkpoint    text NOT NULL,
  round_time    timestamptz NOT NULL DEFAULT now(),
  status        text NOT NULL DEFAULT 'clear',
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.security_rounds ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='security_rounds_tenant_iso' AND polrelid='public.security_rounds'::regclass) THEN
    CREATE POLICY security_rounds_tenant_iso ON public.security_rounds
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_security_rounds_tenant ON public.security_rounds(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_rounds_time   ON public.security_rounds(round_time DESC);

-- ─── 20260610184814_audit_indexes_clinic_soft_delete.sql ───
-- Audit findings BDB-11 + BDB-5 (owner-approved guarded-zone batch, 2026-06-10)
--
-- BDB-11: composite indexes under the three heaviest dashboard aggregations.
-- All additive; IF NOT EXISTS keeps the migration idempotent.
CREATE INDEX IF NOT EXISTS idx_attendance_entries_tenant_created
  ON public.attendance_entries (tenant_id, created_at);

CREATE INDEX IF NOT EXISTS idx_invoices_tenant_created
  ON public.invoices (tenant_id, created_at);

CREATE INDEX IF NOT EXISTS idx_conversation_messages_conv_created
  ON public.conversation_messages (conversation_id, created_at);

-- BDB-5: clinic_visits is a medical-records table and must soft-delete like
-- the other academic/medical models. Nullable column — no backfill needed;
-- reads filter "deleted_at IS NULL" (code sweep ships with this migration).
ALTER TABLE public.clinic_visits
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_clinic_visits_deleted_at
  ON public.clinic_visits (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- ─── 20260610190000_wave_d_content.sql ───
-- Wave D — Content subsystem.
--
-- Backing tables for BrightPath's content/learning-resources subsystem:
-- document management, grading rubrics, LMS assignment/submission attachments
-- and reminders, the shared resource library, per-student material progress,
-- and tertiary (university/TVET) exam staffing.
--
-- Every table is tenant-scoped (tenant_id -> public.tenants) and follows the
-- standard RLS pattern used across the schema:
--   FOR ALL USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
--   WITH CHECK (same). tenant_id is always resolved from the JWT, never trusted
-- from the client. Child/FK tables cascade from their parent.
--
-- Endpoints this migration unblocks:
--   * DELETE /documents/:id (+ the rest of the documents CRUD/folders/download set)
--   * DELETE /rubrics/:id (+ criteria/levels/scores)
--   * DELETE /assignments/files/:fileId
--   * DELETE /assignments/submissions/files/:fileId
--   * DELETE /assignments/reminders/:reminderId (+ reminder CRUD)
--   * POST   /library/resources/:resourceId/publish (+ GET/POST /library/resources)
--   * POST   /library/resources/permissions
--   * POST   /library/resources/:resourceId/usage
--   * POST   /lms/materials/:materialId/progress
--   * GET    /university/exams/invigilators
--   * POST   /tvet/competency-units/assign

-- ---------------------------------------------------------------------------
-- documents — tenant-scoped document records (whole CRUD set backed here).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.assignment_reminders (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  assignment_id    uuid NOT NULL,
  reminder_type    text,
  days_offset      integer,
  message_template text,
  is_enabled       boolean NOT NULL DEFAULT true,
  last_sent_at     timestamptz,
  deleted_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.assignment_reminders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='assignment_reminders_tenant_iso' AND polrelid='public.assignment_reminders'::regclass) THEN
    CREATE POLICY assignment_reminders_tenant_iso ON public.assignment_reminders
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_assignment_reminders_tenant     ON public.assignment_reminders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_assignment_reminders_assignment ON public.assignment_reminders(assignment_id);
CREATE INDEX IF NOT EXISTS idx_assignment_reminders_created_at ON public.assignment_reminders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assignment_reminders_deleted_at ON public.assignment_reminders(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- shared_resources — tenant-scoped shared library resource (parent).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.shared_resources (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id       uuid,
  organization_id uuid,
  resource_type   text,
  title           text NOT NULL,
  description     text,
  content         jsonb,
  file_paths      text[],
  tags            text[],
  is_published    boolean NOT NULL DEFAULT false,
  published_at    timestamptz,
  download_count  integer NOT NULL DEFAULT 0,
  created_by      uuid,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shared_resources ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='shared_resources_tenant_iso' AND polrelid='public.shared_resources'::regclass) THEN
    CREATE POLICY shared_resources_tenant_iso ON public.shared_resources
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_shared_resources_tenant       ON public.shared_resources(tenant_id);
CREATE INDEX IF NOT EXISTS idx_shared_resources_school       ON public.shared_resources(school_id);
CREATE INDEX IF NOT EXISTS idx_shared_resources_organization ON public.shared_resources(organization_id);
CREATE INDEX IF NOT EXISTS idx_shared_resources_created_by   ON public.shared_resources(created_by);
CREATE INDEX IF NOT EXISTS idx_shared_resources_created_at   ON public.shared_resources(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shared_resources_deleted_at   ON public.shared_resources(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- resource_permissions — access grants on a shared_resource (child).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.resource_usage_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL REFERENCES public.shared_resources(id) ON DELETE CASCADE,
  user_id     uuid,
  action      text,
  metadata    jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.resource_usage_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='resource_usage_logs_tenant_iso' AND polrelid='public.resource_usage_logs'::regclass) THEN
    CREATE POLICY resource_usage_logs_tenant_iso ON public.resource_usage_logs
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_resource_usage_logs_tenant     ON public.resource_usage_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_logs_resource   ON public.resource_usage_logs(resource_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_logs_user       ON public.resource_usage_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_logs_created_at ON public.resource_usage_logs(created_at DESC);

-- ---------------------------------------------------------------------------
-- material_progress — per-student learning progress against course_materials.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.material_progress (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  material_id        uuid NOT NULL,
  student_id         uuid NOT NULL,
  completed          boolean NOT NULL DEFAULT false,
  progress_percent   numeric,
  time_spent_seconds integer NOT NULL DEFAULT 0,
  last_accessed_at   timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (material_id, student_id)
);

ALTER TABLE public.material_progress ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='material_progress_tenant_iso' AND polrelid='public.material_progress'::regclass) THEN
    CREATE POLICY material_progress_tenant_iso ON public.material_progress
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_material_progress_tenant     ON public.material_progress(tenant_id);
CREATE INDEX IF NOT EXISTS idx_material_progress_material   ON public.material_progress(material_id);
CREATE INDEX IF NOT EXISTS idx_material_progress_student    ON public.material_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_material_progress_created_at ON public.material_progress(created_at DESC);

-- ---------------------------------------------------------------------------
-- university_exam_invigilators — tertiary-exam invigilator assignments.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tvet_unit_instructor_assignments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  competency_unit_id uuid NOT NULL,
  instructor_id      uuid NOT NULL,
  assigned_at        timestamptz NOT NULL DEFAULT now(),
  is_active          boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tvet_unit_instructor_assignments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tvet_unit_instructor_assignments_tenant_iso' AND polrelid='public.tvet_unit_instructor_assignments'::regclass) THEN
    CREATE POLICY tvet_unit_instructor_assignments_tenant_iso ON public.tvet_unit_instructor_assignments
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tvet_unit_instructor_assignments_tenant     ON public.tvet_unit_instructor_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tvet_unit_instructor_assignments_unit       ON public.tvet_unit_instructor_assignments(competency_unit_id);
CREATE INDEX IF NOT EXISTS idx_tvet_unit_instructor_assignments_instructor ON public.tvet_unit_instructor_assignments(instructor_id);
CREATE INDEX IF NOT EXISTS idx_tvet_unit_instructor_assignments_created_at ON public.tvet_unit_instructor_assignments(created_at DESC);

-- ─── 20260610190100_wave_d_billing.sql ───
-- Wave D — Billing subsystem.
--
-- Backs the platform/owner billing + subscription surfaces that currently 404:
--   * Plan upgrade requests  : POST /upgrade-requests, POST /owner/upgrade-requests/{id}/review
--   * Tenant usage history   : GET  /owner/usage/history
--   * Payment methods        : DELETE /organization/billing/payment-methods/{id},
--                              POST /organization/billing/payment-methods/{id}/set-default
--   * Custom-plan builder     : GET /feature-catalog, /parameter-catalog, /addon-catalog,
--                              /pricing-rules (global platform catalogs)
--   * Customer organizations : POST /organizations (owner billing org with currency/contacts)
--   * Core auto-enroll        : POST /students/:studentId/auto-enroll-core
--                              (subject_catalog + student_subject_enrollments)
--   * Bank-transfer billing   : GET /finance/bank-transfers,
--                              PATCH /finance/bank-transfers/:requestId/:action
--   * Payment audit log       : POST /finance/payment-events
--   * Currency reference data : GET /currency-rates
--
-- Tenant-scoped tables use the standard RLS pattern
-- ((tenant_id = get_user_tenant_id()) OR is_platform_admin(), FOR ALL).
-- Global catalog tables (plan_feature_catalog / plan_parameter_catalog /
-- plan_addon_catalog / plan_pricing_rules) carry NO tenant_id: platform admins
-- get full write access and any authenticated user gets read access.
-- tenant_id is always resolved from the JWT on the backend, never trusted from
-- the client. Fully idempotent / re-runnable.

-- ---------------------------------------------------------------------------
-- plan_upgrade_requests — tenant raises a plan-upgrade request; owner reviews.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_upgrade_requests (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid,
  requested_by          uuid,
  current_plan_id       uuid,
  requested_template_id uuid,
  reason                text,
  status                text NOT NULL DEFAULT 'pending',
  reviewed_by           uuid,
  reviewed_at           timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_upgrade_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_upgrade_requests_tenant_iso' AND polrelid='public.plan_upgrade_requests'::regclass) THEN
    CREATE POLICY plan_upgrade_requests_tenant_iso ON public.plan_upgrade_requests
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_tenant       ON public.plan_upgrade_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_organization ON public.plan_upgrade_requests(organization_id);
CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_requested_by ON public.plan_upgrade_requests(requested_by);
CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_status       ON public.plan_upgrade_requests(status);
CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_created_at   ON public.plan_upgrade_requests(created_at DESC);

-- ---------------------------------------------------------------------------
-- tenant_usage_snapshots — per-tenant historical usage time-series.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tenant_usage_snapshots (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  snapshot_date   date NOT NULL,
  active_students integer NOT NULL DEFAULT 0,
  active_staff    integer NOT NULL DEFAULT 0,
  storage_used_mb integer NOT NULL DEFAULT 0,
  api_calls       integer NOT NULL DEFAULT 0,
  sms_sent        integer NOT NULL DEFAULT 0,
  email_sent      integer NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_usage_snapshots ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tenant_usage_snapshots_tenant_iso' AND polrelid='public.tenant_usage_snapshots'::regclass) THEN
    CREATE POLICY tenant_usage_snapshots_tenant_iso ON public.tenant_usage_snapshots
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tenant_usage_snapshots_tenant        ON public.tenant_usage_snapshots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_usage_snapshots_snapshot_date ON public.tenant_usage_snapshots(snapshot_date DESC);
CREATE INDEX IF NOT EXISTS idx_tenant_usage_snapshots_created_at    ON public.tenant_usage_snapshots(created_at DESC);

-- ---------------------------------------------------------------------------
-- tenant_payment_methods — stored subscription payment methods (soft-delete).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tenant_payment_methods (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  type         text NOT NULL,
  is_default   boolean NOT NULL DEFAULT false,
  last_four    text,
  brand        text,
  expiry_month integer,
  expiry_year  integer,
  provider_ref text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz
);

ALTER TABLE public.tenant_payment_methods ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tenant_payment_methods_tenant_iso' AND polrelid='public.tenant_payment_methods'::regclass) THEN
    CREATE POLICY tenant_payment_methods_tenant_iso ON public.tenant_payment_methods
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tenant_payment_methods_tenant     ON public.tenant_payment_methods(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_payment_methods_is_default ON public.tenant_payment_methods(is_default);
CREATE INDEX IF NOT EXISTS idx_tenant_payment_methods_created_at ON public.tenant_payment_methods(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tenant_payment_methods_deleted_at ON public.tenant_payment_methods(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- plan_feature_catalog — GLOBAL custom-plan-builder feature options. No tenant.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_feature_catalog (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text,
  category    text,
  base_price  numeric(15,2),
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_feature_catalog ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_feature_catalog_admin' AND polrelid='public.plan_feature_catalog'::regclass) THEN
    CREATE POLICY plan_feature_catalog_admin ON public.plan_feature_catalog
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_feature_catalog_read_auth' AND polrelid='public.plan_feature_catalog'::regclass) THEN
    CREATE POLICY plan_feature_catalog_read_auth ON public.plan_feature_catalog
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_feature_catalog_category   ON public.plan_feature_catalog(category);
CREATE INDEX IF NOT EXISTS idx_plan_feature_catalog_is_active  ON public.plan_feature_catalog(is_active);
CREATE INDEX IF NOT EXISTS idx_plan_feature_catalog_created_at ON public.plan_feature_catalog(created_at DESC);

-- ---------------------------------------------------------------------------
-- plan_parameter_catalog — GLOBAL plan-builder numeric params (tiered pricing).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_parameter_catalog (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key           text NOT NULL UNIQUE,
  name          text NOT NULL,
  unit          text,
  pricing_tiers jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_parameter_catalog ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_parameter_catalog_admin' AND polrelid='public.plan_parameter_catalog'::regclass) THEN
    CREATE POLICY plan_parameter_catalog_admin ON public.plan_parameter_catalog
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_parameter_catalog_read_auth' AND polrelid='public.plan_parameter_catalog'::regclass) THEN
    CREATE POLICY plan_parameter_catalog_read_auth ON public.plan_parameter_catalog
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_parameter_catalog_is_active  ON public.plan_parameter_catalog(is_active);
CREATE INDEX IF NOT EXISTS idx_plan_parameter_catalog_created_at ON public.plan_parameter_catalog(created_at DESC);

-- ---------------------------------------------------------------------------
-- plan_addon_catalog — GLOBAL plan-builder addon options (flat price).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_addon_catalog (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text,
  price       numeric(15,2) NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_addon_catalog ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_addon_catalog_admin' AND polrelid='public.plan_addon_catalog'::regclass) THEN
    CREATE POLICY plan_addon_catalog_admin ON public.plan_addon_catalog
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_addon_catalog_read_auth' AND polrelid='public.plan_addon_catalog'::regclass) THEN
    CREATE POLICY plan_addon_catalog_read_auth ON public.plan_addon_catalog
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_addon_catalog_is_active  ON public.plan_addon_catalog(is_active);
CREATE INDEX IF NOT EXISTS idx_plan_addon_catalog_created_at ON public.plan_addon_catalog(created_at DESC);

-- ---------------------------------------------------------------------------
-- plan_pricing_rules — GLOBAL plan-builder pricing modifiers.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_pricing_rules (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_type  text NOT NULL,
  config     jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_pricing_rules ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_pricing_rules_admin' AND polrelid='public.plan_pricing_rules'::regclass) THEN
    CREATE POLICY plan_pricing_rules_admin ON public.plan_pricing_rules
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_pricing_rules_read_auth' AND polrelid='public.plan_pricing_rules'::regclass) THEN
    CREATE POLICY plan_pricing_rules_read_auth ON public.plan_pricing_rules
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_pricing_rules_rule_type  ON public.plan_pricing_rules(rule_type);
CREATE INDEX IF NOT EXISTS idx_plan_pricing_rules_is_active  ON public.plan_pricing_rules(is_active);
CREATE INDEX IF NOT EXISTS idx_plan_pricing_rules_created_at ON public.plan_pricing_rules(created_at DESC);

-- ---------------------------------------------------------------------------
-- owner_customer_organizations — owner-created customer org with billing fields.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.owner_customer_organizations (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name                  text NOT NULL,
  billing_contact_email text,
  billing_contact_phone text,
  currency              text NOT NULL DEFAULT 'KES',
  is_active             boolean NOT NULL DEFAULT true,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.owner_customer_organizations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='owner_customer_organizations_tenant_iso' AND polrelid='public.owner_customer_organizations'::regclass) THEN
    CREATE POLICY owner_customer_organizations_tenant_iso ON public.owner_customer_organizations
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_owner_customer_organizations_tenant     ON public.owner_customer_organizations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_owner_customer_organizations_is_active  ON public.owner_customer_organizations(is_active);
CREATE INDEX IF NOT EXISTS idx_owner_customer_organizations_created_at ON public.owner_customer_organizations(created_at DESC);

-- ---------------------------------------------------------------------------
-- subject_catalog — tenant subject definitions with core/optional grouping.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.subject_catalog (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  subject_code      text NOT NULL,
  name              text NOT NULL,
  is_core           boolean NOT NULL DEFAULT false,
  optional_group_id uuid,
  applicable_levels text[],
  weighting         numeric,
  credits           integer,
  department_id     uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subject_catalog ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='subject_catalog_tenant_iso' AND polrelid='public.subject_catalog'::regclass) THEN
    CREATE POLICY subject_catalog_tenant_iso ON public.subject_catalog
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_subject_catalog_tenant            ON public.subject_catalog(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_subject_code      ON public.subject_catalog(subject_code);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_is_core           ON public.subject_catalog(is_core);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_optional_group_id ON public.subject_catalog(optional_group_id);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_department_id     ON public.subject_catalog(department_id);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_created_at        ON public.subject_catalog(created_at DESC);

-- ---------------------------------------------------------------------------
-- student_subject_enrollments — per-student subject enrollment (soft-delete).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.student_subject_enrollments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id   uuid NOT NULL,
  subject_code text NOT NULL,
  enrolled_at  timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  locked       boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz
);

ALTER TABLE public.student_subject_enrollments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='student_subject_enrollments_tenant_iso' AND polrelid='public.student_subject_enrollments'::regclass) THEN
    CREATE POLICY student_subject_enrollments_tenant_iso ON public.student_subject_enrollments
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_tenant       ON public.student_subject_enrollments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_student_id   ON public.student_subject_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_subject_code ON public.student_subject_enrollments(subject_code);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_created_at   ON public.student_subject_enrollments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_deleted_at   ON public.student_subject_enrollments(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- bank_transfer_requests — tenant subscription bank-transfer requests (soft-delete).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.payment_events (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payment_type   text NOT NULL,
  payment_method text NOT NULL,
  amount         numeric(15,2) NOT NULL,
  currency       text NOT NULL,
  status         text NOT NULL,
  transaction_id text,
  description    text,
  created_by     uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);

ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='payment_events_tenant_iso' AND polrelid='public.payment_events'::regclass) THEN
    CREATE POLICY payment_events_tenant_iso ON public.payment_events
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_payment_events_tenant         ON public.payment_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_status         ON public.payment_events(status);
CREATE INDEX IF NOT EXISTS idx_payment_events_transaction_id ON public.payment_events(transaction_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_created_by     ON public.payment_events(created_by);
CREATE INDEX IF NOT EXISTS idx_payment_events_created_at     ON public.payment_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_events_deleted_at     ON public.payment_events(deleted_at) WHERE deleted_at IS NOT NULL;

-- ─── 20260610190200_wave_d_university.sql ───
-- Wave D — University / Tertiary exams subsystem
--
-- Backs the higher-ed (university + TVET + senior-secondary exam analytics)
-- delivery surface. These tables are distinct from the K-12 exam models
-- (exam_sessions / exam_timetable_entries / invigilator_assignments) which are
-- session+subject scoped; the tertiary flow is semester/period scoped with its
-- own venues, registrations, timetable and invigilator roster.
--
-- Every table is tenant-scoped with the canonical RLS pattern
-- (tenant_id = get_user_tenant_id() OR is_platform_admin(), FOR ALL).
-- tenant_id is always resolved from the JWT on the backend, never trusted from
-- the client. Fully idempotent / re-runnable.
--
-- Endpoints unblocked:
--   POST   /university/exams/periods
--   GET    /university/exams/registrations
--   POST   /university/exams/registrations
--   POST   /university/exams/timetable
--   GET    /university/exams/venues
--   POST   /university/exams/venues
--   POST   /university/exams/invigilators
--   POST   /exams/practice-tests/results
--   POST   /exams/timetable/slots
--   PATCH  /exams/timetable/slots/:slotId
--   DELETE /exams/timetable/slots/:slotId
--   GET    /analytics/kcse/:year
--
-- FK note: the spec names term_id->academic_terms, but the live schema's
-- term table is public.terms (no academic_terms relation exists). To keep the
-- migration applyable we keep term_id as an indexed uuid column without a
-- dangling FK rather than reference a non-existent table.

-- ---------------------------------------------------------------------------
-- 1. university_exam_venues  (parent: referenced by timetable + invigilators)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_venues (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  venue_name  text NOT NULL,
  capacity    integer,
  location    text,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_venues ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_venues_tenant_iso' AND polrelid='public.university_exam_venues'::regclass) THEN
    CREATE POLICY university_exam_venues_tenant_iso ON public.university_exam_venues
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_venues_tenant     ON public.university_exam_venues(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_venues_is_active  ON public.university_exam_venues(is_active);
CREATE INDEX IF NOT EXISTS idx_university_exam_venues_created_at ON public.university_exam_venues(created_at DESC);

-- ---------------------------------------------------------------------------
-- 2. university_exam_periods  (parent: referenced by registrations + timetable)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_periods (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  semester_id uuid REFERENCES public.semesters(id) ON DELETE CASCADE,
  name        text NOT NULL,
  start_date  date,
  end_date    date,
  status      text NOT NULL DEFAULT 'planned',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_periods ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_periods_tenant_iso' AND polrelid='public.university_exam_periods'::regclass) THEN
    CREATE POLICY university_exam_periods_tenant_iso ON public.university_exam_periods
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_periods_tenant      ON public.university_exam_periods(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_periods_semester_id ON public.university_exam_periods(semester_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_periods_status      ON public.university_exam_periods(status);
CREATE INDEX IF NOT EXISTS idx_university_exam_periods_created_at  ON public.university_exam_periods(created_at DESC);

-- ---------------------------------------------------------------------------
-- 3. university_exam_registrations  (child of university_exam_periods)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_registrations (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  exam_period_id         uuid REFERENCES public.university_exam_periods(id) ON DELETE CASCADE,
  student_id             uuid REFERENCES public.students(id) ON DELETE CASCADE,
  course_registration_id uuid,
  status                 text NOT NULL DEFAULT 'registered',
  registered_at          timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_registrations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_registrations_tenant_iso' AND polrelid='public.university_exam_registrations'::regclass) THEN
    CREATE POLICY university_exam_registrations_tenant_iso ON public.university_exam_registrations
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_tenant         ON public.university_exam_registrations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_exam_period_id ON public.university_exam_registrations(exam_period_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_student_id     ON public.university_exam_registrations(student_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_course_reg_id  ON public.university_exam_registrations(course_registration_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_status         ON public.university_exam_registrations(status);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_created_at     ON public.university_exam_registrations(created_at DESC);

-- ---------------------------------------------------------------------------
-- 4. university_exam_timetable  (child of periods + venues + course_offerings)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_timetable (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  exam_period_id    uuid REFERENCES public.university_exam_periods(id) ON DELETE CASCADE,
  course_offering_id uuid REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  exam_venue_id     uuid REFERENCES public.university_exam_venues(id) ON DELETE SET NULL,
  exam_date         date,
  start_time        time,
  end_time          time,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_timetable ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_timetable_tenant_iso' AND polrelid='public.university_exam_timetable'::regclass) THEN
    CREATE POLICY university_exam_timetable_tenant_iso ON public.university_exam_timetable
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_tenant             ON public.university_exam_timetable(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_exam_period_id     ON public.university_exam_timetable(exam_period_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_course_offering_id ON public.university_exam_timetable(course_offering_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_exam_venue_id      ON public.university_exam_timetable(exam_venue_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_exam_date          ON public.university_exam_timetable(exam_date);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_created_at         ON public.university_exam_timetable(created_at DESC);

-- ---------------------------------------------------------------------------
-- 5. university_exam_invigilators  (child of timetable + venues + staff)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_invigilators (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  tertiary_exam_timetable_id  uuid REFERENCES public.university_exam_timetable(id) ON DELETE CASCADE,
  staff_id                    uuid REFERENCES public.staff(id) ON DELETE CASCADE,
  exam_venue_id               uuid REFERENCES public.university_exam_venues(id) ON DELETE SET NULL,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_invigilators ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_invigilators_tenant_iso' AND polrelid='public.university_exam_invigilators'::regclass) THEN
    CREATE POLICY university_exam_invigilators_tenant_iso ON public.university_exam_invigilators
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_tenant        ON public.university_exam_invigilators(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_timetable_id  ON public.university_exam_invigilators(tertiary_exam_timetable_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_staff_id      ON public.university_exam_invigilators(staff_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_exam_venue_id ON public.university_exam_invigilators(exam_venue_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_created_at    ON public.university_exam_invigilators(created_at DESC);

-- ---------------------------------------------------------------------------
-- 6. practice_test_results  (child of students)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.practice_test_results (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  exam_type           text NOT NULL,
  student_id          uuid REFERENCES public.students(id) ON DELETE CASCADE,
  module_id           uuid,
  score               numeric(5,2),
  time_spent_minutes  integer,
  submitted_at        timestamptz NOT NULL DEFAULT now(),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.practice_test_results ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='practice_test_results_tenant_iso' AND polrelid='public.practice_test_results'::regclass) THEN
    CREATE POLICY practice_test_results_tenant_iso ON public.practice_test_results
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_practice_test_results_tenant       ON public.practice_test_results(tenant_id);
CREATE INDEX IF NOT EXISTS idx_practice_test_results_student_id   ON public.practice_test_results(student_id);
CREATE INDEX IF NOT EXISTS idx_practice_test_results_module_id    ON public.practice_test_results(module_id);
CREATE INDEX IF NOT EXISTS idx_practice_test_results_exam_type    ON public.practice_test_results(exam_type);
CREATE INDEX IF NOT EXISTS idx_practice_test_results_created_at   ON public.practice_test_results(created_at DESC);

-- ---------------------------------------------------------------------------
-- 7. exam_timetable_slots  (term/course scoped; soft-delete-aware)
--    term_id references the live public.terms table (spec said academic_terms,
--    which does not exist) — kept as an indexed uuid without a dangling FK.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.exam_timetable_slots (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  term_id         uuid,
  course_id       uuid REFERENCES public.courses(id) ON DELETE CASCADE,
  exam_date       date,
  start_time      time,
  end_time        time,
  venue           text,
  invigilator_id  uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.exam_timetable_slots ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='exam_timetable_slots_tenant_iso' AND polrelid='public.exam_timetable_slots'::regclass) THEN
    CREATE POLICY exam_timetable_slots_tenant_iso ON public.exam_timetable_slots
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_tenant         ON public.exam_timetable_slots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_term_id        ON public.exam_timetable_slots(term_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_course_id      ON public.exam_timetable_slots(course_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_invigilator_id ON public.exam_timetable_slots(invigilator_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_exam_date      ON public.exam_timetable_slots(exam_date);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_created_at     ON public.exam_timetable_slots(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_deleted_at     ON public.exam_timetable_slots(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 8. kcse_results  (Kenya senior-secondary exam analytics; child of students)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.kcse_results (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  year        integer NOT NULL,
  student_id  uuid REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id  uuid,
  mean_score  numeric,
  grade       text,
  points      integer,
  stream      text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kcse_results ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='kcse_results_tenant_iso' AND polrelid='public.kcse_results'::regclass) THEN
    CREATE POLICY kcse_results_tenant_iso ON public.kcse_results
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_kcse_results_tenant     ON public.kcse_results(tenant_id);
CREATE INDEX IF NOT EXISTS idx_kcse_results_year       ON public.kcse_results(year);
CREATE INDEX IF NOT EXISTS idx_kcse_results_student_id ON public.kcse_results(student_id);
CREATE INDEX IF NOT EXISTS idx_kcse_results_subject_id ON public.kcse_results(subject_id);
CREATE INDEX IF NOT EXISTS idx_kcse_results_created_at ON public.kcse_results(created_at DESC);

-- ─── 20260610190300_wave_d_workflows.sql ───
-- Wave D — Workflows subsystem
-- ---------------------------------------------------------------------------
-- Backs the cross-surface "workflows" feature cluster: pre-tenant signup
-- resumption, report-card email delivery logging, and the communication
-- automation-workflow engine (workflows + their execution history).
--
-- Unblocks the following endpoints (all currently 404 / no backing table):
--   POST /auth/signup-intents/send-resume   (+ GET-by-token / GET-by-email)
--       -> signup_intents
--   POST /notifications/send-report-card    -> report_card_email_log
--   POST /communication/workflows/:id/toggle
--   DELETE /communication/workflows/:id
--   (+ list/create/update siblings)          -> automation_workflows,
--                                               workflow_executions
--
-- RLS mirrors the rest of the schema: tenant-scoped tables use
-- (tenant_id = get_user_tenant_id()) OR is_platform_admin() FOR ALL.
-- signup_intents is a PRE-TENANT public flow with no tenant_id, so it uses the
-- platform-admin + authenticated-read pattern (the backend resolves intents by
-- unique token/email before any tenant context exists). Fully idempotent.

-- ===========================================================================
-- 1. signup_intents — pre-tenant signup resumption (NO tenant_id)
-- ===========================================================================

CREATE TABLE IF NOT EXISTS public.signup_intents (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL UNIQUE,
  full_name   text NOT NULL,
  choice      text NOT NULL,
  token       text NOT NULL UNIQUE,
  status      text NOT NULL DEFAULT 'pending',
  expires_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.signup_intents ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='signup_intents_admin' AND polrelid='public.signup_intents'::regclass) THEN
    CREATE POLICY signup_intents_admin ON public.signup_intents
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='signup_intents_read_auth' AND polrelid='public.signup_intents'::regclass) THEN
    CREATE POLICY signup_intents_read_auth ON public.signup_intents
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_signup_intents_token      ON public.signup_intents(token);
CREATE INDEX IF NOT EXISTS idx_signup_intents_email      ON public.signup_intents(email);
CREATE INDEX IF NOT EXISTS idx_signup_intents_status     ON public.signup_intents(status);
CREATE INDEX IF NOT EXISTS idx_signup_intents_created_at ON public.signup_intents(created_at DESC);

-- ===========================================================================
-- 2. report_card_email_log — report-card email delivery log (tenant-scoped)
-- ===========================================================================

CREATE TABLE IF NOT EXISTS public.report_card_email_log (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id      uuid NOT NULL,
  term_id         uuid NOT NULL,
  recipient_email text NOT NULL,
  recipient_name  text NOT NULL,
  status          text NOT NULL DEFAULT 'queued',
  error           text,
  sent_by         uuid,
  sent_at         timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.report_card_email_log ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='report_card_email_log_tenant_iso' AND polrelid='public.report_card_email_log'::regclass) THEN
    CREATE POLICY report_card_email_log_tenant_iso ON public.report_card_email_log
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_report_card_email_log_tenant     ON public.report_card_email_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_student    ON public.report_card_email_log(student_id);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_term       ON public.report_card_email_log(term_id);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_sent_by    ON public.report_card_email_log(sent_by);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_status     ON public.report_card_email_log(status);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_created_at ON public.report_card_email_log(created_at DESC);

-- ─── 20260610190400_wave_d_misc.sql ───
-- Wave D — "misc" subsystem backing tables.
--
-- This additive migration creates the tenant-scoped tables that back a cluster of
-- otherwise-404 portal/backend endpoints spanning imports, TVET equipment,
-- calendar RSVP/reminders, academic enrollment history, guardian verification,
-- bulk enrollment jobs, admin allowlists, security ops, messaging consent, SMS
-- templates, saved report templates, predictive-risk alerts and fee households.
--
-- Every table mirrors the project RLS pattern from
-- 20260607193000_inventory_items.sql: tenant_id NOT NULL → tenants(id), RLS
-- enabled, a single FOR ALL policy keyed on
-- (tenant_id = get_user_tenant_id()) OR is_platform_admin(), and indexes on
-- tenant_id plus every FK / lookup / created_at column. tenant_id is always
-- resolved from the JWT on the backend, never trusted from the client.
--
-- Endpoints unblocked (one per backing table):
--   course_units                    POST /imports/course-units
--   tvet_equipment                  GET  /tvet/equipment
--   tvet_equipment_maintenance      POST /tvet/equipment/:equipmentId/maintenance
--   event_attendees                 POST/GET /calendar/events/:eventId/attendees,
--                                   PATCH /events/attendees/:attendeeId
--   event_reminders                 POST /events/:eventId/reminders,
--                                   DELETE /events/reminders/:reminderId
--   enrollment_history              POST /academic/enrollment/{transfer,repeat,exit}
--   parent_verifications            POST /guardians/verify (+ otp send/validate)
--   batch_operations                GET/POST /enrollments/batch-operations,
--                                   POST /enrollments/batch-operations/:id/cancel
--   email_whitelist                 GET/POST/DELETE /admin/email-whitelist[/:id]
--   contract_overrides              GET/POST/PATCH/DELETE /admin/contract-overrides
--   security_error_logs             GET/POST /security/error-logs,
--                                   POST /security/error-logs/:errorId/resolve
--   ip_whitelist                    GET/POST/DELETE /security/ip-whitelist[/:id]
--   user_phone_verifications        POST /auth/otp/mark-phone-verified
--   message_opt_ins                 POST /messages/opt-ins/:userId
--   sms_templates                   GET/POST/PATCH/DELETE /sms/templates[/:id]
--   report_templates                GET/POST/PATCH/DELETE /reports/templates[/:id]
--   risk_alerts                     POST /analytics/risk/alerts/:id/{acknowledge,resolve,dismiss}
--   household_students              POST /finance/households/:householdId/students
--   message_recipients (ALTER)      POST /communication/messages/:id/archive

-- ============================================================================
-- course_units — bulk-imported general course units (resolve course by code)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.course_units (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  course_id    uuid NOT NULL,
  unit_code    text NOT NULL,
  unit_name    text NOT NULL,
  credits      integer,
  description  text,
  order_number integer,
  deleted_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.course_units ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='course_units_tenant_iso' AND polrelid='public.course_units'::regclass) THEN
    CREATE POLICY course_units_tenant_iso ON public.course_units
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_course_units_tenant     ON public.course_units(tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_units_course     ON public.course_units(course_id);
CREATE INDEX IF NOT EXISTS idx_course_units_created_at ON public.course_units(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_units_deleted_at ON public.course_units(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- tvet_equipment — TVET workshop equipment register (parent)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tvet_equipment (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  workshop_id uuid,
  name        text NOT NULL,
  asset_code  text NOT NULL,
  status      text NOT NULL DEFAULT 'operational',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tvet_equipment ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tvet_equipment_tenant_iso' AND polrelid='public.tvet_equipment'::regclass) THEN
    CREATE POLICY tvet_equipment_tenant_iso ON public.tvet_equipment
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tvet_equipment_tenant     ON public.tvet_equipment(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tvet_equipment_workshop   ON public.tvet_equipment(workshop_id);
CREATE INDEX IF NOT EXISTS idx_tvet_equipment_status     ON public.tvet_equipment(status);
CREATE INDEX IF NOT EXISTS idx_tvet_equipment_created_at ON public.tvet_equipment(created_at DESC);

-- ============================================================================
-- tvet_equipment_maintenance — maintenance events (child → tvet_equipment)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tvet_equipment_maintenance (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  equipment_id uuid NOT NULL REFERENCES public.tvet_equipment(id) ON DELETE CASCADE,
  notes        text NOT NULL,
  performed_at timestamptz NOT NULL DEFAULT now(),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tvet_equipment_maintenance ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tvet_equipment_maintenance_tenant_iso' AND polrelid='public.tvet_equipment_maintenance'::regclass) THEN
    CREATE POLICY tvet_equipment_maintenance_tenant_iso ON public.tvet_equipment_maintenance
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tvet_equip_maint_tenant     ON public.tvet_equipment_maintenance(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tvet_equip_maint_equipment  ON public.tvet_equipment_maintenance(equipment_id);
CREATE INDEX IF NOT EXISTS idx_tvet_equip_maint_created_at ON public.tvet_equipment_maintenance(created_at DESC);

-- ============================================================================
-- event_attendees — RSVP/attendance roster per calendar_event
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.event_attendees (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_id        uuid NOT NULL,
  user_id         uuid,
  attendee_type   text NOT NULL,
  response_status text,
  attended        boolean NOT NULL DEFAULT false,
  responded_at    timestamptz,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.event_attendees ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='event_attendees_tenant_iso' AND polrelid='public.event_attendees'::regclass) THEN
    CREATE POLICY event_attendees_tenant_iso ON public.event_attendees
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_event_attendees_tenant     ON public.event_attendees(tenant_id);
CREATE INDEX IF NOT EXISTS idx_event_attendees_event      ON public.event_attendees(event_id);
CREATE INDEX IF NOT EXISTS idx_event_attendees_user       ON public.event_attendees(user_id);
CREATE INDEX IF NOT EXISTS idx_event_attendees_created_at ON public.event_attendees(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_attendees_deleted_at ON public.event_attendees(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- event_reminders — per-event reminders
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.event_reminders (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_id   uuid NOT NULL,
  remind_at  timestamptz NOT NULL,
  channel    text NOT NULL,
  sent       boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.event_reminders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='event_reminders_tenant_iso' AND polrelid='public.event_reminders'::regclass) THEN
    CREATE POLICY event_reminders_tenant_iso ON public.event_reminders
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_event_reminders_tenant     ON public.event_reminders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_event_reminders_event      ON public.event_reminders(event_id);
CREATE INDEX IF NOT EXISTS idx_event_reminders_created_at ON public.event_reminders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_reminders_deleted_at ON public.event_reminders(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- enrollment_history — class-placement history (transfer/repeat/exit)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.enrollment_history (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id             uuid NOT NULL,
  class_id               uuid NOT NULL,
  enrolled_at            timestamptz NOT NULL,
  exited_at              timestamptz,
  is_repeat              boolean NOT NULL DEFAULT false,
  is_transfer            boolean NOT NULL DEFAULT false,
  exit_reason            text,
  transfer_from_class_id uuid,
  house                  text,
  deleted_at             timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.enrollment_history ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='enrollment_history_tenant_iso' AND polrelid='public.enrollment_history'::regclass) THEN
    CREATE POLICY enrollment_history_tenant_iso ON public.enrollment_history
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_enrollment_history_tenant     ON public.enrollment_history(tenant_id);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_student    ON public.enrollment_history(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_class      ON public.enrollment_history(class_id);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_created_at ON public.enrollment_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_deleted_at ON public.enrollment_history(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- parent_verifications — guardian↔student OTP verification
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.security_error_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id     uuid,
  error_type  text NOT NULL,
  severity    text NOT NULL,
  message     text NOT NULL,
  stack_trace text,
  context     jsonb NOT NULL DEFAULT '{}'::jsonb,
  resolved    boolean NOT NULL DEFAULT false,
  resolved_at timestamptz,
  resolved_by uuid,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.security_error_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='security_error_logs_tenant_iso' AND polrelid='public.security_error_logs'::regclass) THEN
    CREATE POLICY security_error_logs_tenant_iso ON public.security_error_logs
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_security_error_logs_tenant     ON public.security_error_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_error_logs_user       ON public.security_error_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_security_error_logs_resolved   ON public.security_error_logs(resolved);
CREATE INDEX IF NOT EXISTS idx_security_error_logs_created_at ON public.security_error_logs(created_at DESC);

-- ============================================================================
-- ip_whitelist — allowlisted IPs per tenant
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_phone_verifications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL,
  phone       text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_phone_verifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='user_phone_verifications_tenant_iso' AND polrelid='public.user_phone_verifications'::regclass) THEN
    CREATE POLICY user_phone_verifications_tenant_iso ON public.user_phone_verifications
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_user_phone_verifications_tenant     ON public.user_phone_verifications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_phone_verifications_user       ON public.user_phone_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_user_phone_verifications_created_at ON public.user_phone_verifications(created_at DESC);

-- ============================================================================
-- message_opt_ins — per-user messaging-channel consent
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.household_students (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  student_id   uuid NOT NULL,
  deleted_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.household_students ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='household_students_tenant_iso' AND polrelid='public.household_students'::regclass) THEN
    CREATE POLICY household_students_tenant_iso ON public.household_students
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_household_students_tenant     ON public.household_students(tenant_id);
CREATE INDEX IF NOT EXISTS idx_household_students_household  ON public.household_students(household_id);
CREATE INDEX IF NOT EXISTS idx_household_students_student    ON public.household_students(student_id);
CREATE INDEX IF NOT EXISTS idx_household_students_created_at ON public.household_students(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_household_students_deleted_at ON public.household_students(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- message_recipients — extend existing table with per-recipient archive stamp
-- (spec explicitly: ALTER message_recipients ADD archived_at, no new table)
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables
             WHERE table_schema='public' AND table_name='message_recipients') THEN
    ALTER TABLE public.message_recipients ADD COLUMN IF NOT EXISTS archived_at timestamptz;
    CREATE INDEX IF NOT EXISTS idx_message_recipients_archived_at
      ON public.message_recipients(archived_at) WHERE archived_at IS NOT NULL;
  END IF;
END $$;

-- ─── 20260611043456_file_records.sql ───
-- file_records — persistent, tenant-scoped registry for uploaded file metadata.
-- The Files API previously kept this in an in-memory Map on the serverless
-- backend, so a POST /files/confirm-upload id 404'd on the next invocation.
-- This table persists the metadata across invocations. Tenant-scoped with the
-- same RLS pattern as the rest of the schema (get_user_tenant_id() OR
-- is_platform_admin(), FOR ALL). tenant_id is resolved from the JWT, never
-- trusted from the client.

CREATE TABLE IF NOT EXISTS public.file_records (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  path        text NOT NULL,
  file_name   text NOT NULL,
  mime_type   text NOT NULL DEFAULT 'application/octet-stream',
  size_bytes  bigint NOT NULL DEFAULT 0,
  category    text,
  url         text,
  entity_type text,
  entity_id   uuid,
  uploaded_by uuid,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.file_records ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='file_records_tenant_iso' AND polrelid='public.file_records'::regclass) THEN
    CREATE POLICY file_records_tenant_iso ON public.file_records
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_file_records_tenant     ON public.file_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_file_records_created_at ON public.file_records(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_file_records_entity     ON public.file_records(entity_type, entity_id);

-- ─── 20260611043622_tenant_admin_settings.sql ───
-- tenant_admin_settings: durable tenant-scoped key/value JSON store backing the
-- platform-admin "settings" pages (Backup history, Integration status,
-- License/Contract records). Named distinctly from the pre-existing GLOBAL
-- public.platform_settings (id/key/value/description/category/is_sensitive, no
-- tenant_id) to avoid colliding with it. One row per (tenant_id, key); value
-- holds arbitrary JSON. Standard RLS (get_user_tenant_id() OR is_platform_admin()).
CREATE TABLE IF NOT EXISTS public.tenant_admin_settings (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  key        text NOT NULL,
  value      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_admin_settings_tenant_key_uniq UNIQUE (tenant_id, key)
);
ALTER TABLE public.tenant_admin_settings ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tenant_admin_settings_tenant_iso' AND polrelid='public.tenant_admin_settings'::regclass) THEN
    CREATE POLICY tenant_admin_settings_tenant_iso ON public.tenant_admin_settings FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_tenant_admin_settings_tenant ON public.tenant_admin_settings(tenant_id);

-- ─── 20260611120000_credit_invoice_amount_paid_rpc.sql ───
-- Atomic invoice crediting RPC for payment webhooks (F-031)
--
-- The MTN and Airtel webhooks previously credited an invoice with a
-- read-then-write sequence (SELECT amount_paid; UPDATE amount_paid = old + amt),
-- which has a race window: two concurrent callbacks for different payments on
-- the same invoice could both read the same old value and one increment would
-- be lost. This function performs the increment atomically inside a single
-- UPDATE on the row, mirroring the backend pattern
-- invoices.updateMany({ data: { amount_paid: { increment } } }).
--
-- Tenant-scoped: the caller must pass the tenant_id resolved from the pending
-- payment, and the UPDATE only matches a row in that tenant — so a forged
-- invoice_id from another tenant cannot be credited.

CREATE OR REPLACE FUNCTION public.credit_invoice_amount_paid(
    p_invoice_id uuid,
    p_tenant_id uuid,
    p_amount numeric
)
RETURNS TABLE (
    id uuid,
    amount_paid numeric,
    total_amount numeric,
    status character varying
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    UPDATE public.invoices AS inv
    SET
        amount_paid = COALESCE(inv.amount_paid, 0) + p_amount,
        status = CASE
            WHEN COALESCE(inv.amount_paid, 0) + p_amount >= inv.total_amount THEN 'paid'
            WHEN COALESCE(inv.amount_paid, 0) + p_amount > 0 THEN 'partially_paid'
            ELSE inv.status
        END,
        balance = inv.total_amount - (COALESCE(inv.amount_paid, 0) + p_amount),
        updated_at = now()
    WHERE inv.id = p_invoice_id
      AND inv.tenant_id = p_tenant_id
    RETURNING inv.id, inv.amount_paid, inv.total_amount, inv.status;
END;
$$;

-- Only the service_role (used by edge functions) may execute this. Revoke the
-- default PUBLIC execute grant so authenticated clients cannot call it directly.
REVOKE ALL ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) TO service_role;

-- ─── 20260611220000_advisor_rls_hardening.sql ───
-- Advisor regression hardening (security refinement after PR #161).
-- The Supabase advisor WARN count drifted 40 -> 59 since the 2026-05-05
-- baseline; every new finding sits on 7 recently-added tables. This migration
-- returns the database to 0 WARN and closes one real exposure:
--
--   1. auth_rls_initplan x5 — bare auth.uid() in policy expressions is
--      re-evaluated per row; wrap in (SELECT auth.uid()) (evaluated once).
--   2. multiple_permissive_policies x54 — FOR ALL admin policies overlap the
--      per-command policies for every role+action; split ALL into explicit
--      INSERT/UPDATE/DELETE and merge duplicate same-command pairs with OR.
--   3. SECURITY: signup_intents_read_auth let ANY authenticated user SELECT
--      all signup intents — including resume tokens (credentials) — straight
--      through PostgREST. Reads are now platform-admin only; the backend
--      reaches the table over its own connection (bypasses RLS), and no
--      client queries it directly (verified: zero from('signup_intents')
--      references in apps/ or supabase/functions/).
--   4. unindexed_foreign_keys x5 — covering indexes.
--
-- No client reads any of these tables directly via supabase-js (verified by
-- grep across apps/ and supabase/functions/), so the only consumers are the
-- backend (RLS-exempt) and platform admins.

-- ---------------------------------------------------------------------------
-- 1+2. Plan catalogs (x4): single wrapped read policy + per-command admin
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS plan_addon_catalog_admin ON public.plan_addon_catalog;
DROP POLICY IF EXISTS plan_addon_catalog_read_auth ON public.plan_addon_catalog;
CREATE POLICY plan_addon_catalog_read_auth ON public.plan_addon_catalog
  FOR SELECT USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS plan_addon_catalog_admin_insert ON public.plan_addon_catalog;
CREATE POLICY plan_addon_catalog_admin_insert ON public.plan_addon_catalog
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_addon_catalog_admin_update ON public.plan_addon_catalog;
CREATE POLICY plan_addon_catalog_admin_update ON public.plan_addon_catalog
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_addon_catalog_admin_delete ON public.plan_addon_catalog;
CREATE POLICY plan_addon_catalog_admin_delete ON public.plan_addon_catalog
  FOR DELETE USING (is_platform_admin());

DROP POLICY IF EXISTS plan_feature_catalog_admin ON public.plan_feature_catalog;
DROP POLICY IF EXISTS plan_feature_catalog_read_auth ON public.plan_feature_catalog;
CREATE POLICY plan_feature_catalog_read_auth ON public.plan_feature_catalog
  FOR SELECT USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS plan_feature_catalog_admin_insert ON public.plan_feature_catalog;
CREATE POLICY plan_feature_catalog_admin_insert ON public.plan_feature_catalog
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_feature_catalog_admin_update ON public.plan_feature_catalog;
CREATE POLICY plan_feature_catalog_admin_update ON public.plan_feature_catalog
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_feature_catalog_admin_delete ON public.plan_feature_catalog;
CREATE POLICY plan_feature_catalog_admin_delete ON public.plan_feature_catalog
  FOR DELETE USING (is_platform_admin());

DROP POLICY IF EXISTS plan_parameter_catalog_admin ON public.plan_parameter_catalog;
DROP POLICY IF EXISTS plan_parameter_catalog_read_auth ON public.plan_parameter_catalog;
CREATE POLICY plan_parameter_catalog_read_auth ON public.plan_parameter_catalog
  FOR SELECT USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS plan_parameter_catalog_admin_insert ON public.plan_parameter_catalog;
CREATE POLICY plan_parameter_catalog_admin_insert ON public.plan_parameter_catalog
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_parameter_catalog_admin_update ON public.plan_parameter_catalog;
CREATE POLICY plan_parameter_catalog_admin_update ON public.plan_parameter_catalog
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_parameter_catalog_admin_delete ON public.plan_parameter_catalog;
CREATE POLICY plan_parameter_catalog_admin_delete ON public.plan_parameter_catalog
  FOR DELETE USING (is_platform_admin());

DROP POLICY IF EXISTS plan_pricing_rules_admin ON public.plan_pricing_rules;
DROP POLICY IF EXISTS plan_pricing_rules_read_auth ON public.plan_pricing_rules;
CREATE POLICY plan_pricing_rules_read_auth ON public.plan_pricing_rules
  FOR SELECT USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS plan_pricing_rules_admin_insert ON public.plan_pricing_rules;
CREATE POLICY plan_pricing_rules_admin_insert ON public.plan_pricing_rules
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_pricing_rules_admin_update ON public.plan_pricing_rules;
CREATE POLICY plan_pricing_rules_admin_update ON public.plan_pricing_rules
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_pricing_rules_admin_delete ON public.plan_pricing_rules;
CREATE POLICY plan_pricing_rules_admin_delete ON public.plan_pricing_rules
  FOR DELETE USING (is_platform_admin());

-- ---------------------------------------------------------------------------
-- 3. signup_intents: credential table — platform-admin-only, per command
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS signup_intents_admin ON public.signup_intents;
DROP POLICY IF EXISTS signup_intents_read_auth ON public.signup_intents;
DROP POLICY IF EXISTS signup_intents_admin_select ON public.signup_intents;
CREATE POLICY signup_intents_admin_select ON public.signup_intents
  FOR SELECT USING (is_platform_admin());
DROP POLICY IF EXISTS signup_intents_admin_insert ON public.signup_intents;
CREATE POLICY signup_intents_admin_insert ON public.signup_intents
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS signup_intents_admin_update ON public.signup_intents;
CREATE POLICY signup_intents_admin_update ON public.signup_intents
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS signup_intents_admin_delete ON public.signup_intents;
CREATE POLICY signup_intents_admin_delete ON public.signup_intents
  FOR DELETE USING (is_platform_admin());

-- ---------------------------------------------------------------------------
-- 2. org_users: merge the two SELECT policies (member-self OR org-admin OR
--    platform-admin); write policies were already single per command.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS org_users_admin_select ON public.org_users;
DROP POLICY IF EXISTS org_users_member ON public.org_users;
DROP POLICY IF EXISTS org_users_select ON public.org_users;
CREATE POLICY org_users_select ON public.org_users
  FOR SELECT USING (
    (user_id = (SELECT auth.uid()))
    OR (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

-- ---------------------------------------------------------------------------
-- 2. policy_templates: merge the platform-admin and org-admin write pairs.
--    Semantics preserved exactly: platform admin OR (member org AND
--    admin/super_admin/owner role).
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS policy_templates_admin_write_insert ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_insert ON public.policy_templates;
CREATE POLICY policy_templates_insert ON public.policy_templates
  FOR INSERT WITH CHECK (
    is_platform_admin()
    OR (
      organization_id IN (
        SELECT org_users.organization_id FROM public.org_users
        WHERE org_users.user_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role::text IN ('admin', 'super_admin', 'owner')
      )
    )
  );

DROP POLICY IF EXISTS policy_templates_admin_write_update ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_update ON public.policy_templates;
CREATE POLICY policy_templates_update ON public.policy_templates
  FOR UPDATE USING (
    is_platform_admin()
    OR (
      organization_id IN (
        SELECT org_users.organization_id FROM public.org_users
        WHERE org_users.user_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role::text IN ('admin', 'super_admin', 'owner')
      )
    )
  )
  WITH CHECK (
    is_platform_admin()
    OR (
      organization_id IN (
        SELECT org_users.organization_id FROM public.org_users
        WHERE org_users.user_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role::text IN ('admin', 'super_admin', 'owner')
      )
    )
  );

DROP POLICY IF EXISTS policy_templates_admin_write_delete ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_delete ON public.policy_templates;
CREATE POLICY policy_templates_delete ON public.policy_templates
  FOR DELETE USING (
    is_platform_admin()
    OR (
      organization_id IN (
        SELECT org_users.organization_id FROM public.org_users
        WHERE org_users.user_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role::text IN ('admin', 'super_admin', 'owner')
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Covering indexes for the 5 unindexed foreign keys
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_invigilator_id
  ON public.exam_timetable_slots (invigilator_id);
CREATE INDEX IF NOT EXISTS idx_message_read_receipts_last_read_message_id
  ON public.message_read_receipts (last_read_message_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_exam_venue_id
  ON public.university_exam_invigilators (exam_venue_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_course_offering_id
  ON public.university_exam_timetable (course_offering_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_exam_venue_id
  ON public.university_exam_timetable (exam_venue_id);

-- ─── 20260612000000_webhook_logs_event_id_unique.sql ───
-- ============================================================================
-- Migration: Unique (provider, event_id) on webhook_logs for webhook idempotency
-- Date: 2026-06-12
-- Purpose: The Stripe webhook handler double-credited invoices when Stripe
--          re-delivered a payment_intent.succeeded event (Stripe guarantees
--          at-least-once delivery, not exactly-once). The fix persists each
--          processed Stripe event.id and drops replays BEFORE any mutation.
--          That requires a UNIQUE key the handler can race a single INSERT
--          against — a duplicate then surfaces as a 23505 unique-violation and
--          the handler short-circuits.
--
--          event_id is nullable (legacy rows / providers that don't carry one),
--          so we use a PARTIAL unique index scoped to non-null event_ids. The
--          (provider, event_id) pair is the key because event ids are only
--          guaranteed unique within a provider's namespace.
-- ============================================================================

-- Drop the old non-unique helper index — the unique index below subsumes it.
DROP INDEX IF EXISTS public.idx_webhook_logs_event_id;

CREATE UNIQUE INDEX IF NOT EXISTS uq_webhook_logs_provider_event_id
    ON public.webhook_logs (provider, event_id)
    WHERE event_id IS NOT NULL;

-- ─── 20260612010000_catering_dashboard.sql ───
-- ============================================================================
-- Migration: Catering dashboard backing tables (meal_plans, kitchen_inventory,
--            food_orders)
-- Date: 2026-06-12
-- Finding: R5-03 — the Catering Dashboard (/catering/dashboard) called
--          /boarding/catering/{stats,meal-plans,inventory} but the boarding
--          module had NO backing table for menu planning or kitchen stock
--          (only dormitories/rooms/allocations/exeats/mess-bills exist). The
--          portal hooks now degrade gracefully when these endpoints 404, and
--          the backend exposes them once these tables exist.
-- Owner action: apply this migration (it is NOT auto-applied). Until then the
--          /boarding/catering/* endpoints return empty/zero and the dashboard
--          shows empty states (no crash).
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(), mirroring the rest of the schema. tenant_id is
--          resolved from the JWT by the backend, never trusted from the client.
-- ============================================================================

-- ---------- meal_plans ----------
CREATE TABLE IF NOT EXISTS public.meal_plans (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  date         date NOT NULL,
  meal_type    text NOT NULL DEFAULT 'lunch',
  main_course  text NOT NULL,
  sides        text,
  dessert      text,
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='meal_plans_tenant_iso' AND polrelid='public.meal_plans'::regclass) THEN
    CREATE POLICY meal_plans_tenant_iso ON public.meal_plans
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_meal_plans_tenant ON public.meal_plans(tenant_id);
CREATE INDEX IF NOT EXISTS idx_meal_plans_date   ON public.meal_plans(date DESC);

-- ---------- kitchen_inventory ----------
CREATE TABLE IF NOT EXISTS public.kitchen_inventory (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name            text NOT NULL,
  category        text,
  quantity        integer NOT NULL DEFAULT 0,
  unit            text,
  min_stock_level integer DEFAULT 0,
  expiry_date     date,
  last_restocked  date,
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kitchen_inventory ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='kitchen_inventory_tenant_iso' AND polrelid='public.kitchen_inventory'::regclass) THEN
    CREATE POLICY kitchen_inventory_tenant_iso ON public.kitchen_inventory
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_kitchen_inventory_tenant ON public.kitchen_inventory(tenant_id);

-- ---------- food_orders ----------
CREATE TABLE IF NOT EXISTS public.food_orders (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  vendor       text,
  items        text NOT NULL,
  total_amount numeric(15,2),
  status       text NOT NULL DEFAULT 'pending',
  ordered_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.food_orders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='food_orders_tenant_iso' AND polrelid='public.food_orders'::regclass) THEN
    CREATE POLICY food_orders_tenant_iso ON public.food_orders
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_food_orders_tenant ON public.food_orders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_food_orders_status ON public.food_orders(status);

-- ─── 20260612020000_stores_dashboard.sql ───
-- ============================================================================
-- Migration: Storekeeper dashboard backing tables (store_items,
--            store_transactions, store_requisitions)
-- Date: 2026-06-12
-- Finding: R5-04 — the Storekeeper Dashboard (/stores/dashboard) called
--          /assets/stores/{stats,items,transactions,requisitions} but the
--          assets module had NO general-store inventory + stock-movement model
--          (asset/inventory_items track fixed assets and admin stock, not a
--          storekeeper's issue/receive ledger). The portal hooks now degrade
--          gracefully on 404, and the backend serves these endpoints once these
--          tables exist.
-- Owner action: apply this migration (it is NOT auto-applied). Until then the
--          /assets/stores/* endpoints return empty/zero and the dashboard shows
--          empty states (no crash).
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(). tenant_id is resolved from the JWT by the
--          backend, never trusted from the client.
-- ============================================================================

-- ---------- store_items ----------
CREATE TABLE IF NOT EXISTS public.store_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name             text NOT NULL,
  sku              text,
  category         text,
  description      text,
  unit             text,
  current_quantity integer NOT NULL DEFAULT 0,
  min_stock_level  integer DEFAULT 0,
  max_stock_level  integer,
  unit_cost        numeric(15,2),
  location         text,
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.store_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='store_items_tenant_iso' AND polrelid='public.store_items'::regclass) THEN
    CREATE POLICY store_items_tenant_iso ON public.store_items
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_store_items_tenant ON public.store_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_items_active ON public.store_items(tenant_id, is_active);

-- ---------- store_transactions ----------
CREATE TABLE IF NOT EXISTS public.store_transactions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  item_id      uuid NOT NULL REFERENCES public.store_items(id) ON DELETE CASCADE,
  type         text NOT NULL DEFAULT 'adjustment',
  quantity     integer NOT NULL DEFAULT 0,
  reason       text,
  reference    text,
  performed_by uuid,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.store_transactions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='store_transactions_tenant_iso' AND polrelid='public.store_transactions'::regclass) THEN
    CREATE POLICY store_transactions_tenant_iso ON public.store_transactions
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_store_transactions_tenant ON public.store_transactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_transactions_item   ON public.store_transactions(item_id);
CREATE INDEX IF NOT EXISTS idx_store_transactions_created ON public.store_transactions(created_at DESC);

-- ---------- store_requisitions ----------
CREATE TABLE IF NOT EXISTS public.store_requisitions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  item_name    text NOT NULL,
  quantity     integer NOT NULL DEFAULT 0,
  department   text,
  requested_by uuid,
  status       text NOT NULL DEFAULT 'pending',
  notes        text,
  processed_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.store_requisitions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='store_requisitions_tenant_iso' AND polrelid='public.store_requisitions'::regclass) THEN
    CREATE POLICY store_requisitions_tenant_iso ON public.store_requisitions
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_store_requisitions_tenant ON public.store_requisitions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_requisitions_status ON public.store_requisitions(tenant_id, status);

-- ─── 20260612030000_warden_dashboard.sql ───
-- ============================================================================
-- Migration: Warden dashboard backing tables (boarding_houses,
--            boarding_house_allocations, hostel_attendance)
-- Date: 2026-06-12
-- Finding: R5-05 — the Warden Dashboard (/warden/dashboard) called
--          /boarding/warden/stats, /boarding/houses and /boarding/attendance.
--          The boarding module modeled dormitories/rooms/bed_allocations
--          (school-style) and university_hostels (tertiary), but not the
--          warden's "boarding house" view with per-house capacity/occupancy nor
--          a hostel roll-call ledger. The portal hooks now degrade gracefully on
--          404, and the backend serves these endpoints once these tables exist.
-- Owner action: apply this migration (it is NOT auto-applied). Until then the
--          /boarding/houses, /boarding/warden/stats and /boarding/attendance
--          endpoints return empty/zero and the dashboard shows empty states.
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(). tenant_id is resolved from the JWT by the
--          backend, never trusted from the client.
-- ============================================================================

-- ---------- boarding_houses ----------
CREATE TABLE IF NOT EXISTS public.boarding_houses (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name            text NOT NULL,
  capacity        integer NOT NULL DEFAULT 0,
  gender          text,
  floor_count     integer DEFAULT 1,
  house_parent_id uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.boarding_houses ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='boarding_houses_tenant_iso' AND polrelid='public.boarding_houses'::regclass) THEN
    CREATE POLICY boarding_houses_tenant_iso ON public.boarding_houses
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_boarding_houses_tenant ON public.boarding_houses(tenant_id);

-- ---------- boarding_house_allocations ----------
-- A boarder is allocated to a house. This is distinct from the existing
-- bed_allocations (dormitory-room/bed level); the warden view is house-level.
CREATE TABLE IF NOT EXISTS public.boarding_house_allocations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  boarding_house_id uuid NOT NULL REFERENCES public.boarding_houses(id) ON DELETE CASCADE,
  room_number       text,
  bed_number        text,
  status            text NOT NULL DEFAULT 'pending',
  academic_year_id  uuid,
  approved_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.boarding_house_allocations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='boarding_house_allocations_tenant_iso' AND polrelid='public.boarding_house_allocations'::regclass) THEN
    CREATE POLICY boarding_house_allocations_tenant_iso ON public.boarding_house_allocations
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_bha_tenant ON public.boarding_house_allocations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_bha_house  ON public.boarding_house_allocations(boarding_house_id);
CREATE INDEX IF NOT EXISTS idx_bha_status ON public.boarding_house_allocations(tenant_id, status);

-- ---------- hostel_attendance ----------
CREATE TABLE IF NOT EXISTS public.hostel_attendance (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  date       date NOT NULL DEFAULT CURRENT_DATE,
  status     text NOT NULL DEFAULT 'present',
  marked_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hostel_attendance ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='hostel_attendance_tenant_iso' AND polrelid='public.hostel_attendance'::regclass) THEN
    CREATE POLICY hostel_attendance_tenant_iso ON public.hostel_attendance
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_hostel_attendance_tenant ON public.hostel_attendance(tenant_id);
CREATE INDEX IF NOT EXISTS idx_hostel_attendance_date   ON public.hostel_attendance(tenant_id, date DESC);

-- ─── 20260612120000_behavior_incidents_soft_delete.sql ───
-- Audit finding R6-04 (owner-applied guarded-zone, 2026-06-12)
--
-- R6-04: behavior_incidents is a sensitive academic/legal record. A single
-- ADMIN DELETE previously HARD-deleted the incident and cascade-wiped every
-- associated disciplinary_hearings / disciplinary_sanctions / discipline_actions
-- row (all declared onDelete: Cascade), irreversibly destroying the disciplinary
-- audit trail. Convert to soft delete like the other academic/medical models
-- (clinic_visits, enrollments, staff). Nullable column — no backfill needed;
-- reads filter "deleted_at IS NULL" (code sweep ships with this migration).
ALTER TABLE public.behavior_incidents
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_behavior_incidents_deleted_at
  ON public.behavior_incidents (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- ─── 20260613120000_fix_credit_invoice_status_vocab.sql ───
-- Corrective migration for credit_invoice_amount_paid (R10-03).
--
-- The RPC introduced in 20260611120000_credit_invoice_amount_paid_rpc.sql wrote
-- the partial-payment status as 'partially_paid'. That spelling is NOT in the
-- canonical invoice vocabulary enforced one week earlier by
-- 20260604150000_normalize_invoice_status.sql, whose CHECK constraint allows
-- only ('draft','pending','partial','paid','overdue','cancelled','refunded').
-- The canonical contract lives in backend/src/finance/invoice-status.ts
-- (invoiceStatusForPaid): 'partially_paid' is a LEGACY SYNONYM of 'partial'.
--
-- Effect of the bug: every PARTIAL fee payment (instalments / payment plans
-- arriving via the MTN / Airtel / M-Pesa / Stripe webhooks) drove the UPDATE to
-- status = 'partially_paid', which violates invoices_status_check and aborts the
-- whole UPDATE. amount_paid was therefore never incremented even though the
-- provider had collected the money and the payments row read 'completed' —
-- silent under-crediting of the invoice ledger. Full payments wrote 'paid'
-- (allowed) so the bug stayed invisible until a real partial payment occurred.
--
-- Fix: re-create the function with the canonical status, derived from the
-- post-increment amount vs total exactly like invoiceStatusForPaid:
--   paid >= total          -> 'paid'
--   0 < paid < total       -> 'partial'   (was the broken 'partially_paid')
--   paid <= 0              -> 'pending'   (was 'inv.status', which left a stale
--                                          'draft'/whatever instead of the real
--                                          unpaid state after a full reversal)
-- Idempotent: CREATE OR REPLACE; grants re-asserted defensively.

CREATE OR REPLACE FUNCTION public.credit_invoice_amount_paid(
    p_invoice_id uuid,
    p_tenant_id uuid,
    p_amount numeric
)
RETURNS TABLE (
    id uuid,
    amount_paid numeric,
    total_amount numeric,
    status character varying
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    UPDATE public.invoices AS inv
    SET
        amount_paid = COALESCE(inv.amount_paid, 0) + p_amount,
        status = CASE
            WHEN COALESCE(inv.amount_paid, 0) + p_amount >= inv.total_amount THEN 'paid'
            WHEN COALESCE(inv.amount_paid, 0) + p_amount > 0 THEN 'partial'
            ELSE 'pending'
        END,
        balance = inv.total_amount - (COALESCE(inv.amount_paid, 0) + p_amount),
        updated_at = now()
    WHERE inv.id = p_invoice_id
      AND inv.tenant_id = p_tenant_id
    RETURNING inv.id, inv.amount_paid, inv.total_amount, inv.status;
END;
$$;

-- Re-assert the least-privilege grant (only the service_role used by the edge
-- webhooks may execute this; authenticated clients must not call it directly).
REVOKE ALL ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) TO service_role;

-- ─── 20260615000000_widen_student_medical_records_encrypted_columns.sql ───
-- Widen the AES-encrypted columns of public.student_medical_records to TEXT.
--
-- Audit finding (HIGH, DTO/schema column-drift dead-write):
-- MedicalRecordsEncryptionService.ENCRYPTED_FIELDS encrypts blood_group,
-- genotype and insurance_policy_number at rest. EncryptionService.encrypt()
-- returns base64(IV[16] + authTag[16] + ciphertext), i.e. a value at least
-- ceil((32 + plaintextLen) / 3) * 4 characters long. Even a 2-char blood group
-- like 'O+' encrypts to a ~48-char ciphertext.
--
-- The columns, however, kept the plaintext widths from the baseline schema:
--   blood_group              VARCHAR(5)
--   genotype                 VARCHAR(5)
--   insurance_policy_number  VARCHAR(100)
-- so writing the ciphertext raised Postgres 22001
-- ("value too long for type character varying(5)") on the very first
-- POST /medical-records or PATCH that filled the Blood Group / Genotype
-- dropdown — the two most common nurse/admin medical fields. The record was
-- never saved; the error surfaced as an unhandled 500. The existing unit tests
-- never caught it because they mock PrismaService, so the real column width is
-- never exercised.
--
-- Fix: widen the three encrypted columns to TEXT, mirroring the sibling
-- public.medical_records table whose blood_group / genotype /
-- insurance_policy_number are already TEXT (baseline migration). The other
-- columns of this table (insurance_provider, emergency_medical_contact) are NOT
-- in ENCRYPTED_FIELDS and keep their VARCHAR widths.
--
-- Idempotent: TYPE text is a no-op if a column is already TEXT, and TEXT is a
-- non-narrowing widening of VARCHAR so no data is lost or truncated.

ALTER TABLE "public"."student_medical_records"
  ALTER COLUMN "blood_group" TYPE text,
  ALTER COLUMN "genotype" TYPE text,
  ALTER COLUMN "insurance_policy_number" TYPE text;

-- ─── 20260620000000_attachment_logbooks_hours_worked.sql ───
-- Add hours_worked to attachment_logbooks.
--
-- The portal's TVET Attachment Logbook page (apps/portal/src/pages/tvet/
-- AttachmentLogbooks.tsx) collects an "Hours Worked" value per entry (0-24,
-- default 8) and renders per-entry hours plus a "Total Hours" summary. The
-- create DTO and the attachment_logbooks table previously had no column for it,
-- so the persisted/returned hours were always absent and the totals meaningless.
-- This column lets the create path persist hours and the read path return them.
--
-- Nullable + default 0 so existing rows remain valid and back-fill cleanly.

ALTER TABLE public.attachment_logbooks
  ADD COLUMN IF NOT EXISTS hours_worked integer DEFAULT 0;

-- Guard the same 0-24 range the DTO (@Min(0) @Max(24)) and the UI enforce.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'attachment_logbooks_hours_worked_range'
  ) THEN
    ALTER TABLE public.attachment_logbooks
      ADD CONSTRAINT attachment_logbooks_hours_worked_range
      CHECK (hours_worked IS NULL OR (hours_worked >= 0 AND hours_worked <= 24));
  END IF;
END $$;

-- ─── 20260620073500_user_invitations_v2_email_nullable.sql ───
-- Make user_invitations_v2.email nullable to support username-only invitations.
--
-- The admin invite form (apps/portal InviteUserForm) advertises Email as
-- "Optional — users can log in with username alone", and the invite flow
-- derives username/display_name independently of email. The backend DTO and
-- service now accept invites with no email; this migration aligns the column
-- so a NULL email can actually be persisted.
--
-- Postgres treats NULLs as distinct in a unique index, so the existing
-- @@unique([tenant_id, email]) constraint still permits multiple username-only
-- invitations per tenant while preventing duplicate real emails.

ALTER TABLE public.user_invitations_v2
  ALTER COLUMN email DROP NOT NULL;

-- ─── 20260620100000_create_gdpr_requests.sql ───
-- Migration: GDPR right-to-erasure request log (user self-service workstream).
--
-- Problem: the gdpr-delete-data edge function recorded a user's right-to-erasure
-- request by writing to a `gdpr_requests` table that never existed in any
-- migration (and by setting profiles columns `deletion_requested_at` /
-- `is_active` that also do not exist). PostgREST rejected both writes, the
-- function's fail-closed guard returned HTTP 500, and every user clicking
-- "delete my data" got an error — their legally-mandated (GDPR Art. 17) erasure
-- request was never durably recorded for the 30-day batch erasure job to act on.
--
-- Solution: a durable public.gdpr_requests table. Each erasure (or future
-- export/rectification) request is one row. The 30-day batch job keys on
-- status = 'pending'. Modeled on the user_consents self-service artifact
-- (20260529195500_user_consents.sql): client-facing, owner-scoped RLS.
--
-- RLS posture: this table IS client-facing in the sense that the gdpr-delete-data
-- edge function inserts rows on the caller's behalf using the caller's own JWT
-- (the edge client is built with the caller's Authorization header, so RLS
-- applies). Policies confine every row to its owner: a user may SELECT and INSERT
-- rows where user_id = auth.uid(). There is deliberately NO UPDATE or DELETE
-- policy from clients — request status transitions ('pending' -> 'completed') are
-- performed by the backend's Prisma `postgres` role (rolbypassrls) in the batch
-- erasure job. user_id is immutable from the client.

BEGIN;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.gdpr_requests (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL,
  -- Nullable: the very first owner may request erasure before a tenant exists.
  tenant_id    uuid,
  -- Machine key for the request kind: 'delete' (erasure), 'export', etc.
  request_type text        NOT NULL DEFAULT 'delete',
  -- 'pending' -> consumed by the 30-day batch erasure job -> 'completed'.
  status       text        NOT NULL DEFAULT 'pending',
  -- Optional free-text reason the user supplied in the deletion dialog.
  reason       text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gdpr_requests_pkey PRIMARY KEY (id),
  CONSTRAINT gdpr_requests_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT gdpr_requests_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Hot path for the batch erasure job: pending requests, oldest first.
CREATE INDEX IF NOT EXISTS idx_gdpr_requests_status
  ON public.gdpr_requests (status, created_at);

-- Owner lookups ("have I already requested deletion?").
CREATE INDEX IF NOT EXISTS idx_gdpr_requests_user
  ON public.gdpr_requests (user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- RLS: owner-scoped SELECT + INSERT only (status transitions are server-side).
-- auth.uid() is wrapped in (SELECT ...) so it evaluates once per query, not
-- per row (matches 20260504250000_wrap_auth_calls_in_rls_policies.sql).
-- ---------------------------------------------------------------------------

ALTER TABLE public.gdpr_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS gdpr_requests_select_own ON public.gdpr_requests;
CREATE POLICY gdpr_requests_select_own ON public.gdpr_requests
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS gdpr_requests_insert_own ON public.gdpr_requests;
CREATE POLICY gdpr_requests_insert_own ON public.gdpr_requests
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

-- ---------------------------------------------------------------------------
-- Grants: PostgREST exposes the table to the authenticated role; RLS above
-- still confines each role to its own rows. No DELETE/UPDATE grant — request
-- status transitions are performed server-side by the batch erasure job.
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT ON public.gdpr_requests TO authenticated;

COMMIT;

-- ─── 20260620120000_integration_settings_upsert_keys_and_email.sql ───
-- Integration-credentials persistence fixes for the store/get edge functions.
--
-- The store-integration-credentials edge function upserts one credential row per
-- tenant for each gateway. For the upsert's onConflict('tenant_id') to dedupe
-- (instead of inserting a new row on every save), the target table needs a UNIQUE
-- constraint on tenant_id. mpesa_settings already has one
-- (mpesa_settings_tenant_id_key); sms_settings and whatsapp_settings did not, so
-- repeated saves would have created duplicate rows and the get function's
-- maybeSingle() read-back would then error. This migration adds those unique
-- indexes and creates the previously-missing email_settings table (the email
-- branch wrote to a table that existed in NO migration, so every email-credential
-- save 500'd).
--
-- All tenant-scoped with the standard RLS pattern (get_user_tenant_id() OR
-- is_platform_admin(), FOR ALL). tenant_id is resolved from the JWT in the edge
-- function, never trusted from the client body.

-- 1. One settings row per tenant for SMS / WhatsApp (enables upsert onConflict).
--    De-dupe any pre-existing duplicates first (keep the most recent), so the
--    unique index can be created on existing data.
DELETE FROM public.sms_settings a
USING public.sms_settings b
WHERE a.tenant_id = b.tenant_id
  AND a.created_at < b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS sms_settings_tenant_id_key
  ON public.sms_settings(tenant_id);

DELETE FROM public.whatsapp_settings a
USING public.whatsapp_settings b
WHERE a.tenant_id = b.tenant_id
  AND a.created_at < b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_settings_tenant_id_key
  ON public.whatsapp_settings(tenant_id);

-- 2. email_settings — previously referenced by the edge functions but never
--    created. Mirrors the column shape the store/get functions read & write.
CREATE TABLE IF NOT EXISTS public.email_settings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  smtp_host     text,
  smtp_port     integer,
  smtp_username text,
  smtp_password text,
  from_email    text,
  from_name     text,
  use_tls       boolean DEFAULT true,
  is_active     boolean DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS email_settings_tenant_id_key
  ON public.email_settings(tenant_id);

ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='email_settings_tenant_iso' AND polrelid='public.email_settings'::regclass) THEN
    CREATE POLICY email_settings_tenant_iso ON public.email_settings
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

-- ─── 20260620130000_create_webauthn_tables.sql ───
-- Migration: WebAuthn / passkey storage (challenges + registered credentials).
--
-- Problem: the entire WebAuthn edge-function cluster
--   * webauthn-register      (issues a registration challenge)
--   * webauthn-verify        (verifies attestation, stores the credential)
--   * webauthn-authenticate  (issues an authentication challenge)
--   * webauthn-verify-auth   (verifies the assertion signature, advances counter)
-- reads and writes two tables — `webauthn_challenges` and `webauthn_credentials` —
-- that NO migration ever created. `grep -rln webauthn supabase/migrations` = 0.
-- Consequently the first write in webauthn-register
--   supabase.from("webauthn_challenges").upsert({...})
-- failed at PostgREST (relation does not exist), the function's catch block
-- returned HTTP 500 "Failed to generate registration options", and the
-- onboarding "Set Up Passkey" step (IdentityStep.tsx -> registerPasskey()) could
-- never succeed. Passkey login was dead end-to-end for the same reason.
--
-- Solution: create both tables with the exact column shapes the four functions
-- expect, with RLS enabled and tenant/user scoping.
--
-- Column contract (derived from the edge functions):
--   webauthn_challenges
--     user_id        — uuid; for the discoverable-auth pre-login path
--                      webauthn-authenticate inserts a RANDOM uuid (no profile
--                      row yet), so this column is intentionally NOT a FK.
--     challenge      — base64url server-issued challenge.
--     type           — 'registration' | 'authentication'.
--     expires_at     — 5-minute TTL; verifiers reject expired rows.
--     temp_challenge — true for the discoverable (email-less) auth path.
--   PRIMARY KEY (user_id, type): the register/authenticate handlers call
--     `.upsert(...)` WITHOUT an explicit onConflict, so supabase-js targets the
--     primary key. (user_id, type) makes re-clicking "Set Up Passkey"
--     idempotent and makes the verifiers' `.eq(user_id).eq(type).single()`
--     unambiguous.
--
--   webauthn_credentials
--     user_id        — uuid FK -> profiles(id); owner of the passkey.
--     credential_id  — base64url credential id (unique; looked up at auth time).
--     public_key     — base64url attestationObject; the auth handler extracts
--                      the COSE key from it to verify assertion signatures.
--     name           — user-facing label ("Passkey").
--     counter        — authenticator signCount, for clone/replay detection.
--     transports     — optional authenticator transport hints.
--     tenant_id      — tenant scope (nullable: the first owner registers a
--                      passkey before a tenant exists).
--     created_at / last_used_at — audit timestamps.
--
-- RLS posture: webauthn-register and webauthn-verify build their Supabase client
-- with the CALLER's Authorization header, so RLS applies — owner-scoped policies
-- below confine each user to their own credentials. webauthn-authenticate and
-- webauthn-verify-auth run a service-role client WITHOUT the caller header
-- (the assertion arrives pre-login and is keyed by credential_id across users);
-- the service_role is rolbypassrls so those cross-user reads succeed while the
-- authenticated-role policies keep ordinary clients confined to their own rows.

BEGIN;

-- ---------------------------------------------------------------------------
-- webauthn_challenges
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.webauthn_challenges (
  user_id        uuid        NOT NULL,
  type           text        NOT NULL,
  challenge      text        NOT NULL,
  expires_at     timestamptz NOT NULL,
  temp_challenge boolean     NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT webauthn_challenges_pkey PRIMARY KEY (user_id, type),
  CONSTRAINT webauthn_challenges_type_check
    CHECK (type IN ('registration', 'authentication'))
);

-- Expiry sweep hot path (a future cron can DELETE WHERE expires_at < now()).
CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_expires_at
  ON public.webauthn_challenges (expires_at);

-- ---------------------------------------------------------------------------
-- webauthn_credentials
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.webauthn_credentials (
  id            uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL,
  credential_id text        NOT NULL,
  public_key    text        NOT NULL,
  name          text        NOT NULL DEFAULT 'Passkey',
  counter       bigint      NOT NULL DEFAULT 0,
  transports    text[],
  tenant_id     uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  CONSTRAINT webauthn_credentials_pkey PRIMARY KEY (id),
  CONSTRAINT webauthn_credentials_credential_id_key UNIQUE (credential_id),
  CONSTRAINT webauthn_credentials_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT webauthn_credentials_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE CASCADE
);

-- Owner's credential list (excludeCredentials / allowCredentials lookups).
CREATE INDEX IF NOT EXISTS idx_webauthn_credentials_user
  ON public.webauthn_credentials (user_id);

-- ---------------------------------------------------------------------------
-- RLS. auth.uid() wrapped in (SELECT ...) so it evaluates once per query
-- (matches 20260504250000_wrap_auth_calls_in_rls_policies.sql). The
-- service_role used by the pre-login auth handlers bypasses RLS (rolbypassrls),
-- so these policies only constrain ordinary authenticated clients.
-- ---------------------------------------------------------------------------

ALTER TABLE public.webauthn_challenges  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webauthn_credentials ENABLE ROW LEVEL SECURITY;

-- Challenges: a user may only see/insert/replace their own (user_id = auth.uid()).
DROP POLICY IF EXISTS webauthn_challenges_select_own ON public.webauthn_challenges;
CREATE POLICY webauthn_challenges_select_own ON public.webauthn_challenges
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_challenges_insert_own ON public.webauthn_challenges;
CREATE POLICY webauthn_challenges_insert_own ON public.webauthn_challenges
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_challenges_update_own ON public.webauthn_challenges;
CREATE POLICY webauthn_challenges_update_own ON public.webauthn_challenges
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_challenges_delete_own ON public.webauthn_challenges;
CREATE POLICY webauthn_challenges_delete_own ON public.webauthn_challenges
  FOR DELETE TO public
  USING (user_id = (SELECT auth.uid()));

-- Credentials: a user may only see/insert/delete their own. Counter updates at
-- authentication time run under the rolbypassrls service_role, so no client
-- UPDATE policy is granted.
DROP POLICY IF EXISTS webauthn_credentials_select_own ON public.webauthn_credentials;
CREATE POLICY webauthn_credentials_select_own ON public.webauthn_credentials
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_credentials_insert_own ON public.webauthn_credentials;
CREATE POLICY webauthn_credentials_insert_own ON public.webauthn_credentials
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS webauthn_credentials_delete_own ON public.webauthn_credentials;
CREATE POLICY webauthn_credentials_delete_own ON public.webauthn_credentials
  FOR DELETE TO public
  USING (user_id = (SELECT auth.uid()));

-- ---------------------------------------------------------------------------
-- Grants: PostgREST exposes the tables to the authenticated role for the
-- caller-scoped register/verify flows; RLS above still confines each role to
-- its own rows. The pre-login authenticate/verify-auth handlers use the
-- service_role, which has full access independent of these grants.
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE, DELETE ON public.webauthn_challenges  TO authenticated;
GRANT SELECT, INSERT, DELETE         ON public.webauthn_credentials TO authenticated;

COMMIT;

-- ─── 20260701090000_create_user_security_preferences.sql ───
-- Migration: per-user security & privacy preferences.
--
-- Problem: the portal Settings > Security page (SecuritySettings.tsx) manages
-- PER-USER preferences — 2FA toggle/method, session auto-logout, remember-device,
-- profile visibility, data-sharing, analytics tracking, and login/password/security
-- alert switches. It was (mis)wired to POST /security/settings, whose DTO
-- (UpdateSecuritySettingsDto) whitelists ONLY the tenant password-policy fields
-- (require_mfa, session_timeout_minutes, password_min_length, …). Because the
-- global ValidationPipe runs forbidNonWhitelisted:true, every one of the 10
-- per-user keys made the whole request 400 — "Save Security Settings" could
-- never succeed, and on load none of the fields existed on the tenant-policy
-- response so every toggle silently rendered its default.
--
-- Solution: a dedicated user_security_preferences table (one row per user,
-- tenant-scoped) fronted by GET/PUT /security/user-preferences with its own
-- DTO. tenant_id/user_id are derived from the caller's JWT server-side, never
-- from the client body.
--
-- RLS posture: the NestJS backend reaches Postgres via the service_role
-- (rolbypassrls) and enforces tenant/user scoping in code (user_id = req.user.sub).
-- RLS is still enabled with owner-scoped policies so any direct authenticated
-- client is confined to its own row.

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_security_preferences (
  id                             uuid        NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                      uuid        NOT NULL,
  user_id                        uuid        NOT NULL,
  two_factor_enabled             boolean     NOT NULL DEFAULT false,
  two_factor_method              text        NOT NULL DEFAULT 'sms',
  session_timeout_minutes        integer     NOT NULL DEFAULT 30,
  auto_logout_enabled            boolean     NOT NULL DEFAULT true,
  remember_device_enabled        boolean     NOT NULL DEFAULT true,
  profile_visibility             text        NOT NULL DEFAULT 'school',
  data_sharing_enabled           boolean     NOT NULL DEFAULT false,
  analytics_tracking_enabled     boolean     NOT NULL DEFAULT true,
  login_alerts_enabled           boolean     NOT NULL DEFAULT true,
  password_change_alerts_enabled boolean     NOT NULL DEFAULT true,
  security_alerts_enabled        boolean     NOT NULL DEFAULT true,
  created_at                     timestamptz NOT NULL DEFAULT now(),
  updated_at                     timestamptz NOT NULL DEFAULT now(),
  deleted_at                     timestamptz,
  CONSTRAINT user_security_preferences_pkey PRIMARY KEY (id),
  CONSTRAINT user_security_preferences_user_id_key UNIQUE (user_id),
  CONSTRAINT user_security_preferences_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT user_security_preferences_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE CASCADE,
  CONSTRAINT user_security_preferences_two_factor_method_check
    CHECK (two_factor_method IN ('sms', 'email', 'authenticator')),
  CONSTRAINT user_security_preferences_profile_visibility_check
    CHECK (profile_visibility IN ('private', 'school', 'public')),
  CONSTRAINT user_security_preferences_session_timeout_check
    CHECK (session_timeout_minutes BETWEEN 1 AND 1440)
);

CREATE INDEX IF NOT EXISTS idx_user_security_preferences_tenant
  ON public.user_security_preferences (tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_security_preferences_deleted_at
  ON public.user_security_preferences (deleted_at);

-- RLS: auth.uid() wrapped in (SELECT ...) so it evaluates once per query.
ALTER TABLE public.user_security_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_security_preferences_select_own ON public.user_security_preferences;
CREATE POLICY user_security_preferences_select_own ON public.user_security_preferences
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_security_preferences_insert_own ON public.user_security_preferences;
CREATE POLICY user_security_preferences_insert_own ON public.user_security_preferences
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_security_preferences_update_own ON public.user_security_preferences;
CREATE POLICY user_security_preferences_update_own ON public.user_security_preferences
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE ON public.user_security_preferences TO authenticated;

COMMIT;

-- ─── 20260703161647_add_notification_resolution_to_behavior_incidents.sql ───
-- Add parent-notification + resolution tracking to behavior_incidents.
-- The portal markParentNotified and resolveIncident actions PATCH
-- parent_notified/notification_date and resolution_date/resolution_notes, but
-- these columns did not exist, so the requests 400'd (forbidNonWhitelisted) and
-- never persisted. Add them here; the UpdateIncidentDto + updateIncident service
-- pass them through once present.

ALTER TABLE "public"."behavior_incidents"
  ADD COLUMN IF NOT EXISTS "parent_notified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "notification_date" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "resolution_date" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "resolution_notes" TEXT;

COMMENT ON COLUMN "public"."behavior_incidents"."parent_notified"
  IS 'Whether the student''s parent/guardian has been notified of this incident.';
COMMENT ON COLUMN "public"."behavior_incidents"."notification_date"
  IS 'When the parent/guardian was notified (set alongside parent_notified).';
COMMENT ON COLUMN "public"."behavior_incidents"."resolution_date"
  IS 'When the incident was resolved (set alongside status=resolved).';
COMMENT ON COLUMN "public"."behavior_incidents"."resolution_notes"
  IS 'Audit note describing how the incident was resolved.';

-- ─── 20260704234637_add_metadata_accepted_by_to_user_invitations.sql ───
-- Add metadata + accepted_by to user_invitations.
--
-- The user-invitation edge functions (create-invitation, accept-invitation,
-- onboarding-group, create-bulk-invitations) write a `metadata` jsonb bag
-- (first_name/last_name/school_id/display_name/temp_password/channel/…) at
-- invite time and read it back at accept time (accept-invitation reads
-- metadata.first_name / metadata.last_name to name the new profile), and
-- accept-invitation stamps `accepted_by` with the accepting user's id. Neither
-- column existed on user_invitations, so — on top of those functions targeting
-- a non-existent `invitations` table (fixed in the same change) — every invite
-- create/accept would have raised "column does not exist" once repointed.
--
-- metadata: nullable jsonb (defaults to an empty object for new rows so a NULL
-- read is never dereferenced). accepted_by: nullable uuid audit column (who
-- accepted); no FK so it can hold an auth.users id without coupling to a
-- specific profile table.

ALTER TABLE public.user_invitations
  ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS accepted_by uuid;

COMMENT ON COLUMN public.user_invitations.metadata IS
  'Invite-time bag consumed at accept time (first_name/last_name/school_id/etc.).';
COMMENT ON COLUMN public.user_invitations.accepted_by IS
  'User id that accepted the invitation (audit; set by accept-invitation).';

-- ─── 20260707153438_uq_active_student_subject_enrollment.sql ───
-- Partial unique index: at most one ACTIVE enrollment per (tenant, student,
-- subject). auto-enroll-core (billing-subject-enrollment.service) does a
-- read-then-createMany with no atomic guard, so two concurrent submits
-- (double-click hitting separate serverless instances) both see an empty
-- "already" set and both insert — duplicating active enrollments and inflating
-- subject/billing rollups. This DB-level constraint is the load-bearing fix;
-- the service's createMany({ skipDuplicates: true }) turns a lost race into a
-- no-op via ON CONFLICT DO NOTHING.
--
-- Partial (WHERE not withdrawn/deleted) so a withdrawn or soft-deleted row can
-- later be re-enrolled without colliding with its historical rows.

CREATE UNIQUE INDEX IF NOT EXISTS uq_student_subject_enrollments_active
  ON public.student_subject_enrollments (tenant_id, student_id, subject_code)
  WHERE withdrawn_at IS NULL AND deleted_at IS NULL;

-- ─── 20260709120000_create_usage_counters.sql ───
-- Create the usage_counters metering table.
--
-- Both backend/src/entitlements/entitlements-quota.service.ts (incrementUsage /
-- getCurrentUsage) and the public.increment_usage_counter RPC
-- (20260709130000_increment_usage_counter.sql) INSERT ... ON CONFLICT against
-- public.usage_counters, but the table was never actually created in any prior
-- migration — so POST /entitlements/quota/increment and the AI edge functions'
-- metering both errored. This creates the table with the unique key those
-- writers rely on: (tenant_id, counter_key, period_start).
--
-- Column note: entitlements writes count_value; billing writes current_value on
-- the same row (a pre-existing cross-subsystem split) — both columns are
-- provided and default to 0.

CREATE TABLE IF NOT EXISTS "public"."usage_counters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "counter_key" TEXT NOT NULL,
    "count_value" BIGINT NOT NULL DEFAULT 0,
    "current_value" BIGINT NOT NULL DEFAULT 0,
    "period_start" TIMESTAMPTZ(6) NOT NULL,
    "period_end" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "usage_counters_pkey" PRIMARY KEY ("id")
);

-- The ON CONFLICT arbiter used by both writers.
CREATE UNIQUE INDEX IF NOT EXISTS "uq_usage_counters_tenant_key_period"
    ON "public"."usage_counters" ("tenant_id", "counter_key", "period_start");

CREATE INDEX IF NOT EXISTS "idx_usage_counters_tenant"
    ON "public"."usage_counters" ("tenant_id");

-- Tenant isolation: enable RLS (service-role writers bypass it; there is no
-- direct client access path to this table).
ALTER TABLE "public"."usage_counters" ENABLE ROW LEVEL SECURITY;

-- ─── 20260709130000_increment_usage_counter.sql ───
-- Atomic per-tenant usage-counter increment for AI edge functions.
--
-- The ai-generate-homework / ai-translate / ai-suggest-message edge functions
-- previously metered usage with a supabase-js upsert that wrote a literal
-- count_value: 1. supabase-js upsert REPLACES the conflicting row's columns, so
-- every call pinned count_value back to 1 — the running total never accumulated
-- and per-tenant AI quota/billing metering was silently defeated (a tenant could
-- generate unlimited AI homework while the meter read 1).
--
-- This RPC performs the increment in a single statement via ON CONFLICT DO
-- UPDATE, race-free, mirroring the canonical metering path in
-- backend/src/entitlements/entitlements-quota.service.ts (incrementUsage):
--   ON CONFLICT (tenant_id, counter_key, period_start)
--   DO UPDATE SET count_value = usage_counters.count_value + <increment>
--
-- SECURITY DEFINER so the edge functions (which already authenticate the caller
-- and derive tenant_id from the verified JWT via resolveCallerTenant) can write
-- the counter without depending on per-row RLS for service writes.

CREATE OR REPLACE FUNCTION public.increment_usage_counter(
  p_tenant_id uuid,
  p_counter_key text,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_increment integer DEFAULT 1
) RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.usage_counters (
    tenant_id, counter_key, count_value, period_start, period_end
  )
  VALUES (
    p_tenant_id, p_counter_key, p_increment, p_period_start, p_period_end
  )
  ON CONFLICT (tenant_id, counter_key, period_start)
  DO UPDATE SET count_value = public.usage_counters.count_value + p_increment;
$$;

-- Edge functions invoke this with the service-role key; callers are
-- authenticated and tenant-scoped inside the function before the RPC runs.
REVOKE ALL ON FUNCTION public.increment_usage_counter(uuid, text, timestamptz, timestamptz, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_usage_counter(uuid, text, timestamptz, timestamptz, integer) TO service_role;

-- ─── 20260710120000_add_bank_account_sync_state.sql ───
-- Add sync-state columns to bank_accounts.
-- The sync-bank-account edge function records the last sync time and status, but
-- these columns never existed on the table — the UPDATE targeted non-existent
-- columns and (with the error unchecked) returned a silent 200, so the feature
-- was effectively dead. Add the backing columns so sync state is persisted.
ALTER TABLE "public"."bank_accounts"
  ADD COLUMN IF NOT EXISTS "last_synced_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "sync_status" TEXT DEFAULT 'never';

-- ─── 20260710130000_create_email_otps.sql ───
-- Migration: email OTP storage for the email-verification edge functions.
--
-- Problem: the email-OTP cluster
--   * send-email-otp          (generates a 6-digit code, SHA-256-hashes it,
--                              INSERTs { email, otp, expires_at }, counts recent
--                              rows for the per-recipient rate limit)
--   * verify-email-otp        (looks up the row by email + otp hash where
--                              used=false and expires_at>now(), then UPDATEs
--                              used=true)
--   * send-verification-email (genuine-record check + per-recipient rate limit,
--                              same email_otps rows)
-- all read and write `public.email_otps`, but NO current migration creates it
-- (`grep -rln email_otps supabase/migrations` = 0). An earlier migration
-- (20251209064500_email_otps.sql) was deleted during a branch cleanup, so on a
-- fresh/rebuilt database the first write in send-email-otp fails at PostgREST
-- (relation does not exist), the function's catch block returns HTTP 500
-- "Failed to send OTP", and email verification is dead end-to-end.
--
-- Solution: recreate the table with the EXACT column shape the three functions
-- expect. This is NOT a verbatim restore of the deleted migration: the verifier
-- gates on `.eq("used", false)` / `.update({ used: true })`, so the consumed
-- boolean column is `used` (the deleted migration named it `verified`). Only the
-- columns the functions actually touch are kept.
--
-- Column contract (derived from the edge functions):
--   id          — uuid pk; verify-email-otp targets `.eq("id", otpRecord.id)`.
--   email       — lower-cased recipient; every lookup/count filters on it.
--   otp         — SHA-256 hex hash of the 6-digit code (never plaintext).
--   expires_at  — 10-minute TTL; verifiers reject expired rows (expires_at>now).
--   used        — false until consumed; verify flips it to true (single-use).
--   created_at  — window anchor for the per-recipient rate-limit counts.

CREATE TABLE IF NOT EXISTS "public"."email_otps" (
    "id"         uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    "email"      text        NOT NULL,
    "otp"        text        NOT NULL,
    "expires_at" timestamptz NOT NULL,
    "used"       boolean     NOT NULL DEFAULT false,
    "created_at" timestamptz NOT NULL DEFAULT now()
);

-- Lookups filter by email (+ otp hash) and count rows in a recent time window;
-- verifiers also order by created_at. These indexes keep both paths cheap.
CREATE INDEX IF NOT EXISTS "idx_email_otps_email" ON "public"."email_otps" ("email");
CREATE INDEX IF NOT EXISTS "idx_email_otps_email_created_at" ON "public"."email_otps" ("email", "created_at");
CREATE INDEX IF NOT EXISTS "idx_email_otps_expires_at" ON "public"."email_otps" ("expires_at");

-- RLS enabled and deny-by-default for anon/authenticated. Only the edge functions
-- (service_role) ever read/write OTP hashes; no client should see them. The
-- service_role policy plus grant is the sole access path.
ALTER TABLE "public"."email_otps" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "email_otps_service_role" ON "public"."email_otps";
CREATE POLICY "email_otps_service_role" ON "public"."email_otps"
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

GRANT ALL ON TABLE "public"."email_otps" TO "service_role";

-- ─── 20260711120000_add_assignment_submission_notes.sql ───
-- Add the student's grader-facing note to assignment_submissions.
--
-- Problem: CreateSubmissionDto/SaveDraftDto accept `submission_notes` ("note
-- shown to the grader") and the student-submission UI (StudentAssignmentSubmission)
-- exposes a live input the student types into, but assignment_submissions had NO
-- such column — the submit/draft write helpers silently dropped it, so the note
-- was never persisted nor shown to any grader (sweep-7 LOW). The `submission_notes`
-- column that DID exist belonged to the unrelated homework_submissions table.
--
-- Fix: add the nullable column so the write path (assignment-submit.helper) can
-- persist it and listForAssignment can surface it to the grader. Additive and
-- nullable — no backfill needed.
ALTER TABLE "public"."assignment_submissions"
  ADD COLUMN IF NOT EXISTS "submission_notes" TEXT;

-- ─── 20260711130000_add_assignment_submission_letter_grade.sql ───
-- Add the teacher's letter-grade label to assignment_submissions.
--
-- Problem: GradeSubmissionDto accepts `grade` (a letter/grade label) and the
-- teacher grading UI (SubmissionGradingDialog) exposes a live "Grade (optional)"
-- Select, but assignment_submissions had NO column for it — grade() persisted
-- only the numeric score, so the letter grade was silently dropped and
-- SubmissionsTable's `(${submission.grade})` render was always blank (sweep-10).
--
-- Fix: add the nullable column so grade() can persist it and listForAssignment
-- can surface it. Additive + nullable — no backfill needed.
ALTER TABLE "public"."assignment_submissions"
  ADD COLUMN IF NOT EXISTS "letter_grade" VARCHAR(20);

-- ─── 20260714090000_create_maintenance_tables.sql ───
-- ============================================================================
-- Migration: Maintenance-management backing tables (maintenance_requests,
--            facilities)
-- Date: 2026-07-14
-- Finding: dead-route drain — the Maintenance Dashboard (/maintenance/dashboard)
--          calls /maintenance/{stats,requests,requests/:id,facilities,
--          facilities/:id} but there was NO @Controller('maintenance') and no
--          backing Prisma models anywhere in backend/src. The portal degraded
--          gracefully (safeGet → empty; MAINTENANCE_WRITE_AVAILABLE=false gated
--          the write controls). This creates the tables so the backend can serve
--          those endpoints and the write controls can be enabled honestly.
--
-- Column shapes mirror the portal contracts exactly (apps/portal/src/lib/api/
--          maintenance.ts): MaintenanceRequest + Facility.
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(). tenant_id is resolved from the JWT by the
--          backend (service-role writers bypass RLS), never trusted from the
--          client.
--
-- NOTE: 20260117000000_baseline.sql created EMPTY, UNUSED placeholder
--          `maintenance_requests` / `facilities` tables whose columns differ
--          from the portal contract this feature serves (e.g. facilities used
--          floor_area_sqm/location instead of building/floor/description). Those
--          placeholders were never wired to any backend/model and hold 0 rows
--          with no FK dependents (verified on prod), so we DROP + recreate them
--          to the real contract here. Safe: no data, nothing references them.
-- ============================================================================

-- ---------- maintenance_requests ----------
DROP TABLE IF EXISTS public.maintenance_requests CASCADE;
CREATE TABLE IF NOT EXISTS public.maintenance_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  title        text NOT NULL,
  description  text,
  category     text NOT NULL,
  priority     text NOT NULL DEFAULT 'normal',
  status       text NOT NULL DEFAULT 'pending',
  location     text,
  reported_by  uuid,
  assigned_to  uuid,
  started_at   timestamptz,
  completed_at timestamptz,
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='maintenance_requests_tenant_iso' AND polrelid='public.maintenance_requests'::regclass) THEN
    CREATE POLICY maintenance_requests_tenant_iso ON public.maintenance_requests
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_maintenance_requests_tenant  ON public.maintenance_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_status  ON public.maintenance_requests(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_created ON public.maintenance_requests(tenant_id, created_at DESC);

-- ---------- facilities ----------
DROP TABLE IF EXISTS public.facilities CASCADE;
CREATE TABLE IF NOT EXISTS public.facilities (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name        text NOT NULL,
  type        text,
  building    text,
  floor       text,
  capacity    integer,
  status      text NOT NULL DEFAULT 'active',
  description text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='facilities_tenant_iso' AND polrelid='public.facilities'::regclass) THEN
    CREATE POLICY facilities_tenant_iso ON public.facilities
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_facilities_tenant ON public.facilities(tenant_id);
CREATE INDEX IF NOT EXISTS idx_facilities_status ON public.facilities(tenant_id, status);

-- ─── 20260714091000_create_transport_trips_fuel_logs.sql ───
-- ============================================================================
-- Migration: Transport trips + fuel logs backing tables (transport_trips,
--            fuel_logs)
-- Date: 2026-07-14
-- Finding: dead-route drain — the Transport-officer Dashboard called
--          /transport/{trips,trips/today,fuel-logs} (+ POST/PATCH) but the
--          transport module implemented only vehicles/routes/route-stops/
--          drivers/assignments — no transport_trips / fuel_logs models existed.
--          The portal degraded gracefully (safeGet → []; TRANSPORT_TRIPS_AVAILABLE
--          / TRANSPORT_FUEL_AVAILABLE = false gated the write controls). This
--          creates the tables so the backend can serve trips + fuel-logs and the
--          officer-stats todayTrips counter can report real data.
--
-- Column shapes mirror the portal contracts exactly (apps/portal/src/lib/api/
--          transport/routes.ts): TransportTrip + FuelLog. departure_time /
--          arrival_time are stored as text because the portal sends them as free
--          strings (either time-of-day or ISO) — text is lossless for the contract.
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(). tenant_id + vehicle ownership are resolved from
--          the JWT tenant by the backend, never trusted from the client.
-- ============================================================================

-- NOTE: 20260117000000_baseline.sql created EMPTY, UNUSED placeholder
--       transport_trips / fuel_logs tables whose columns differ from the portal
--       contract (passenger_count vs passengers; fuel_station + no fuel_type vs
--       station + fuel_type). They hold 0 rows with no FK dependents (verified
--       on prod) and were never wired, so we DROP + recreate to the real
--       contract here. Safe: no data, nothing references them.

-- ---------- transport_trips ----------
DROP TABLE IF EXISTS public.transport_trips CASCADE;
CREATE TABLE IF NOT EXISTS public.transport_trips (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  vehicle_id     uuid NOT NULL REFERENCES public.transport_vehicles(id) ON DELETE CASCADE,
  route_id       uuid REFERENCES public.transport_routes(id) ON DELETE SET NULL,
  driver_id      uuid REFERENCES public.transport_drivers(id) ON DELETE SET NULL,
  trip_date      date NOT NULL,
  departure_time text,
  arrival_time   text,
  purpose        text,
  status         text NOT NULL DEFAULT 'scheduled',
  passengers     integer,
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.transport_trips ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='transport_trips_tenant_iso' AND polrelid='public.transport_trips'::regclass) THEN
    CREATE POLICY transport_trips_tenant_iso ON public.transport_trips
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_transport_trips_tenant  ON public.transport_trips(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transport_trips_date    ON public.transport_trips(tenant_id, trip_date DESC);
CREATE INDEX IF NOT EXISTS idx_transport_trips_vehicle ON public.transport_trips(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_transport_trips_route   ON public.transport_trips(route_id);

-- ---------- fuel_logs ----------
DROP TABLE IF EXISTS public.fuel_logs CASCADE;
CREATE TABLE IF NOT EXISTS public.fuel_logs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  vehicle_id       uuid NOT NULL REFERENCES public.transport_vehicles(id) ON DELETE CASCADE,
  date             date NOT NULL,
  liters           numeric(10,2) NOT NULL,
  cost             numeric(12,2) NOT NULL,
  odometer_reading integer,
  fuel_type        text,
  station          text,
  receipt_number   text,
  recorded_by      uuid,
  notes            text,
  created_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.fuel_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='fuel_logs_tenant_iso' AND polrelid='public.fuel_logs'::regclass) THEN
    CREATE POLICY fuel_logs_tenant_iso ON public.fuel_logs
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_fuel_logs_tenant  ON public.fuel_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fuel_logs_vehicle ON public.fuel_logs(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fuel_logs_date    ON public.fuel_logs(tenant_id, date DESC);

-- ─── 20260714100000_create_curriculum_tables.sql ───
-- ============================================================================
-- Migration: Curriculum backing tables (subject_option_groups,
--            student_pathway_selections)
-- Date: 2026-07-14
-- Finding: dead-route drain residuals —
--   * POST /academic/subjects/option-groups had no backing store (and the GET
--     silently misrouted to academic/subjects/:id → ParseUUIDPipe 400).
--   * POST /institution/junior-secondary/pathways/select had no store (the
--     existing GET .../students/:id/pathway returned null "no selection yet").
--   Both portal features (subject option-groups admin, JSS pathway selection)
--   are real; these tables let the backend serve them.
--
-- Column shapes mirror the portal contracts (SubjectOptionGroup in
--   apps/portal/src/lib/subjects.ts; StudentPathwaySelection in
--   apps/portal/src/lib/api/institution/junior-secondary.ts).
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--   is_platform_admin(). tenant_id resolved from the JWT by the backend.
-- ============================================================================

-- ---------- subject_option_groups ----------
CREATE TABLE IF NOT EXISTS public.subject_option_groups (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name              text NOT NULL,
  description       text,
  min_selections    integer NOT NULL DEFAULT 0,
  max_selections    integer NOT NULL DEFAULT 1,
  applicable_levels text[] NOT NULL DEFAULT '{}',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subject_option_groups ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='subject_option_groups_tenant_iso' AND polrelid='public.subject_option_groups'::regclass) THEN
    CREATE POLICY subject_option_groups_tenant_iso ON public.subject_option_groups
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_subject_option_groups_tenant ON public.subject_option_groups(tenant_id);

-- ---------- student_pathway_selections ----------
-- 20260117000000_baseline.sql created an EMPTY, UNUSED placeholder with
-- different columns (selected_subjects/approved vs selected_electives/status);
-- 0 rows, no FK dependents (verified on prod), never wired → DROP + recreate to
-- the real contract. subject_option_groups (above) is genuinely new. Safe.
DROP TABLE IF EXISTS public.student_pathway_selections CASCADE;
CREATE TABLE IF NOT EXISTS public.student_pathway_selections (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  pathway_id        uuid NOT NULL,
  academic_year_id  uuid NOT NULL,
  selected_electives text[] NOT NULL DEFAULT '{}',
  selection_date    date NOT NULL DEFAULT CURRENT_DATE,
  approved_by       uuid,
  approved_at       timestamptz,
  status            text NOT NULL DEFAULT 'pending',
  created_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_pathway_selections ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='student_pathway_selections_tenant_iso' AND polrelid='public.student_pathway_selections'::regclass) THEN
    CREATE POLICY student_pathway_selections_tenant_iso ON public.student_pathway_selections
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_tenant  ON public.student_pathway_selections(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_student ON public.student_pathway_selections(student_id);
-- Latest selection per student wins on read.
CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_recent
  ON public.student_pathway_selections(tenant_id, student_id, created_at DESC);

-- ─── 20260714130000_credit_invoice_terminal_status_guard.sql ───
-- Guard credit_invoice_amount_paid against resurrecting a written-off invoice.
--
-- Bug (round-10 finding): the settlement webhooks (mpesa/mtn/airtel/stripe) call
-- this RPC to credit a fee invoice on payment completion. It filtered ONLY on
-- {id, tenant_id} — never status. So this chain silently reversed an admin
-- write-off:
--   1. Parent initiates M-Pesa on a 'pending' invoice → a pending payments row
--      is written but nothing is credited yet.
--   2. Before the payer confirms, an admin cancels/waives the invoice
--      (status='cancelled', amount_paid=0 — allowed by invoice-cancel-guard).
--   3. The payer confirms; the webhook credits via this RPC, which increments
--      amount_paid and the CASE drives status back to 'paid'/'partial' —
--      resurrecting the cancelled/refunded invoice and over-collecting.
--
-- Fix: a POSITIVE credit must not touch a terminal invoice
-- (cancelled/void/refunded). A NEGATIVE amount is a reversal and stays allowed
-- on any status (mirrors backend/src/finance/credit-invoice.ts). The guard lives
-- in the atomic UPDATE ... WHERE so it is race-safe. When the invoice is terminal
-- the UPDATE matches 0 rows and returns no row — the caller treats that like a
-- missing invoice (the money is recorded on the payments row for manual refund/
-- reconciliation, but the write-off is NOT reversed).
-- Idempotent: CREATE OR REPLACE; grants re-asserted defensively.

CREATE OR REPLACE FUNCTION public.credit_invoice_amount_paid(
    p_invoice_id uuid,
    p_tenant_id uuid,
    p_amount numeric
)
RETURNS TABLE (
    id uuid,
    amount_paid numeric,
    total_amount numeric,
    status character varying
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    UPDATE public.invoices AS inv
    SET
        amount_paid = COALESCE(inv.amount_paid, 0) + p_amount,
        status = CASE
            WHEN COALESCE(inv.amount_paid, 0) + p_amount >= inv.total_amount THEN 'paid'
            WHEN COALESCE(inv.amount_paid, 0) + p_amount > 0 THEN 'partial'
            ELSE 'pending'
        END,
        balance = inv.total_amount - (COALESCE(inv.amount_paid, 0) + p_amount),
        updated_at = now()
    WHERE inv.id = p_invoice_id
      AND inv.tenant_id = p_tenant_id
      -- Positive credits cannot resurrect a written-off invoice; reversals may.
      AND (p_amount <= 0 OR inv.status NOT IN ('cancelled', 'void', 'refunded'))
    RETURNING inv.id, inv.amount_paid, inv.total_amount, inv.status;
END;
$$;

-- Re-assert the least-privilege grant (only the service_role used by the edge
-- webhooks may execute this; authenticated clients must not call it directly).
REVOKE ALL ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.credit_invoice_amount_paid(uuid, uuid, numeric) TO service_role;

-- ─── 20260714140000_add_client_message_id_to_conversation_messages.sql ───
-- Offline-send idempotency for chat messages (round-12 finding).
--
-- A chat message composed offline is queued as op message_<clientMessageId>.
-- On reconnect the foreground 30s drain and the 15-min WorkManager background
-- isolate can BOTH replay that op at the same moment; each re-POSTs the send
-- with the same device-generated clientMessageId. The backend dedup was a
-- non-atomic read-then-create (findFirst on the attachments JSON, outside the
-- create's transaction), so two concurrent replays both passed the check and
-- inserted two rows — the recipient saw the message twice.
--
-- Fix: a real client_message_id column + a PARTIAL unique index. The 2nd
-- concurrent insert now hits this constraint (P2002); the service catches it and
-- returns the already-persisted row, so the send is exactly-once. The index is
-- PARTIAL (WHERE client_message_id IS NOT NULL) so legacy rows / server-composed
-- messages without an idempotency key are unaffected. Prisma cannot express a
-- partial-WHERE unique, so it lives here (schema.prisma declares only the column).

ALTER TABLE public.conversation_messages
  ADD COLUMN IF NOT EXISTS client_message_id varchar(64);

CREATE UNIQUE INDEX IF NOT EXISTS uq_conversation_messages_client_msg_id
  ON public.conversation_messages (conversation_id, sender_id, client_message_id)
  WHERE client_message_id IS NOT NULL;

-- ─── 20260717000000_enrollments_active_unique_index.sql ───
-- R33 concurrency backstop for the single-student enrollment create path
-- (backend EnrollmentsMutationsService.create).
--
-- The existing UNIQUE(student_id, academic_year_id, term_id) never fires on that
-- path because create() leaves term_id NULL and Postgres treats NULLs as
-- distinct, so two concurrent POST /enrollments (a double-click, or an
-- offline-sync replay racing a manual create) both pass the non-atomic
-- checkExisting() read and both INSERT a duplicate active enrollment — double
-- roster + double fee generation. This partial unique index on the natural key
-- (scoped to live, active rows) makes the app-level idempotency guard atomic:
-- the loser of the race hits this constraint (P2002) and the service returns the
-- winner's row instead of duplicating.
--
-- NOTE (owner): if any active duplicates already exist the index build fails.
-- Pre-launch data is tiny; dedupe first (keep the earliest row per group) if so:
--   DELETE FROM public.student_enrollments a USING public.student_enrollments b
--   WHERE a.deleted_at IS NULL AND b.deleted_at IS NULL
--     AND a.status IN ('enrolled','active') AND b.status IN ('enrolled','active')
--     AND a.student_id = b.student_id AND a.class_section_id = b.class_section_id
--     AND a.academic_year_id = b.academic_year_id AND a.created_at > b.created_at;
CREATE UNIQUE INDEX IF NOT EXISTS student_enrollments_active_unique
  ON public.student_enrollments (student_id, class_section_id, academic_year_id)
  WHERE deleted_at IS NULL AND status IN ('enrolled', 'active');

-- ─── 20260718000000_transport_active_assignment_unique_index.sql ───
-- R36: close the transport double-booking race.
--
-- createStudentAssignmentGuarded (backend
-- transport-assignment-idempotency.helper.ts) enforces the "one active
-- assignment per student" invariant via a check-then-insert inside a READ
-- COMMITTED transaction, plus a `catch P2002 -> 400` in the caller. But the
-- partial unique index it relies on (uniq_transport_active_student) was never
-- created — so two concurrent POST /transport/assignments for the same student
-- both pass the non-locking existence check (neither sees the other's
-- uncommitted insert) and both succeed, double-booking the student onto two
-- routes (getTransportStats.studentsUsingTransport then double-counts, and the
-- student is mis-routed). The P2002 catch was dead code with no constraint to
-- fire it.
--
-- This index makes the constraint real: at most one is_active = true
-- transport_assignments row per student. The loser of the race hits P2002 and
-- the caller returns 400. student_id is a globally-unique PK (one tenant per
-- student), so scoping the partial index on student_id alone is sufficient.
--
-- NOTE (owner): if any student already has >1 active assignment the build fails.
-- Pre-launch data is tiny; deactivate the duplicates (keep the earliest) first:
--   UPDATE public.transport_assignments t SET is_active = false
--   FROM public.transport_assignments k
--   WHERE t.student_id = k.student_id AND t.is_active AND k.is_active
--     AND t.created_at > k.created_at;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_transport_active_student
  ON public.transport_assignments (student_id)
  WHERE is_active = true;

-- ─── 20260718010000_subscription_payments_idempotency_unique_index.sql ───
-- R37: close the subscription-payment double-record race (HIGH, financial).
--
-- recordSubscriptionPayment (backend finance-platform-writes.service.ts) dedups
-- a repeated payment via a findFirst-then-create inside a READ COMMITTED
-- transaction plus a `catch P2002 -> return prior row`, referencing a partial
-- unique index on (tenant_id, invoice_id, payment_reference) WHERE
-- payment_reference IS NOT NULL (subscription-payment-idempotency.helper.ts) —
-- but the index was never created. Two concurrent POST
-- /finance/invoices/:id/payments with the same transactionId both pass the
-- non-locking dedup read (neither sees the other's uncommitted insert) and both
-- INSERT a 'completed' subscription_payments row; with no unique index neither
-- raises P2002 (dead catch), so the coverage aggregate double-counts and flips
-- the invoice to 'paid' on a phantom overpayment — one real payment recorded
-- twice, invoice mis-settled.
--
-- This index makes the dedup authoritative: the loser of the race hits P2002 and
-- the caller returns the winner's payment id. A NULL payment_reference (no
-- transactionId supplied) is exempt (NULLS DISTINCT), matching the catch guard
-- `&& dto.transactionId`.
--
-- NOTE (owner): if any (tenant_id, invoice_id, payment_reference) triple is
-- already duplicated the build fails; pre-launch data is tiny — dedupe first.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_subscription_payment_reference
  ON public.subscription_payments (tenant_id, invoice_id, payment_reference)
  WHERE payment_reference IS NOT NULL;

-- ─── 20260718020000_tvet_unit_instructor_unique_index.sql ───
-- R37: close the TVET unit-instructor double-assign race (LOW).
--
-- TvetUnitInstructorService.assign (backend tvet-unit-instructor.service.ts)
-- enforces "one assignment per (tenant, competency_unit, instructor)" via a
-- findFirst-then-create/reactivate inside a READ COMMITTED transaction plus a
-- `catch P2002 -> return existing`, referencing a unique index that was never
-- created. Two concurrent POST assign() for the same triple both miss the
-- non-locking findFirst and both INSERT an is_active=true row; with no unique
-- index neither raises P2002 (dead catch), so duplicate active assignments
-- commit, breaking the one-per-(unit,instructor) invariant.
--
-- A FULL unique on the triple is correct: assign() treats an existing INACTIVE
-- row as present and reactivates it (never inserts a second), so at most one row
-- per triple should exist, active or not. The loser of the race then hits P2002
-- and returns the winner's row.
--
-- NOTE (owner): if any triple is already duplicated the build fails; pre-launch
-- data is tiny — dedupe (keep the earliest / active row) first.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_tvet_unit_instructor
  ON public.tvet_unit_instructor_assignments (tenant_id, competency_unit_id, instructor_id);

-- ─── 20260718030000_academic_years_one_current_unique_index.sql ───
-- R38 (deterministic missing-unique-index drain): enforce "exactly one current
-- academic year per tenant". academic-years.service.ts create()/update() unset
-- is_current on the tenant's other years then write the target inside a READ
-- COMMITTED $transaction, and the code comment (R17-04) names this partial unique
-- index as the durable backstop — but it was never applied. Two concurrent
-- activations each unset the OTHER's not-yet-committed row and both commit
-- is_current=true → two current years, making downstream
-- findFirst({tenant_id,is_current:true}) (boarding/prefect/subject-combination/
-- activities) nondeterministic. With this index the losing activation fails
-- P2002 (mapped to 409 by the global prisma-error filter) instead.
--
-- NOTE (owner): if a tenant already has >1 is_current row the build fails; keep
-- the most-recent and unset the rest first.
CREATE UNIQUE INDEX IF NOT EXISTS academic_years_one_current_per_tenant
  ON public.academic_years (tenant_id)
  WHERE is_current = true;

-- ─── 20260718040000_library_reservations_active_unique_index.sql ───
-- R38 (deterministic missing-unique-index drain): enforce "one active
-- reservation per (book, student) per tenant". The library reserve path
-- (library.helpers.ts createActiveReservationGuarded + library-circulation)
-- dedups via findFirst-then-create inside a $transaction plus a P2002 catch that
-- returns the existing active row, referencing this partial unique index — but
-- it was never applied. Two concurrent reserve calls for the same (book,student)
-- both pass the non-locking findFirst and both INSERT status='active'; with no
-- unique index neither raises P2002 (dead catch), so a student double-holds a
-- title. With this index the loser hits P2002 and returns the existing row.
--
-- NOTE (owner): if a (book_id, student_id) pair already has >1 active reservation
-- the build fails; collapse duplicates (keep earliest) first.
CREATE UNIQUE INDEX IF NOT EXISTS uq_library_reservations_active
  ON public.library_reservations (book_id, student_id, tenant_id)
  WHERE status = 'active';

-- ─── 20260718050000_university_exam_invigilators_unique_index.sql ───
-- R38 (deterministic missing-unique-index drain): enforce "one invigilator
-- assignment per (slot, staff) per tenant". university-exam-venues.service.ts
-- assignInvigilator dedups via findFirst-then-create inside a $transaction plus a
-- P2002 catch -> ConflictException, referencing this partial unique index (named
-- in the code comment) — but it was never applied. Two concurrent assigns for
-- the same (tertiary_exam_timetable_id, staff_id) both pass the non-locking
-- findFirst and both INSERT; with no unique index neither raises P2002 (dead
-- catch), so the staff member is double-booked to invigilate one slot. With this
-- index the loser hits P2002 and the caller maps it to the same 409 Conflict.
--
-- NOTE (owner): if a (slot, staff) pair is already duplicated the build fails;
-- collapse duplicates first.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilators_slot_staff_key
  ON public.university_exam_invigilators (tenant_id, tertiary_exam_timetable_id, staff_id)
  WHERE tertiary_exam_timetable_id IS NOT NULL AND staff_id IS NOT NULL;

-- ─── 20260718060000_club_memberships_unique_index.sql ───
-- R39 (missing-unique-index variant — INERT existing index): enforce "one
-- membership per (club, student)". jss-club-membership.service.ts joinClub dedups
-- via a non-locking findFirst on (club_id, student_id, tenant_id) then create,
-- and the schema has @@unique([club_id, student_id, academic_year_id]) — but
-- joinClub NEVER sets academic_year_id (always NULL), and Postgres treats NULLs
-- as distinct in a standard unique index, so that constraint is INERT for the
-- (club, student) invariant. Two concurrent joins both pass the findFirst and
-- both insert a duplicate membership (which also double-counts against
-- student_clubs.max_members). club_memberships is hard-deleted on leave (no
-- deleted_at), so a plain unique on (club_id, student_id) is correct; the loser
-- of the race then hits P2002 (mapped to 409 by the global prisma-error filter).
--
-- NOTE (owner): if a (club_id, student_id) pair is already duplicated the build
-- fails; collapse duplicates first.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_club_membership_student
  ON public.club_memberships (club_id, student_id);

-- ─── 20260719000000_student_course_enrollments_active_unique_index.sql ───
-- R45 (concurrency-cas): enforce "one ACTIVE (status='enrolled') enrollment per
-- (tenant, student, course, semester)" on student_course_enrollments. Both enrol
-- paths — SubjectsEnrollmentsService.enroll (semester_id NULL) and
-- GradesEnrollmentsService.createEnrollment (semester_id set) — do a NON-atomic
-- findFirst→create with no unique constraint (schema had only @@index([tenant_id])).
-- Two concurrent enrols for the same natural key both pass the non-locking
-- findFirst and both INSERT status='enrolled' → roster inflation / ghost
-- enrollment (grades path double-counts GPA credit hours). Both services now
-- resolve the race via insertEnrollmentIdempotent's P2002 catch referencing THIS
-- index (returns the concurrent winner's row instead of a 500/duplicate).
--
-- NULLS NOT DISTINCT (Postgres 15+) makes the subject-enrollment rows (semester_id
-- IS NULL) collide too — otherwise Postgres treats every NULL semester as
-- distinct and the subjects path would remain unprotected.
--
-- Dedup existing active duplicates first (keep the earliest per natural key,
-- soft-withdraw the rest) so CREATE UNIQUE INDEX does not fail on legacy data the
-- pre-fix race may already have produced.

BEGIN;

WITH ranked AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY tenant_id, student_id, course_id, semester_id
           ORDER BY created_at ASC, id ASC
         ) AS rn
  FROM public.student_course_enrollments
  WHERE status = 'enrolled'
)
UPDATE public.student_course_enrollments e
SET status = 'withdrawn', updated_at = now()
FROM ranked r
WHERE e.id = r.id AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS student_course_enrollments_active_unique
  ON public.student_course_enrollments (
    tenant_id, student_id, course_id, semester_id
  )
  NULLS NOT DISTINCT
  WHERE status = 'enrolled';

COMMIT;

-- ─── 20260719010000_terms_one_current_unique_index.sql ───
-- R17-04 (deterministic missing-unique-index drain): enforce "exactly one
-- current term per tenant". terms.service.ts create()/update() unset is_current
-- on the tenant's other terms then write the target inside a READ COMMITTED
-- $transaction, mirroring academic-years.service.ts — but two concurrent
-- activations can each unset the OTHER's not-yet-committed row and both commit
-- is_current=true → two current terms, making downstream
-- findFirst({tenant_id,is_current:true}) nondeterministic. With this partial
-- unique index the losing activation fails P2002 (mapped to 409 by the global
-- prisma-error filter) instead of producing a second current term. Mirrors
-- 20260718030000_academic_years_one_current_unique_index.sql.
--
-- OWNER-GATED: apply via `supabase db push`. Dedupe first so the CREATE UNIQUE
-- INDEX does not fail on tenants that already hold >1 current term: keep the
-- most-recently-created current term per tenant, unset is_current on the rest.
UPDATE public.terms t
SET is_current = false
WHERE t.is_current = true
  AND t.id <> (
    SELECT keep.id
    FROM public.terms keep
    WHERE keep.tenant_id = t.tenant_id
      AND keep.is_current = true
    ORDER BY keep.created_at DESC, keep.id DESC
    LIMIT 1
  );

CREATE UNIQUE INDEX IF NOT EXISTS terms_one_current_per_tenant
  ON public.terms (tenant_id)
  WHERE is_current = true;

-- ─── 20260719020000_event_attendees_unique_rsvp.sql ───
-- Enforce one live self-RSVP row per (tenant, event, user) to close the TOCTOU
-- race in MiscEventsRsvpService.rsvp() where two concurrent RSVPs both see no
-- existing row and both INSERT, duplicating event_attendees. The service already
-- catches the P2002 this index raises and collapses the loser onto the winner.
--
-- user_id is nullable (org/role-typed attendees carry no user); those rows must
-- not collide with one another, so scope the index to live self-RSVP rows only
-- (user_id IS NOT NULL) rather than using NULLS NOT DISTINCT.

-- 1. Dedup any existing live duplicates first: keep the earliest-created row per
--    (tenant_id, event_id, user_id), soft-delete the rest so the unique index
--    can be created.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY tenant_id, event_id, user_id
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM public.event_attendees
  WHERE deleted_at IS NULL
    AND user_id IS NOT NULL
)
UPDATE public.event_attendees ea
SET deleted_at = now(),
    updated_at = now()
FROM ranked
WHERE ea.id = ranked.id
  AND ranked.rn > 1;

-- 2. Partial unique index: one live self-RSVP per user per event per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS event_attendees_live_self_rsvp_key
  ON public.event_attendees (tenant_id, event_id, user_id)
  WHERE deleted_at IS NULL AND user_id IS NOT NULL;

-- ─── 20260719030000_household_students_unique.sql ───
-- Enforce "one active link per (tenant, household, student)" on
-- public.household_students. MiscHouseholdStudentsService.linkStudent dedups via
-- a non-locking findFirst on (tenant_id, household_id, student_id) WHERE
-- deleted_at IS NULL, then create — NON-atomic, so two concurrent link POSTs
-- both read null and both INSERT a duplicate active row. There is no DB
-- constraint backing the natural key. A partial unique index (scoped to
-- non-deleted rows, since links are soft-deleted via deleted_at) enforces it;
-- the loser of the race then hits P2002 and returns the winner's row
-- idempotently (see linkStudent).
--
-- Dedup existing duplicates first: keep the earliest-created active link per
-- (tenant_id, household_id, student_id), soft-delete the rest.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY tenant_id, household_id, student_id
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM public.household_students
  WHERE deleted_at IS NULL
)
UPDATE public.household_students hs
SET deleted_at = now()
FROM ranked
WHERE hs.id = ranked.id
  AND ranked.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS household_students_active_unique
  ON public.household_students (tenant_id, household_id, student_id)
  WHERE deleted_at IS NULL;

-- ─── 20260720000000_tenant_usage_snapshots_unique_day.sql ───
-- R67: tenant_usage_snapshots must hold at most one row per (tenant_id,
-- snapshot_date).
--
-- The compute-usage-snapshot edge function previously bare-inserted a row on
-- every call, so a double-click / retry / polling script produced duplicate
-- same-day rows. billing-usage-history.service (findMany orderBy snapshot_date
-- desc, take:6, documented "one row per snapshot_date") and
-- organization-billing-read.listUsage both assume a single point per date, so
-- duplicates render short/duplicated usage history on the owner billing chart.
--
-- The edge function now writes idempotently (update-the-day's-row-else-insert);
-- this index makes that atomic and blocks any future duplicate at the DB level.

-- 1. Collapse existing duplicates, keeping the most-recently-created row per
--    (tenant_id, snapshot_date).
DELETE FROM public.tenant_usage_snapshots t
USING (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY tenant_id, snapshot_date
           ORDER BY created_at DESC, id DESC
         ) AS rn
  FROM public.tenant_usage_snapshots
) d
WHERE t.id = d.id
  AND d.rn > 1;

-- 2. Enforce one snapshot per tenant per day going forward.
CREATE UNIQUE INDEX IF NOT EXISTS ux_tenant_usage_snapshots_tenant_day
  ON public.tenant_usage_snapshots (tenant_id, snapshot_date);

-- ─── 20260720010000_immunization_records_unique.sql ───
-- R69: at most one immunization record per
-- (tenant_id, student_id, vaccine_name, dose_number, administration_date).
--
-- immunizations.service.create previously did a plain findFirst→create with no
-- @@unique backstop, so a concurrent double-submit (nurse double-click / offline
-- replay) let both requests miss the read and both INSERT a duplicate vaccination
-- row, inflating immunization-coverage stats and duplicating the medical record.
-- The service now serializes the read-then-create with a tx-scoped advisory
-- lock; this unique index is the durable DB backstop that closes the residual
-- cross-connection/instance TOCTOU and blocks any future duplicate.
--
-- dose_number is nullable and Postgres treats NULLs as DISTINCT in a plain
-- unique index, so COALESCE(dose_number, -1) makes two null-dose rows for the
-- same natural key collide.

-- 1. Collapse existing duplicates, keeping the earliest-created row per key.
DELETE FROM public.immunization_records t
USING (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY tenant_id, student_id, vaccine_name,
                        COALESCE(dose_number, -1), administration_date
           ORDER BY created_at ASC, id ASC
         ) AS rn
  FROM public.immunization_records
) d
WHERE t.id = d.id
  AND d.rn > 1;

-- 2. Enforce uniqueness on the natural key.
CREATE UNIQUE INDEX IF NOT EXISTS ux_immunization_records_natural_key
  ON public.immunization_records
     (tenant_id, student_id, vaccine_name, COALESCE(dose_number, -1), administration_date);

-- ─── 20260726140000_drop_duplicate_indexes_v3.sql ───
-- Drop two exactly-duplicated indexes flagged WARN by the Supabase performance
-- advisor. A duplicate index costs write amplification on every INSERT/UPDATE and
-- storage, and buys nothing — the planner can only use one.
--
-- Provenance (verified via pg_get_indexdef; both pairs are byte-identical, neither
-- is UNIQUE, and neither backs a constraint, so dropping one of each cannot remove
-- a constraint):
--
--   boarding_houses (tenant_id)
--     KEEP  idx_boarding_houses_tenant_id  — 20260117000007_add_fk_indexes.sql (original)
--     DROP  idx_boarding_houses_tenant     — 20260612030000_warden_dashboard.sql
--                                            re-created the same index under a new name
--
--   store_transactions (created_at DESC)
--     KEEP  idx_store_transactions_date    — 20260117000000_baseline.sql (original)
--     DROP  idx_store_transactions_created — 20260612020000_stores_dashboard.sql
--                                            re-created the same index under a new name
--
-- The ORIGINAL name is kept in each pair so the surviving index matches the
-- migration that first established it. The two later migrations used
-- CREATE INDEX IF NOT EXISTS, which is why the redundancy was silent: the second
-- statement did not error, it just added a second index on the same expression.
--
-- Safe to re-run: IF EXISTS.

DROP INDEX IF EXISTS public.idx_boarding_houses_tenant;
DROP INDEX IF EXISTS public.idx_store_transactions_created;
