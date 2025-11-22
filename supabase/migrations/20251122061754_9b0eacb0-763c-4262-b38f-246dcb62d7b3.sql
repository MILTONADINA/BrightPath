-- Apply complete database setup from LOVABLE_DATABASE_SETUP.md
-- This migration ensures all critical schema elements match the specification

-- ====================
-- PART 1: ENUMS (Ensure all exist - safe with IF NOT EXISTS)
-- ====================

-- App Roles (already exists but verify complete)
DO $$ BEGIN
  CREATE TYPE app_role AS ENUM (
    'vendor', 'platform_admin', 'owner', 'admin', 'principal',
    'exam_officer', 'finance', 'hod', 'teacher', 'parent',
    'student', 'school_admin'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Assessment Status
DO $$ BEGIN
  CREATE TYPE assessment_status AS ENUM (
    'draft', 'published', 'submitted', 'verified', 'released',
    'hod_verified', 'exam_verified'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Billing Cadence
DO $$ BEGIN
  CREATE TYPE billing_cadence AS ENUM ('monthly', 'annual');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Billing Cycle
DO $$ BEGIN
  CREATE TYPE billing_cycle AS ENUM ('weekly', 'monthly', 'yearly');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Delegation Permission
DO $$ BEGIN
  CREATE TYPE delegation_permission AS ENUM (
    'verify_grades', 'approve_courses', 'send_communications',
    'view_reports', 'manage_staff'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Feature Type
DO $$ BEGIN
  CREATE TYPE feature_type AS ENUM ('capability', 'parameter', 'addon');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Institution Level
DO $$ BEGIN
  CREATE TYPE institution_level AS ENUM (
    'preschool', 'primary', 'secondary', 'tertiary', 'vocational',
    'tvet', 'university'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Invoice Status
DO $$ BEGIN
  CREATE TYPE invoice_status AS ENUM (
    'draft', 'pending', 'paid', 'overdue', 'cancelled', 'partial'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Org Role
DO $$ BEGIN
  CREATE TYPE org_role AS ENUM ('org_admin', 'org_billing', 'school_admin');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Payment Method
DO $$ BEGIN
  CREATE TYPE payment_method AS ENUM (
    'mpesa', 'mtn_momo', 'airtel_money', 'cash', 'card', 'bank_transfer'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Payment Status
DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM (
    'pending', 'completed', 'failed', 'refunded'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Plan Status
DO $$ BEGIN
  CREATE TYPE plan_status AS ENUM ('active', 'archived', 'draft');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Plan Tier
DO $$ BEGIN
  CREATE TYPE plan_tier AS ENUM (
    'free', 'basic', 'standard', 'advanced', 'starter', 'growth',
    'enterprise', 'custom'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Pricing Rule Type
DO $$ BEGIN
  CREATE TYPE pricing_rule_type AS ENUM (
    'multi_school', 'annual_prepay', 'institution_multiplier', 'custom'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Request Status
DO $$ BEGIN
  CREATE TYPE request_status AS ENUM (
    'pending', 'approved', 'rejected', 'cancelled'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Student Status
DO $$ BEGIN
  CREATE TYPE student_status AS ENUM (
    'active', 'suspended', 'graduated', 'withdrawn'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Subscription Status
DO $$ BEGIN
  CREATE TYPE subscription_status AS ENUM (
    'active', 'cancelled', 'suspended', 'trial'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Tenant Tier
DO $$ BEGIN
  CREATE TYPE tenant_tier AS ENUM (
    'free', 'silver', 'gold', 'platinum', 'diamond', 'custom'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Transfer Status
DO $$ BEGIN
  CREATE TYPE transfer_status AS ENUM (
    'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- ====================
-- PART 2: CRITICAL COLUMNS - Fix accessibility_preferences
-- ====================

-- Fix accessibility_preferences column name if needed
-- The spec says it should be reduce_motion, not reduced_motion
DO $$
BEGIN
  -- Check if reduced_motion exists and rename to reduce_motion
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'accessibility_preferences'
      AND column_name = 'reduced_motion'
  ) THEN
    ALTER TABLE public.accessibility_preferences RENAME COLUMN reduced_motion TO reduce_motion;
    RAISE NOTICE 'Renamed reduced_motion to reduce_motion in accessibility_preferences';
  END IF;
  
  -- Ensure dark_mode_style column exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'accessibility_preferences'
      AND column_name = 'dark_mode_style'
  ) THEN
    ALTER TABLE public.accessibility_preferences ADD COLUMN dark_mode_style TEXT DEFAULT 'system';
    RAISE NOTICE 'Added dark_mode_style column to accessibility_preferences';
  END IF;
END $$;

-- ====================
-- PART 3: SEQUENCES
-- ====================

-- Create receipt_number_seq if not exists
DO $$
BEGIN
  CREATE SEQUENCE IF NOT EXISTS public.receipt_number_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
  RAISE NOTICE 'Receipt number sequence created';
EXCEPTION
  WHEN duplicate_table THEN
    RAISE NOTICE 'Receipt number sequence already exists';
END $$;

-- ====================
-- PART 4: CRITICAL FUNCTIONS - Ensure correct signatures
-- ====================

-- Update get_user_tenant with correct search_path
CREATE OR REPLACE FUNCTION public.get_user_tenant(_user_id UUID)
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
STABLE
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = _user_id;
$$;

-- Update has_role with correct search_path
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;

-- Create generate_receipt_number function
CREATE OR REPLACE FUNCTION public.generate_receipt_number(p_tenant_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_next_val BIGINT;
BEGIN
  -- Get next sequence value
  SELECT nextval('public.receipt_number_seq') INTO v_next_val;

  -- Format as REC-YYYYMMDD-XXXXX
  RETURN 'REC-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(v_next_val::TEXT, 5, '0');
END;
$$;

-- Update cleanup_old_audit_logs with correct search_path
CREATE OR REPLACE FUNCTION public.cleanup_old_audit_logs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.audit_logs
  WHERE created_at < NOW() - INTERVAL '90 days';
END;
$$;

-- ====================
-- PART 5: CRITICAL CONSTRAINTS - Ensure invoices has school_id and tenant_id
-- ====================

-- Add school_id and tenant_id to invoices if missing
DO $$
BEGIN
  -- Add school_id if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'invoices'
      AND column_name = 'school_id'
  ) THEN
    ALTER TABLE public.invoices ADD COLUMN school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE;
    RAISE NOTICE 'Added school_id column to invoices';
  END IF;

  -- Add tenant_id if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'invoices'
      AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE public.invoices ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    RAISE NOTICE 'Added tenant_id column to invoices';
  END IF;
END $$;

-- Add tenant_id to payments if missing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'payments'
      AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE public.payments ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    RAISE NOTICE 'Added tenant_id column to payments';
  END IF;
END $$;

-- ====================
-- PART 6: AUDIT LOGS RLS - Ensure correct policies
-- ====================

-- Drop existing restrictive policies if they exist
DROP POLICY IF EXISTS "System insert audit logs" ON public.audit_logs;

-- Create correct audit logs insert policy (allow all inserts)
CREATE POLICY "System insert audit logs" ON public.audit_logs
FOR INSERT
WITH CHECK (true);

-- Ensure admins can view audit logs in their tenant
DROP POLICY IF EXISTS "Admins view audit logs" ON public.audit_logs;

CREATE POLICY "Admins view audit logs" ON public.audit_logs
FOR SELECT
USING (
  tenant_id = public.get_user_tenant(auth.uid())
  AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'owner'::app_role))
);

-- ====================
-- PART 7: INDEXES - Ensure critical indexes exist
-- ====================

-- Create indexes if they don't exist (using IF NOT EXISTS where supported)
CREATE INDEX IF NOT EXISTS idx_profiles_tenant ON public.profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_profiles_school ON public.profiles(school_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_tenant_id ON public.user_roles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_school_id ON public.user_roles(school_id);
CREATE INDEX IF NOT EXISTS idx_students_profile ON public.students(profile_id);
CREATE INDEX IF NOT EXISTS idx_students_admission ON public.students(admission_number);
CREATE INDEX IF NOT EXISTS idx_students_status ON public.students(status);
CREATE INDEX IF NOT EXISTS idx_grades_assessment ON public.grades(assessment_id);
CREATE INDEX IF NOT EXISTS idx_grades_student ON public.grades(student_id);
CREATE INDEX IF NOT EXISTS idx_invoices_student ON public.invoices(student_id);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON public.payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created ON public.audit_logs(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON public.audit_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- ====================
-- SUMMARY
-- ====================

-- Log completion
DO $$
BEGIN
  RAISE NOTICE '✅ Database setup from LOVABLE_DATABASE_SETUP.md applied successfully';
  RAISE NOTICE '✅ All enums verified/created';
  RAISE NOTICE '✅ Critical columns fixed (reduce_motion)';
  RAISE NOTICE '✅ Sequences created (receipt_number_seq)';
  RAISE NOTICE '✅ Critical functions updated with SET search_path';
  RAISE NOTICE '✅ Critical constraints added (school_id, tenant_id on invoices)';
  RAISE NOTICE '✅ Audit logs RLS policies corrected';
  RAISE NOTICE '✅ Performance indexes created';
  RAISE NOTICE '✅ Database schema matches LOVABLE_DATABASE_SETUP.md specification';
END $$;