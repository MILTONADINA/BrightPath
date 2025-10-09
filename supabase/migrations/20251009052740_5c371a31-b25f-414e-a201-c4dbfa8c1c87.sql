-- Create signup_intents table for email confirmation flow
CREATE TABLE IF NOT EXISTS public.signup_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  choice TEXT NOT NULL CHECK (choice IN ('standalone', 'group')),
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add index for faster token lookups
CREATE INDEX IF NOT EXISTS idx_signup_intents_token ON public.signup_intents(token);
CREATE INDEX IF NOT EXISTS idx_signup_intents_email ON public.signup_intents(email);

-- Enable RLS
ALTER TABLE public.signup_intents ENABLE ROW LEVEL SECURITY;

-- No RLS policies needed - this table is accessed only by edge functions with service role