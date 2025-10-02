-- Create OTP attempts tracking table
CREATE TABLE IF NOT EXISTS public.otp_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  verification_method text NOT NULL,
  attempt_time timestamptz NOT NULL DEFAULT now(),
  success boolean NOT NULL DEFAULT false,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_otp_attempts_parent ON public.otp_attempts(parent_id, attempt_time);

-- Enable RLS
ALTER TABLE public.otp_attempts ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "System can insert OTP attempts"
  ON public.otp_attempts FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users view own attempts"
  ON public.otp_attempts FOR SELECT
  USING (parent_id = auth.uid());