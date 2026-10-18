ALTER TABLE public.user_mfa
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.user_mfa
  ADD CONSTRAINT user_mfa_version_positive CHECK (version > 0);
