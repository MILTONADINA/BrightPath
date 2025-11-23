-- Final database alignment fixes

-- 1. Fix otp_verifications table structure (add missing columns)
ALTER TABLE public.otp_verifications
ADD COLUMN IF NOT EXISTS verification_id UUID,
ADD COLUMN IF NOT EXISTS code TEXT,
ADD COLUMN IF NOT EXISTS phone TEXT;

-- Update existing data
UPDATE public.otp_verifications
SET phone = phone_number
WHERE phone IS NULL;

-- 2. Make subscription_plans columns NOT NULL where needed
ALTER TABLE public.subscription_plans
ALTER COLUMN name SET DEFAULT '',
ALTER COLUMN tier SET DEFAULT '';

UPDATE public.subscription_plans
SET name = COALESCE(name, plan_name),
    tier = COALESCE(tier, plan_tier)
WHERE name IS NULL OR tier IS NULL;

ALTER TABLE public.subscription_plans
ALTER COLUMN name SET NOT NULL,
ALTER COLUMN tier SET NOT NULL;

-- 3. Add missing columns to guardians table
ALTER TABLE public.guardians
ADD COLUMN IF NOT EXISTS email TEXT,
ADD COLUMN IF NOT EXISTS phone TEXT;

-- 4. Create reauth_sessions table if needed
CREATE TABLE IF NOT EXISTS public.reauth_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  completed BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reauth_sessions_user ON public.reauth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_reauth_sessions_expires ON public.reauth_sessions(expires_at);

ALTER TABLE public.reauth_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own reauth sessions"
  ON public.reauth_sessions FOR ALL
  USING (user_id = auth.uid());