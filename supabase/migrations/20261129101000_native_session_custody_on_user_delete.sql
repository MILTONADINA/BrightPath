-- ADR-012 F18 / INV-SEC-088 residual (triage row 78 part 1): deleting an auth
-- user ended its native-bound sessions with no custody row.
--
-- public.user_sessions.user_id references auth.users(id) ON DELETE CASCADE, and
-- public.native_session_revocations.session_id references user_sessions(id)
-- ON DELETE CASCADE. Deleting the identity (account erasure, de-provisioning)
-- therefore removed the session row, and its native-bound marker, in the
-- deleting statement itself: no backend code runs, and the end of a native-bound
-- session left no row in public.native_session_custody_events, which INV-SEC-088
-- forbids ("every end of a native-bound session MUST write exactly one custody
-- event in the same transaction").
--
-- What this file adds: a BEFORE DELETE row trigger on public.user_sessions. It
-- runs inside the deleting transaction, before the cascade removes the
-- native_session_revocations row, and appends one ACCEPTED DEVICE_SESSION_REVOKE
-- row with actor class SERVER_POLICY (the effect of another authorized action:
-- erasure or de-provisioning) carrying the deleted session's own tenant and
-- user, read from the OLD row. It writes nothing when
--   * the session is not native-bound (no native_session_revocations row), or
--   * the session already has an accepted ending row (LOGOUT, CAPABILITY_REVOKE
--     or DEVICE_SESSION_REVOKE): a session ends once.
-- The row holds no token, capability or digest (the table has no such column).
-- If the insert fails the delete fails with it, so the end cannot commit
-- without its row.
--
-- The function is SECURITY DEFINER because the deleting role (the identity
-- provider's admin role, or an SQL operator) holds no INSERT on the
-- service-only custody table. It pins search_path to the empty path, names
-- every object schema-qualified, takes no argument and reads only the OLD row.
-- EXECUTE is revoked from every client role; a trigger function is not
-- callable as a function with arguments anyway.
--
-- CLAUDE.md rule 5 scope declaration: this file creates no table. The table it
-- writes keeps its scope declaration (20261128171000): tenant_id is the ended
-- session's own tenant, read from the row, never from a request field.
--
-- Restore path: forward recovery. A new migration drops the trigger
-- native_session_custody_on_delete on public.user_sessions, then the function
-- public.bp_native_session_custody_on_delete(). Custody rows already written
-- stay (the table is append-only).

BEGIN;

CREATE FUNCTION public.bp_native_session_custody_on_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.native_session_custody_events
    (tenant_id, user_id, session_id, event, outcome, actor_class)
  SELECT OLD.tenant_id, OLD.user_id, OLD.id, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', 'SERVER_POLICY'
   WHERE EXISTS (
           SELECT 1 FROM public.native_session_revocations r
            WHERE r.session_id = OLD.id)
     AND NOT EXISTS (
           SELECT 1 FROM public.native_session_custody_events e
            WHERE e.session_id = OLD.id AND e.outcome = 'ACCEPTED'
              AND e.event IN ('LOGOUT', 'CAPABILITY_REVOKE', 'DEVICE_SESSION_REVOKE'));
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_native_session_custody_on_delete() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER native_session_custody_on_delete
  BEFORE DELETE ON public.user_sessions
  FOR EACH ROW EXECUTE FUNCTION public.bp_native_session_custody_on_delete();

COMMIT;
