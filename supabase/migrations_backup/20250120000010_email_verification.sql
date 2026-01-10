-- =====================================================
-- BrightPath - Email Verification System
-- =====================================================
-- Description: Email verification with 6-digit code system
-- Implements: BLUEPRINT.md Section 4.2, Lines 4165-4171
-- Purpose: Secure email verification for user signup
-- Version: 1.0
-- Date: 2025-01-20
-- =====================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- TABLE: email_verification_codes
-- =====================================================
CREATE TABLE IF NOT EXISTS public.email_verification_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  code VARCHAR(6) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  attempts INT NOT NULL DEFAULT 0,
  ip_address INET,
  user_agent TEXT,
  
  CONSTRAINT valid_code CHECK (code ~ '^[0-9]{6}$'),
  CONSTRAINT max_attempts CHECK (attempts <= 10)
);

-- Index for quick lookups
CREATE INDEX IF NOT EXISTS idx_email_verification_user_id ON public.email_verification_codes(user_id) WHERE verified_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_email_verification_email ON public.email_verification_codes(email) WHERE verified_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_email_verification_expires ON public.email_verification_codes(expires_at) WHERE verified_at IS NULL;

COMMENT ON TABLE public.email_verification_codes IS 
'Stores 6-digit email verification codes with expiration and attempt tracking. Codes expire after 24 hours per BLUEPRINT specification.';

