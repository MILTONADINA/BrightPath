-- Feature 05, FR-002 / FR-012 (BP-BLUEPRINT-0042, BP-BLUEPRINT-0143,
-- BP-BLUEPRINT-0144, SECURITY_SPEC 1.6): quarantine legacy BrightPath
-- credential material. The identity provider is the only password, TOTP and
-- backup-code authority; BrightPath keeps no parallel verifier.
--
-- This migration drops NOTHING and does not change the Prisma schema. It
-- removes every anon/authenticated privilege on the material and marks it
-- quarantined. Every statement is static (no DO/EXECUTE loops).
--
-- OPEN (feature 05, FR-002/FR-012): physical column/table removal needs a
-- restore rehearsal (backup + replay proof) and an owner decision first.
--
-- Material covered:
--   public.users.password_hash, public.users.two_factor_secret
--   public.user_2fa (secret, backup_codes)
--   public.user_mfa (secret_encrypted, backup_codes_encrypted)
--   public.backup_codes (code_hash)
--   public.mfa_backup_codes (code_hash)

-- public.users: column-level REVOKE is ineffective while a table-level grant
-- exists, so remove the table-level grants. No browser role is re-granted any
-- column: browsers reach application records only through NestJS (CLAUDE.md
-- rule 3, INV-CONTRACT-012), and the post-repair privilege boundary
-- (supabase/migrations/tests/r122_postgrest_privilege_boundaries.test.mjs)
-- refuses unclassified browser column grants.
REVOKE ALL ON TABLE public.users FROM anon;
REVOKE ALL ON TABLE public.users FROM authenticated;
REVOKE ALL (password_hash, two_factor_secret) ON TABLE public.users FROM anon;
REVOKE ALL (password_hash, two_factor_secret) ON TABLE public.users FROM authenticated;

-- Whole tables that exist only to hold factor/backup-code material.
REVOKE ALL ON TABLE public.user_2fa FROM anon;
REVOKE ALL ON TABLE public.user_2fa FROM authenticated;
REVOKE ALL ON TABLE public.user_mfa FROM anon;
REVOKE ALL ON TABLE public.user_mfa FROM authenticated;
REVOKE ALL ON TABLE public.backup_codes FROM anon;
REVOKE ALL ON TABLE public.backup_codes FROM authenticated;
REVOKE ALL ON TABLE public.mfa_backup_codes FROM anon;
REVOKE ALL ON TABLE public.mfa_backup_codes FROM authenticated;

-- RLS stays enabled (static, idempotent) on every quarantined table.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_2fa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_mfa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mfa_backup_codes ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.users.password_hash IS
  'QUARANTINED (feature 05 FR-002/FR-012): legacy credential material; provider is the only password authority. No client privilege; no application write. Removal pending restore rehearsal.';
COMMENT ON COLUMN public.users.two_factor_secret IS
  'QUARANTINED (feature 05 FR-002/FR-012): legacy TOTP seed; provider-owned factors only (SECURITY_SPEC 1.6). Removal pending restore rehearsal.';
COMMENT ON COLUMN public.user_2fa.secret IS
  'QUARANTINED (feature 05 FR-012): legacy TOTP seed. Removal pending restore rehearsal.';
COMMENT ON COLUMN public.user_2fa.backup_codes IS
  'QUARANTINED (feature 05 FR-012): legacy backup-code material. Removal pending restore rehearsal.';
COMMENT ON COLUMN public.user_mfa.secret_encrypted IS
  'QUARANTINED (feature 05 FR-012): legacy TOTP seed. Removal pending restore rehearsal.';
COMMENT ON COLUMN public.user_mfa.backup_codes_encrypted IS
  'QUARANTINED (feature 05 FR-012): legacy backup-code material. Removal pending restore rehearsal.';
COMMENT ON COLUMN public.backup_codes.code_hash IS
  'QUARANTINED (feature 05 FR-012): legacy backup-code verifier. Removal pending restore rehearsal.';
COMMENT ON COLUMN public.mfa_backup_codes.code_hash IS
  'QUARANTINED (feature 05 FR-012): legacy backup-code verifier. Removal pending restore rehearsal.';
