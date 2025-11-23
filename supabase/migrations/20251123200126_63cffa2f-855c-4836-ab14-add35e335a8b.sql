-- Continue comprehensive schema alignment: fix nullability and missing columns

-- Fix subscription_plans nullability
ALTER TABLE subscription_plans 
  ALTER COLUMN monthly_price SET NOT NULL,
  ALTER COLUMN annual_price SET NOT NULL,
  ALTER COLUMN max_students SET NOT NULL,
  ALTER COLUMN max_teachers SET NOT NULL,
  ALTER COLUMN max_classes SET NOT NULL;

-- Update any null values with defaults before setting NOT NULL
UPDATE subscription_plans SET monthly_price = 0 WHERE monthly_price IS NULL;
UPDATE subscription_plans SET annual_price = 0 WHERE annual_price IS NULL;
UPDATE subscription_plans SET max_students = 0 WHERE max_students IS NULL;
UPDATE subscription_plans SET max_teachers = 0 WHERE max_teachers IS NULL;
UPDATE subscription_plans SET max_classes = 0 WHERE max_classes IS NULL;

-- Fix impersonation_sessions
ALTER TABLE impersonation_sessions
  ALTER COLUMN expires_at SET NOT NULL;

UPDATE impersonation_sessions 
SET expires_at = (started_at + INTERVAL '1 hour') 
WHERE expires_at IS NULL;

-- Fix otp_verifications structure to match code expectations
ALTER TABLE otp_verifications DROP COLUMN IF EXISTS provider CASCADE;
ALTER TABLE otp_verifications DROP COLUMN IF EXISTS code CASCADE;
ALTER TABLE otp_verifications DROP COLUMN IF EXISTS phone CASCADE;

ALTER TABLE otp_verifications
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'sms',
  ADD COLUMN IF NOT EXISTS phone TEXT;

-- Ensure code_hash exists
ALTER TABLE otp_verifications
  ADD COLUMN IF NOT EXISTS code_hash TEXT;

-- Fix security_audit_log to match code expectations
ALTER TABLE security_audit_log
  ADD COLUMN IF NOT EXISTS event_type TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS severity TEXT DEFAULT 'info';

UPDATE security_audit_log 
SET event_type = 'unknown' 
WHERE event_type IS NULL;

UPDATE security_audit_log 
SET description = '' 
WHERE description IS NULL;

ALTER TABLE security_audit_log
  ALTER COLUMN event_type SET NOT NULL,
  ALTER COLUMN description SET NOT NULL;

-- Fix guardians nullability
ALTER TABLE guardians
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN phone DROP NOT NULL;

-- Add missing columns to profiles if needed
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS role TEXT;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_otp_verifications_phone ON otp_verifications(phone_number);
CREATE INDEX IF NOT EXISTS idx_otp_verifications_verification_id ON otp_verifications(verification_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_event_type ON security_audit_log(event_type);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_tenant_id ON security_audit_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_admin ON impersonation_sessions(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_target ON impersonation_sessions(target_user_id);

-- Add RLS policies for new tables if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'otp_verifications' 
    AND policyname = 'Users can manage own OTP verifications'
  ) THEN
    CREATE POLICY "Users can manage own OTP verifications"
      ON otp_verifications
      FOR ALL
      USING (phone_number IN (SELECT phone FROM profiles WHERE id = auth.uid()))
      WITH CHECK (phone_number IN (SELECT phone FROM profiles WHERE id = auth.uid()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'security_audit_log' 
    AND policyname = 'Admins view audit logs'
  ) THEN
    CREATE POLICY "Admins view audit logs"
      ON security_audit_log
      FOR SELECT
      USING (
        tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid())
        AND has_role(auth.uid(), 'admin'::app_role)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'impersonation_sessions' 
    AND policyname = 'Platform admins manage impersonation'
  ) THEN
    CREATE POLICY "Platform admins manage impersonation"
      ON impersonation_sessions
      FOR ALL
      USING (has_role(auth.uid(), 'platform_admin'::app_role));
  END IF;
END $$;

-- Ensure RLS is enabled
ALTER TABLE otp_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE impersonation_sessions ENABLE ROW LEVEL SECURITY;