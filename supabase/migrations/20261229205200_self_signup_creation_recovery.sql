-- Platform PRE_PRINCIPAL/PUBLICATION ceremony data, not tenant data.
-- A keyed, subject-bound effect fingerprint permits safe same-input recovery
-- after reservation but before provider creation. It is NOT a login verifier.
-- Nullable historical practice rows remain fail-closed for retry; no backfill,
-- credential rewrite, adoption by email or destructive cleanup is authorized.
BEGIN;
ALTER TABLE public.self_signup_registrations ADD COLUMN creation_digest text
  CHECK (creation_digest IS NULL OR creation_digest ~ '^[a-f0-9]{64}$');
COMMIT;
