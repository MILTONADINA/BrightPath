-- Migration: Fix verification_codes RLS — replace permissive catch-all with scoped policies
-- Security: Resolves overly permissive "FOR ALL USING (true)" policy that allowed any
--           authenticated user to read, write, or delete any other user's verification codes.
-- Date: 2026-03-23

BEGIN;

-- Drop the insecure catch-all policy created in 20260321000001_enable_rls_on_remaining_tables.sql
DROP POLICY IF EXISTS "verification_codes_all" ON verification_codes;

-- Users may only insert codes tied to their own user_id
CREATE POLICY "verification_codes_insert_own"
  ON verification_codes
  FOR INSERT
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Users may only read their own codes
CREATE POLICY "verification_codes_select_own"
  ON verification_codes
  FOR SELECT
  USING (user_id = (SELECT auth.uid()));

-- Users may only delete their own codes (e.g. after successful verification)
CREATE POLICY "verification_codes_delete_own"
  ON verification_codes
  FOR DELETE
  USING (user_id = (SELECT auth.uid()));

-- Service role retains unrestricted access for backend auth flows
-- (e.g. server-side code verification, expiry cleanup jobs)
CREATE POLICY "verification_codes_service_role"
  ON verification_codes
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

COMMIT;
