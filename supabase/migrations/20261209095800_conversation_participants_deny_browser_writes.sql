-- INV-TENANCY-010 / G3.4 and the canonical NestJS-only business-data boundary.
-- The restored census now reaches conversation_participants. Its legacy browser
-- INSERT policy survived ACL containment and could authorize writes if table
-- privileges were accidentally restored. Participant changes belong to NestJS;
-- keep the service-role policy, existing RLS, rows and grants unchanged.
-- Restore path: forward recovery only. No rows or column values are removed.
-- If a future approved client boundary needs participant access, introduce its
-- reviewed authorization policy in a new migration rather than restoring the
-- retired browser INSERT policy or weakening the deny-direct boundary.
BEGIN;

DROP POLICY IF EXISTS conv_participants_insert ON public.conversation_participants;
DROP POLICY IF EXISTS conversation_participants_deny_direct ON public.conversation_participants;
CREATE POLICY conversation_participants_deny_direct
  ON public.conversation_participants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
