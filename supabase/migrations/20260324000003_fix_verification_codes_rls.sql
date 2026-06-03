-- Migration: Fix verification_codes RLS — correct column reference from user_id to identifier
-- Bug: 20260323100001_fix_verification_codes_rls.sql created policies referencing `user_id`,
--      but the verification_codes table has no user_id column. The keying column is `identifier`
--      (a TEXT field holding an email address or phone number, NOT a UUID).
--      Policies referencing a non-existent column would cause a runtime error on any access.
-- Fix: Drop the broken policies and recreate them using the correct `identifier` column.
--      Because identifier is TEXT (not UUID), we cast auth.email() / auth.jwt() as the
--      lookup value. Service-role bypass is preserved for backend auth flows.
-- Date: 2026-03-24

BEGIN;

-- Drop the broken policies from the previous migration
DROP POLICY IF EXISTS "verification_codes_insert_own"   ON public.verification_codes;
DROP POLICY IF EXISTS "verification_codes_select_own"   ON public.verification_codes;
DROP POLICY IF EXISTS "verification_codes_delete_own"   ON public.verification_codes;
DROP POLICY IF EXISTS "verification_codes_service_role" ON public.verification_codes;

-- Recreate using identifier (the actual column on this table).
-- The identifier stores the email or phone that the code was issued to.
-- We match against the calling user's email from the JWT claim.

-- Users may only insert codes for their own identifier
CREATE POLICY "verification_codes_insert_own"
  ON public.verification_codes
  FOR INSERT
  WITH CHECK (identifier = (SELECT auth.jwt() ->> 'email'));

-- Users may only read their own codes
CREATE POLICY "verification_codes_select_own"
  ON public.verification_codes
  FOR SELECT
  USING (identifier = (SELECT auth.jwt() ->> 'email'));

-- Users may only delete their own codes (e.g. after successful verification)
CREATE POLICY "verification_codes_delete_own"
  ON public.verification_codes
  FOR DELETE
  USING (identifier = (SELECT auth.jwt() ->> 'email'));

-- Service role retains unrestricted access for backend auth flows
-- (e.g. server-side code verification, expiry cleanup jobs)
CREATE POLICY "verification_codes_service_role"
  ON public.verification_codes
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

COMMIT;
