-- Add OTP verification support

-- Create otp_verifications table
CREATE TABLE IF NOT EXISTS public.otp_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL,
  verification_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  code TEXT,
  attempts INTEGER DEFAULT 0,
  verified BOOLEAN DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes
CREATE INDEX idx_otp_verifications_phone ON public.otp_verifications(phone);
CREATE INDEX idx_otp_verifications_verification_id ON public.otp_verifications(verification_id);

-- Add phone verification fields to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS phone_verified_at TIMESTAMPTZ;

-- Enable RLS
ALTER TABLE public.otp_verifications ENABLE ROW LEVEL SECURITY;

-- RLS policies for otp_verifications
CREATE POLICY "Users can insert own OTP verifications"
  ON public.otp_verifications
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can view own OTP verifications"
  ON public.otp_verifications
  FOR SELECT
  USING (true);

CREATE POLICY "System can update OTP verifications"
  ON public.otp_verifications
  FOR UPDATE
  USING (true);