-- PREFLIGHT G4.3 / INV-CONC-001 / INV-CONC-008 (BP-INVITATION-REVOKE-001):
-- one revoke intent binds at most one invitation effect, and the database is
-- the arbiter.
--
-- identity_invitations.revoke_intent_id (20261110124421_21_identity_
-- relationships_invitations.sql) had no unique constraint, so only the
-- (tenant, intent) advisory lock in backend/src/identity/identity-invitation-
-- revoke.helper.ts kept one intent from revoking two invitations. Any writer
-- that skipped that lock could spend the same intent twice. This partial
-- unique index makes a second row carrying the same (tenant_id,
-- revoke_intent_id) a unique violation at the database; rows with no revoke
-- intent (NULL: never revoked, or revoked before intents existed) are not
-- constrained. The backend maps that violation to
-- IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST and writes nothing.
--
-- Pre-existing duplicates: CREATE UNIQUE INDEX fails, and the whole migration
-- with it, if two rows already share a (tenant_id, revoke_intent_id). That is
-- deliberate (fail closed: an intent already spent twice needs a person, not
-- a silent pick). Find them first with:
--   SELECT tenant_id, revoke_intent_id, count(*)
--     FROM public.identity_invitations
--    WHERE revoke_intent_id IS NOT NULL
--    GROUP BY 1, 2 HAVING count(*) > 1;
--
-- RLS: the table keeps RLS enabled with its deny-direct policy; no policy or
-- grant changes. No table is created, so no new scope class is needed.
--
-- Restore path: an index only; restoring a backup re-creates it from this
-- migration and no row data depends on it.
-- Forward recovery: if the index must be removed, a NEW forward migration runs
--   DROP INDEX IF EXISTS public.identity_invitations_revoke_intent_key;
-- and the advisory lock in the revoke helper remains the only serialiser.

CREATE UNIQUE INDEX IF NOT EXISTS identity_invitations_revoke_intent_key
  ON public.identity_invitations (tenant_id, revoke_intent_id)
  WHERE revoke_intent_id IS NOT NULL;

COMMENT ON INDEX public.identity_invitations_revoke_intent_key IS
  'G4.3 / INV-CONC-008: one revoke intent per tenant binds at most one invitation (BP-INVITATION-REVOKE-001).';