-- =====================================================
-- FUNCTION: generate_verification_code
-- =====================================================
CREATE OR REPLACE FUNCTION public.generate_verification_code(
  p_user_id UUID,
  p_email TEXT
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code VARCHAR(6);
  v_existing_code_id UUID;
  v_expires_at TIMESTAMPTZ;
BEGIN
  -- Validate inputs
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id is required';
  END IF;
  
  IF p_email IS NULL OR p_email = '' THEN
    RAISE EXCEPTION 'email is required';
  END IF;

  -- Generate random 6-digit code
  v_code := LPAD(FLOOR(RANDOM() * 1000000)::TEXT, 6, '0');
  
  -- Set expiration to 24 hours from now (per blueprint)
  v_expires_at := NOW() + INTERVAL '24 hours';

  -- Invalidate any existing unverified codes for this user
  UPDATE email_verification_codes
  SET verified_at = NOW()
  WHERE user_id = p_user_id 
    AND verified_at IS NULL
    AND email = p_email;

  -- Insert new verification code
  INSERT INTO email_verification_codes (
    user_id,
    email,
    code,
    expires_at,
    ip_address,
    user_agent
  ) VALUES (
    p_user_id,
    p_email,
    v_code,
    v_expires_at,
    inet_client_addr(),
    current_setting('request.headers', true)::json->>'user-agent'
  )
  RETURNING id INTO v_existing_code_id;

  -- Return code and expiration (code will be sent via email in application layer)
  RETURN json_build_object(
    'success', TRUE,
    'code_id', v_existing_code_id,
    'code', v_code,  -- Only returned here, will be sent via email
    'expires_at', v_expires_at,
    'email', p_email
  );

EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to generate verification code: %', SQLERRM;
END;
$$;

COMMENT ON FUNCTION public.generate_verification_code IS 
'Generates a 6-digit verification code for email verification. Codes expire after 24 hours. Invalidates previous unverified codes.';

-- =====================================================
-- FUNCTION: verify_email_code
-- =====================================================
CREATE OR REPLACE FUNCTION public.verify_email_code(
  p_user_id UUID,
  p_email TEXT,
  p_code VARCHAR(6)
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code_record RECORD;
  v_is_valid BOOLEAN := FALSE;
  v_error_message TEXT;
BEGIN
  -- Validate inputs
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id is required';
  END IF;
  
  IF p_code IS NULL OR p_code = '' THEN
    RAISE EXCEPTION 'verification code is required';
  END IF;

  -- Find the most recent unverified code for this user and email
  SELECT *
  INTO v_code_record
  FROM email_verification_codes
  WHERE user_id = p_user_id
    AND email = p_email
    AND verified_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1;

  -- Check if code exists
  IF v_code_record IS NULL THEN
    RETURN json_build_object(
      'success', FALSE,
      'error', 'no_code_found',
      'message', 'No verification code found. Please request a new code.'
    );
  END IF;

  -- Increment attempt counter
  UPDATE email_verification_codes
  SET attempts = attempts + 1
  WHERE id = v_code_record.id;

  -- Check if code has expired
  IF v_code_record.expires_at < NOW() THEN
    RETURN json_build_object(
      'success', FALSE,
      'error', 'code_expired',
      'message', 'Verification code has expired. Please request a new code.'
    );
  END IF;

  -- Check if max attempts exceeded (10 attempts max)
  IF v_code_record.attempts >= 10 THEN
    RETURN json_build_object(
      'success', FALSE,
      'error', 'max_attempts_exceeded',
      'message', 'Too many failed attempts. Please request a new code.'
    );
  END IF;

  -- Verify the code
  IF v_code_record.code = p_code THEN
    -- Mark code as verified
    UPDATE email_verification_codes
    SET verified_at = NOW()
    WHERE id = v_code_record.id;

    -- Update user's email_verified_at in auth.users metadata
    -- Note: Supabase Auth manages auth.users table
    -- We'll update via application layer or use auth.update_user if available

    -- Update profiles table - mark email as verified
    UPDATE profiles
    SET 
      email_verified = TRUE,
      updated_at = NOW()
    WHERE id = p_user_id;

    -- Update tenant status if this is first verification
    UPDATE tenants
    SET 
      status = 'email_verified',
      updated_at = NOW()
    WHERE id = (
      SELECT tenant_id FROM profiles WHERE id = p_user_id
    )
    AND status = 'pending';

    RETURN json_build_object(
      'success', TRUE,
      'message', 'Email verified successfully',
      'verified_at', NOW()
    );
  ELSE
    -- Code doesn't match
    RETURN json_build_object(
      'success', FALSE,
      'error', 'invalid_code',
      'message', 'Invalid verification code. Please try again.',
      'attempts_remaining', 10 - (v_code_record.attempts + 1)
    );
  END IF;

EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to verify email code: %', SQLERRM;
END;
$$;

COMMENT ON FUNCTION public.verify_email_code IS 
'Verifies a 6-digit email verification code. Tracks attempts and enforces expiration. Updates user and tenant status upon successful verification.';

-- =====================================================
-- FUNCTION: resend_verification_code
-- =====================================================
CREATE OR REPLACE FUNCTION public.resend_verification_code(
  p_user_id UUID,
  p_email TEXT
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_last_code_time TIMESTAMPTZ;
  v_rate_limit_seconds INT := 60; -- 1 minute between resends
BEGIN
  -- Check rate limiting - prevent spam
  SELECT created_at
  INTO v_last_code_time
  FROM email_verification_codes
  WHERE user_id = p_user_id
    AND email = p_email
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_last_code_time IS NOT NULL AND 
     v_last_code_time > (NOW() - (v_rate_limit_seconds || ' seconds')::INTERVAL) THEN
    RETURN json_build_object(
      'success', FALSE,
      'error', 'rate_limited',
      'message', 'Please wait before requesting another code',
      'retry_after_seconds', v_rate_limit_seconds - EXTRACT(EPOCH FROM (NOW() - v_last_code_time))::INT
    );
  END IF;

  -- Generate and return new code
  RETURN generate_verification_code(p_user_id, p_email);

EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to resend verification code: %', SQLERRM;
END;
$$;

COMMENT ON FUNCTION public.resend_verification_code IS 
'Resends email verification code with rate limiting (max 1 per minute). Generates a new code and invalidates previous ones.';

-- =====================================================
-- FUNCTION: cleanup_expired_codes
-- =====================================================
-- Purpose: Periodic cleanup of expired verification codes
-- Should be run via pg_cron or application scheduler
CREATE OR REPLACE FUNCTION public.cleanup_expired_verification_codes()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted_count INT;
BEGIN
  -- Delete codes older than 7 days and already verified or expired
  DELETE FROM email_verification_codes
  WHERE (
    (verified_at IS NOT NULL AND verified_at < NOW() - INTERVAL '7 days')
    OR (expires_at < NOW() - INTERVAL '7 days')
  );
  
  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  
  RETURN v_deleted_count;
END;
$$;

COMMENT ON FUNCTION public.cleanup_expired_verification_codes IS 
'Cleanup function for old verification codes. Deletes verified codes older than 7 days and expired codes. Should be run periodically.';

-- =====================================================
-- RLS POLICIES
-- =====================================================

-- Enable RLS on the table
ALTER TABLE public.email_verification_codes ENABLE ROW LEVEL SECURITY;

-- Users can only see their own verification codes
CREATE POLICY email_verification_select_own
  ON public.email_verification_codes
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users cannot directly insert/update/delete (use RPC functions instead)
CREATE POLICY email_verification_no_direct_insert
  ON public.email_verification_codes
  FOR INSERT
  TO authenticated
  WITH CHECK (FALSE);

CREATE POLICY email_verification_no_direct_update
  ON public.email_verification_codes
  FOR UPDATE
  TO authenticated
  USING (FALSE);

CREATE POLICY email_verification_no_direct_delete
  ON public.email_verification_codes
  FOR DELETE
  TO authenticated
  USING (FALSE);

-- =====================================================
-- GRANT permissions
-- =====================================================

-- Grant execute on RPC functions to authenticated users
GRANT EXECUTE ON FUNCTION public.generate_verification_code TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_email_code TO authenticated;
GRANT EXECUTE ON FUNCTION public.resend_verification_code TO authenticated;

-- Only service role can run cleanup
GRANT EXECUTE ON FUNCTION public.cleanup_expired_verification_codes TO service_role;

-- =====================================================
-- ADD email_verified COLUMN TO profiles
-- =====================================================
-- Add email_verified column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'profiles' 
    AND column_name = 'email_verified'
  ) THEN
    ALTER TABLE public.profiles 
    ADD COLUMN email_verified BOOLEAN DEFAULT FALSE;
  END IF;
END $$;

COMMENT ON COLUMN public.profiles.email_verified IS 
'Indicates if the user has verified their email address via the 6-digit code verification flow.';

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================
-- Migration adds:
-- 1. email_verification_codes table with 6-digit code storage
-- 2. generate_verification_code() RPC function
-- 3. verify_email_code() RPC function  
-- 4. resend_verification_code() RPC function with rate limiting
-- 5. cleanup_expired_verification_codes() maintenance function
-- 6. RLS policies for security
-- 7. email_verified column in profiles table
-- 
-- Next steps:
-- 1. Create EmailVerificationStep.tsx component
-- 2. Integrate into signup flow
-- 3. Configure email template for verification codes
-- 4. Set up pg_cron for periodic cleanup (optional)
-- =====================================================


