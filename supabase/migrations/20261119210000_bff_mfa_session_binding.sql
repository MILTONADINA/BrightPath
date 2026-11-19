-- FR-004, FR-014, SECURITY_SPEC 1.6: bind BFF assurance to its custody generation.
-- Existing control-plane ACL/RLS remains unchanged. No credential/factor material.
BEGIN;
ALTER TABLE public.auth_mfa_elevations
  ADD COLUMN bff_session_id uuid REFERENCES public.bff_sessions(id) ON DELETE CASCADE,
  ADD COLUMN bff_generation integer,
  ADD CONSTRAINT auth_mfa_bff_binding CHECK (
    (bff_session_id IS NULL AND bff_generation IS NULL) OR
    (bff_session_id IS NOT NULL AND bff_generation IS NOT NULL AND bff_generation >= 0));
-- Identity assurance replay receipts (closed control-plane class). No codes or factor secrets.
CREATE TABLE public.auth_mfa_code_receipts (
  subject_user_id uuid NOT NULL REFERENCES public.bff_session_principals(user_id) ON DELETE CASCADE,
  factor_id text NOT NULL CHECK (factor_id ~ '^[A-Za-z0-9-]{1,64}$'),
  key_id text NOT NULL CHECK (key_id ~ '^[A-Za-z0-9_-]{1,32}$'),
  digest text NOT NULL CHECK (digest ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '90 seconds'),
  PRIMARY KEY (subject_user_id, factor_id, key_id, digest)
);
ALTER TABLE public.auth_mfa_code_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.auth_mfa_code_receipts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.auth_mfa_code_receipts TO service_role;
CREATE POLICY auth_mfa_code_receipts_deny_direct ON public.auth_mfa_code_receipts
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMIT;
