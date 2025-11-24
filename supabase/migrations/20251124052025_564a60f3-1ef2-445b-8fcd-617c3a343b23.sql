-- Phase 0 DB alignment: enrollment history, OTP, subscription plans
BEGIN;

-- 1) Create enrollment_history table used by enrollmentHistory.ts
CREATE TABLE IF NOT EXISTS public.enrollment_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  class_section_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  exited_at timestamptz NULL,
  is_repeat boolean NOT NULL DEFAULT false,
  is_transfer boolean NOT NULL DEFAULT false,
  exit_reason text NULL,
  transfer_from_class_id uuid NULL,
  house text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- FKs (use IF NOT EXISTS pattern via DO block)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'enrollment_history_student_id_fkey'
  ) THEN
    ALTER TABLE public.enrollment_history
      ADD CONSTRAINT enrollment_history_student_id_fkey
      FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'enrollment_history_class_section_id_fkey'
  ) THEN
    ALTER TABLE public.enrollment_history
      ADD CONSTRAINT enrollment_history_class_section_id_fkey
      FOREIGN KEY (class_section_id) REFERENCES public.class_sections(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'enrollment_history_tenant_id_fkey'
  ) THEN
    ALTER TABLE public.enrollment_history
      ADD CONSTRAINT enrollment_history_tenant_id_fkey
      FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Indexes for common access patterns
CREATE INDEX IF NOT EXISTS idx_enrollment_history_tenant_id
  ON public.enrollment_history(tenant_id);

CREATE INDEX IF NOT EXISTS idx_enrollment_history_student_id
  ON public.enrollment_history(student_id);

CREATE INDEX IF NOT EXISTS idx_enrollment_history_class_section_id
  ON public.enrollment_history(class_section_id);

-- RLS: strict tenant isolation + authenticated only
ALTER TABLE public.enrollment_history ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'enrollment_history'
      AND policyname = 'deny_unauthenticated_enrollment_history'
  ) THEN
    CREATE POLICY "deny_unauthenticated_enrollment_history"
      ON public.enrollment_history
      AS RESTRICTIVE
      FOR ALL
      USING (auth.uid() IS NOT NULL)
      WITH CHECK (auth.uid() IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'enrollment_history'
      AND policyname = 'staff_manage_enrollment_history'
  ) THEN
    CREATE POLICY "staff_manage_enrollment_history"
      ON public.enrollment_history
      FOR ALL
      USING (
        tenant_id = public.get_user_tenant(auth.uid())
        AND (
          public.has_role(auth.uid(), 'admin'::app_role)
          OR public.has_role(auth.uid(), 'principal'::app_role)
          OR public.has_role(auth.uid(), 'teacher'::app_role)
        )
      )
      WITH CHECK (
        tenant_id = public.get_user_tenant(auth.uid())
        AND (
          public.has_role(auth.uid(), 'admin'::app_role)
          OR public.has_role(auth.uid(), 'principal'::app_role)
          OR public.has_role(auth.uid(), 'teacher'::app_role)
        )
      );
  END IF;
END $$;

-- updated_at trigger
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.enrollment_history'::regclass
      AND tgname = 'trg_enrollment_history_updated_at'
  ) THEN
    CREATE TRIGGER trg_enrollment_history_updated_at
      BEFORE UPDATE ON public.enrollment_history
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

-- 2) get_current_class(p_student_id) function used by EnrollmentHistory service
CREATE OR REPLACE FUNCTION public.get_current_class(p_student_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT class_section_id
  FROM public.enrollment_history
  WHERE student_id = p_student_id
    AND exited_at IS NULL
  ORDER BY enrolled_at DESC
  LIMIT 1;
$$;

-- 3) Align otp_verifications table with OTPService expectations
-- Add id primary key if missing, and relax legacy required columns
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'otp_verifications' AND column_name = 'id'
  ) THEN
    ALTER TABLE public.otp_verifications
      ADD COLUMN id uuid PRIMARY KEY DEFAULT gen_random_uuid();
  END IF;
END $$;

-- Make phone_number and code_hash optional with safe defaults so inserts
-- that only specify code / phone / provider still type-check
ALTER TABLE public.otp_verifications
  ALTER COLUMN phone_number SET DEFAULT '',
  ALTER COLUMN code_hash SET DEFAULT '';

-- 4) Align subscription_plans numeric fields with SubscriptionManager expectations
-- Ensure sensible defaults so inserts can omit these fields
ALTER TABLE public.subscription_plans
  ALTER COLUMN monthly_price SET DEFAULT 0,
  ALTER COLUMN annual_price SET DEFAULT 0,
  ALTER COLUMN max_classes SET DEFAULT 0,
  ALTER COLUMN max_students SET DEFAULT 0,
  ALTER COLUMN max_teachers SET DEFAULT 0;

COMMIT;