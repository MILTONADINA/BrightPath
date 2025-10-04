-- =====================================================
-- PRODUCTION READINESS: Critical Database Migrations
-- =====================================================

-- 1. Pricing Tiers Table (CFG-001)
CREATE TABLE IF NOT EXISTS public.pricing_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  display_name text NOT NULL,
  price_monthly numeric NOT NULL,
  price_annual numeric,
  currency text NOT NULL DEFAULT 'KES',
  max_students integer,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pricing_tiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active pricing tiers"
  ON public.pricing_tiers FOR SELECT
  USING (is_active = true);

CREATE POLICY "Vendors manage pricing tiers"
  ON public.pricing_tiers FOR ALL
  USING (has_role(auth.uid(), 'vendor'::app_role));

-- Insert default pricing tiers
INSERT INTO public.pricing_tiers (name, display_name, price_monthly, price_annual, currency, max_students, features, display_order)
VALUES
  ('free', 'Free', 0, 0, 'KES', 50, '["Up to 50 students", "Basic reports", "Email support", "Single school"]'::jsonb, 1),
  ('silver', 'Silver', 15000, 150000, 'KES', 500, '["Up to 500 students", "Advanced analytics", "SMS notifications", "Priority support"]'::jsonb, 2),
  ('gold', 'Gold', 35000, 350000, 'KES', 2000, '["Up to 2,000 students", "Mobile money", "WhatsApp integration", "Custom reports"]'::jsonb, 3)
ON CONFLICT DO NOTHING;

-- 2. Student PIN Verification Table (IMPL-001)
CREATE TABLE IF NOT EXISTS public.student_pin_verification (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  pin_hash text NOT NULL,
  date_of_birth date NOT NULL,
  last_verified_at timestamptz,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(student_id)
);

ALTER TABLE public.student_pin_verification ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can verify own PIN"
  ON public.student_pin_verification FOR SELECT
  USING (student_id IN (
    SELECT id FROM public.students WHERE profile_id = auth.uid()
  ));

CREATE POLICY "Admins manage student PINs"
  ON public.student_pin_verification FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'principal'::app_role));

-- Function to verify student PIN
CREATE OR REPLACE FUNCTION public.verify_student_pin(
  p_admission_number text,
  p_pin text,
  p_date_of_birth date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student_id uuid;
  v_pin_hash text;
  v_failed_attempts integer;
  v_locked_until timestamptz;
BEGIN
  -- Find student by admission number
  SELECT s.id INTO v_student_id
  FROM students s
  WHERE s.admission_number = p_admission_number;

  IF v_student_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Student not found');
  END IF;

  -- Check PIN verification record
  SELECT pin_hash, failed_attempts, locked_until
  INTO v_pin_hash, v_failed_attempts, v_locked_until
  FROM student_pin_verification
  WHERE student_id = v_student_id;

  -- Check if locked
  IF v_locked_until IS NOT NULL AND v_locked_until > now() THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Account locked due to too many failed attempts',
      'lockedUntil', v_locked_until
    );
  END IF;

  -- Verify PIN and DOB
  IF v_pin_hash IS NOT NULL AND 
     crypt(p_pin, v_pin_hash) = v_pin_hash AND
     EXISTS(SELECT 1 FROM profiles WHERE id = (SELECT profile_id FROM students WHERE id = v_student_id) AND date_of_birth = p_date_of_birth) THEN
    
    -- Reset failed attempts on success
    UPDATE student_pin_verification
    SET failed_attempts = 0,
        locked_until = NULL,
        last_verified_at = now()
    WHERE student_id = v_student_id;

    RETURN jsonb_build_object('success', true, 'studentId', v_student_id);
  ELSE
    -- Increment failed attempts
    v_failed_attempts := COALESCE(v_failed_attempts, 0) + 1;
    
    IF v_failed_attempts >= 5 THEN
      -- Lock account for 15 minutes
      UPDATE student_pin_verification
      SET failed_attempts = v_failed_attempts,
          locked_until = now() + interval '15 minutes'
      WHERE student_id = v_student_id;
      
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Too many failed attempts. Account locked for 15 minutes',
        'lockedUntil', now() + interval '15 minutes'
      );
    ELSE
      UPDATE student_pin_verification
      SET failed_attempts = v_failed_attempts
      WHERE student_id = v_student_id;
      
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Invalid PIN or date of birth',
        'attemptsRemaining', 5 - v_failed_attempts
      );
    END IF;
  END IF;
END;
$$;

-- 3. Add indexes for performance (PERF-001, PERF-002)
CREATE INDEX IF NOT EXISTS idx_grades_student_assessment ON public.grades(student_id, assessment_id);
CREATE INDEX IF NOT EXISTS idx_grades_assessment ON public.grades(assessment_id);
CREATE INDEX IF NOT EXISTS idx_invoices_student_term ON public.invoices(student_id, term_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status_due ON public.invoices(status, due_date) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_attendance_records_session ON public.attendance_records(session_id);
CREATE INDEX IF NOT EXISTS idx_activities_user_created ON public.activities(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_status ON public.notifications(recipient_id, status);

-- 4. Add missing foreign key constraints with proper ON DELETE actions (DATA-001)
DO $$ 
BEGIN
  -- assessments -> courses (SET NULL to preserve historical data)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'assessments_course_id_fkey'
  ) THEN
    ALTER TABLE public.assessments 
    ADD CONSTRAINT assessments_course_id_fkey 
    FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE SET NULL;
  END IF;

  -- assessments -> class_sections
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'assessments_class_section_id_fkey'
  ) THEN
    ALTER TABLE public.assessments 
    ADD CONSTRAINT assessments_class_section_id_fkey 
    FOREIGN KEY (class_section_id) REFERENCES public.class_sections(id) ON DELETE CASCADE;
  END IF;

  -- assessments -> academic_years (via term_id)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'assessments_term_id_fkey'
  ) THEN
    ALTER TABLE public.assessments 
    ADD CONSTRAINT assessments_term_id_fkey 
    FOREIGN KEY (term_id) REFERENCES public.academic_years(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 5. Add trigger to update updated_at on pricing_tiers
CREATE TRIGGER update_pricing_tiers_updated_at
  BEFORE UPDATE ON public.pricing_tiers
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 6. Add trigger to update updated_at on student_pin_verification
CREATE TRIGGER update_student_pin_verification_updated_at
  BEFORE UPDATE ON public.student_pin_verification
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();