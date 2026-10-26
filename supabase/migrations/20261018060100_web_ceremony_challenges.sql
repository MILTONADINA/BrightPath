-- ADR-005 / AUTH-WEB-AC-006 / INV-SEC-030.
-- Dormant additive server-authentication store for the single-use identity
-- ceremonies the portal needs beyond the five BFF session transitions: password
-- recovery and account setup challenges, and the per-user password-verification
-- budget used by step-up and password change. Never browser business authority.
-- See PLATFORM_INVARIANTS_SPEC.md INV-SEC-030 for the contract these routines
-- implement. Invitation acceptance deliberately has no row here: the invitation
-- row's own status compare-and-swap is its single-use capability.
--
-- CATALOGUE CLASS (supabase/AGENTS.md): the three tables below are GLOBAL
-- tables carrying no tenant_id, in the closed class
-- `server-authentication-ceremony-state` (control plane; one user's
-- credential-ceremony state). Server-derived scope: every row is keyed by an
-- auth.users id the backend derived from a verified token digest or the
-- authenticated session, never from a client-supplied id. Authorization: only
-- service_role holds table and routine privileges; RLS is enabled with no
-- policy and every browser role (PUBLIC, anon, authenticated) is revoked at
-- the foot of this file. Independent review: INV-SEC-030's two-instance
-- PostgreSQL proof (bff-ceremony.postgres.integration.spec.ts).
BEGIN;

CREATE TABLE public.web_ceremony_challenges (
  id uuid PRIMARY KEY,
  purpose text NOT NULL CHECK (purpose IN ('recovery', 'account_setup')),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Keyed digest of the mailbox the link was delivered to; no address at rest.
  mailbox_digest text NOT NULL CHECK (mailbox_digest ~ '^[A-Za-z0-9_-]{1,32}\.[0-9a-f]{64}$'),
  -- Keyed, purpose-bound digest of the 256-bit token; the token is never stored.
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[A-Za-z0-9_-]{1,32}\.[0-9a-f]{64}$'),
  -- The exact portal origin the link was issued for; redemption must match it.
  origin text NOT NULL CHECK (origin ~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?$' AND char_length(origin) <= 2048),
  state text NOT NULL DEFAULT 'ISSUED' CHECK (state IN ('ISSUED', 'CLAIMED', 'CONSUMED', 'SUPERSEDED', 'FAILED')),
  claim_id uuid,
  -- Database time of the live claim; an abandoned claim (a process that died
  -- between claim and finish/release/fail) is reclaimable once it is older than
  -- the claim lease, see web_ceremony_claim.
  claimed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  terminal_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK ((state = 'CLAIMED') = (claim_id IS NOT NULL)),
  CHECK ((state = 'CLAIMED') = (claimed_at IS NOT NULL)),
  CHECK ((state IN ('CONSUMED', 'SUPERSEDED', 'FAILED')) = (terminal_at IS NOT NULL))
);

CREATE TABLE public.web_ceremony_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- SET NULL, not CASCADE: DENIED / BUDGET_REFUSED / CLAIMED evidence must outlive
  -- the purge of its challenge. (Erasing the account itself still removes the
  -- user's events through user_id; that retention rule is an owner decision.)
  challenge_id uuid REFERENCES public.web_ceremony_challenges(id) ON DELETE SET NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('recovery', 'account_setup')),
  kind text NOT NULL CHECK (kind IN ('ISSUED', 'BUDGET_REFUSED', 'CLAIMED', 'DENIED', 'RELEASED', 'CONSUMED', 'FAILED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- One row per user: the current password-verification window and its attempts.
CREATE TABLE public.web_ceremony_verification_budgets (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  window_started_at timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts >= 0)
);

CREATE INDEX web_ceremony_challenges_user ON public.web_ceremony_challenges(user_id, purpose, created_at);
CREATE INDEX web_ceremony_challenges_expiry ON public.web_ceremony_challenges(expires_at);
CREATE INDEX web_ceremony_events_user ON public.web_ceremony_events(user_id, created_at);
CREATE INDEX web_ceremony_events_challenge ON public.web_ceremony_events(challenge_id);

-- Issue one challenge. Newer issuance supersedes this user's still-ISSUED
-- challenges of the same purpose (an in-flight CLAIMED one is never touched).
-- The per-user budget counts every challenge of the purpose created inside the
-- window, whatever its state; a refused issuance writes nothing but an event.
CREATE FUNCTION public.web_ceremony_issue(
  p_id uuid, p_purpose text, p_user uuid, p_mailbox text, p_hash text, p_origin text,
  p_expires timestamptz, p_window_seconds integer, p_limit integer
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE recent integer;
BEGIN
  IF p_purpose IS NULL OR p_purpose NOT IN ('recovery', 'account_setup')
    OR p_expires IS NULL OR NOT isfinite(p_expires) OR p_expires <= clock_timestamp()
    OR p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 86400
    OR p_limit IS NULL OR p_limit < 1 OR p_limit > 100 THEN
    RAISE EXCEPTION 'Web ceremony issuance refused';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('web_ceremony:' || p_user::text, 0));
  -- Exact replay of an issuance that already committed (same id, user, purpose,
  -- digest): answer true and change nothing, so a retried call neither raises a
  -- unique violation nor supersedes the very challenge it is replaying. The
  -- same id with any other value is a real conflict and still raises.
  IF EXISTS (SELECT 1 FROM public.web_ceremony_challenges
      WHERE id = p_id AND user_id = p_user AND purpose = p_purpose AND token_hash = p_hash) THEN
    RETURN true;
  END IF;
  SELECT count(*) INTO recent FROM public.web_ceremony_challenges
    WHERE user_id = p_user AND purpose = p_purpose
      AND created_at > clock_timestamp() - make_interval(secs => p_window_seconds);
  IF recent >= p_limit THEN
    INSERT INTO public.web_ceremony_events(user_id, purpose, kind) VALUES (p_user, p_purpose, 'BUDGET_REFUSED');
    RETURN false;
  END IF;
  UPDATE public.web_ceremony_challenges SET state = 'SUPERSEDED', terminal_at = clock_timestamp()
    WHERE user_id = p_user AND purpose = p_purpose AND state = 'ISSUED';
  INSERT INTO public.web_ceremony_challenges(id, purpose, user_id, mailbox_digest, token_hash, origin, expires_at)
    VALUES (p_id, p_purpose, p_user, p_mailbox, p_hash, p_origin, p_expires);
  INSERT INTO public.web_ceremony_events(challenge_id, user_id, purpose, kind) VALUES (p_id, p_user, p_purpose, 'ISSUED');
  RETURN true;
END $$;

-- The single-use compare-and-swap. Only an ISSUED, unexpired challenge of this
-- exact purpose and issuing origin can be claimed, evaluated against database
-- time at the moment the row lock is granted, so a claim that waited past
-- expiry is refused. A CLAIMED row whose claim is older than the 360-second
-- lease (the backend's 300-second maximum function duration plus a 60-second
-- margin, so a live claim can never be taken over) was abandoned by a crashed
-- process: it is reclaimed under the new claim id, the abandoned attempt is
-- counted, and the stale claimant's finish/release/fail can no longer match.
-- It stays bounded by expires_at. Every refusal looks identical to the caller;
-- a known token's refusal also leaves a DENIED event.
CREATE FUNCTION public.web_ceremony_claim(p_hash text, p_purpose text, p_origin text, p_claim uuid)
RETURNS SETOF public.web_ceremony_challenges LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE claimed public.web_ceremony_challenges; existing public.web_ceremony_challenges;
BEGIN
  IF p_claim IS NULL OR p_hash IS NULL OR p_purpose IS NULL OR p_origin IS NULL THEN RETURN; END IF;
  UPDATE public.web_ceremony_challenges SET state = 'CLAIMED', claim_id = p_claim,
      claimed_at = clock_timestamp(),
      attempts = attempts + CASE WHEN state = 'CLAIMED' THEN 1 ELSE 0 END
    WHERE token_hash = p_hash AND purpose = p_purpose AND origin = p_origin
      AND expires_at > clock_timestamp()
      AND (state = 'ISSUED'
        OR (state = 'CLAIMED' AND claimed_at <= clock_timestamp() - interval '360 seconds'))
    RETURNING * INTO claimed;
  IF claimed.id IS NULL THEN
    SELECT * INTO existing FROM public.web_ceremony_challenges WHERE token_hash = p_hash;
    IF existing.id IS NOT NULL THEN
      INSERT INTO public.web_ceremony_events(challenge_id, user_id, purpose, kind)
        VALUES (existing.id, existing.user_id, existing.purpose, 'DENIED');
    END IF;
    RETURN;
  END IF;
  INSERT INTO public.web_ceremony_events(challenge_id, user_id, purpose, kind)
    VALUES (claimed.id, claimed.user_id, claimed.purpose, 'CLAIMED');
  RETURN NEXT claimed;
END $$;

-- Give a claim back after the provider DEFINITIVELY rejected the new password
-- (nothing changed). It never resurrects an expired link and never exceeds the
-- attempt cap: either condition makes the challenge terminally FAILED instead.
CREATE FUNCTION public.web_ceremony_release(p_id uuid, p_claim uuid, p_max_attempts integer)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE challenge public.web_ceremony_challenges;
BEGIN
  IF p_max_attempts IS NULL OR p_max_attempts < 1 OR p_max_attempts > 100 THEN
    RAISE EXCEPTION 'Web ceremony release refused';
  END IF;
  SELECT * INTO challenge FROM public.web_ceremony_challenges
    WHERE id = p_id AND claim_id = p_claim AND state = 'CLAIMED' FOR UPDATE;
  IF challenge.id IS NULL THEN RETURN 'LOST'; END IF;
  IF challenge.expires_at <= clock_timestamp() OR challenge.attempts + 1 >= p_max_attempts THEN
    UPDATE public.web_ceremony_challenges SET state = 'FAILED', claim_id = NULL, claimed_at = NULL,
      attempts = challenge.attempts + 1, terminal_at = clock_timestamp() WHERE id = p_id;
    INSERT INTO public.web_ceremony_events(challenge_id, user_id, purpose, kind)
      VALUES (p_id, challenge.user_id, challenge.purpose, 'FAILED');
    RETURN 'FAILED';
  END IF;
  UPDATE public.web_ceremony_challenges SET state = 'ISSUED', claim_id = NULL, claimed_at = NULL,
    attempts = challenge.attempts + 1 WHERE id = p_id;
  INSERT INTO public.web_ceremony_events(challenge_id, user_id, purpose, kind)
    VALUES (p_id, challenge.user_id, challenge.purpose, 'RELEASED');
  RETURN 'RELEASED';
END $$;

-- Terminal success: consumes the claim and supersedes every other still-ISSUED
-- link of this user, whatever its purpose (a completed credential change voids
-- all other outstanding credential links).
CREATE FUNCTION public.web_ceremony_finish(p_id uuid, p_claim uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE done public.web_ceremony_challenges;
BEGIN
  UPDATE public.web_ceremony_challenges SET state = 'CONSUMED', claim_id = NULL, claimed_at = NULL, terminal_at = clock_timestamp()
    WHERE id = p_id AND claim_id = p_claim AND state = 'CLAIMED'
    RETURNING * INTO done;
  IF done.id IS NULL THEN RETURN false; END IF;
  UPDATE public.web_ceremony_challenges SET state = 'SUPERSEDED', terminal_at = clock_timestamp()
    WHERE user_id = done.user_id AND state = 'ISSUED';
  INSERT INTO public.web_ceremony_events(challenge_id, user_id, purpose, kind)
    VALUES (done.id, done.user_id, done.purpose, 'CONSUMED');
  RETURN true;
END $$;

-- Terminal failure after an ambiguous provider outcome: never replayed.
CREATE FUNCTION public.web_ceremony_fail(p_id uuid, p_claim uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE failed public.web_ceremony_challenges;
BEGIN
  UPDATE public.web_ceremony_challenges SET state = 'FAILED', claim_id = NULL, claimed_at = NULL, terminal_at = clock_timestamp()
    WHERE id = p_id AND claim_id = p_claim AND state = 'CLAIMED'
    RETURNING * INTO failed;
  IF failed.id IS NULL THEN RETURN false; END IF;
  INSERT INTO public.web_ceremony_events(challenge_id, user_id, purpose, kind)
    VALUES (failed.id, failed.user_id, failed.purpose, 'FAILED');
  RETURN true;
END $$;

-- Count one password-verification attempt BEFORE the provider is asked, so
-- concurrent guesses cannot all slip under the limit. False means the window
-- budget is spent. The row's own lock serialises concurrent attempts.
CREATE FUNCTION public.web_ceremony_verification_begin(p_user uuid, p_window_seconds integer, p_limit integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE taken integer;
BEGIN
  IF p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 86400
    OR p_limit IS NULL OR p_limit < 1 OR p_limit > 100 THEN
    RAISE EXCEPTION 'Web ceremony verification budget refused';
  END IF;
  INSERT INTO public.web_ceremony_verification_budgets(user_id, window_started_at, attempts)
    VALUES (p_user, clock_timestamp(), 0) ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.web_ceremony_verification_budgets SET window_started_at = clock_timestamp(), attempts = 0
    WHERE user_id = p_user AND window_started_at <= clock_timestamp() - make_interval(secs => p_window_seconds);
  UPDATE public.web_ceremony_verification_budgets SET attempts = attempts + 1
    WHERE user_id = p_user AND attempts < p_limit
    RETURNING attempts INTO taken;
  RETURN taken IS NOT NULL;
END $$;

-- A verified password proves the actor again: the failure budget starts over.
CREATE FUNCTION public.web_ceremony_verification_reset(p_user uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
  DELETE FROM public.web_ceremony_verification_budgets WHERE user_id = p_user;
$$;

ALTER TABLE public.web_ceremony_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web_ceremony_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web_ceremony_verification_budgets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_ceremony_challenges, public.web_ceremony_events,
  public.web_ceremony_verification_budgets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.web_ceremony_challenges, public.web_ceremony_events,
  public.web_ceremony_verification_budgets TO service_role;

-- All routines are private backend operations: no browser role may execute them.
DO $$ DECLARE routine regprocedure;
BEGIN
  FOR routine IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY(ARRAY['web_ceremony_issue','web_ceremony_claim',
      'web_ceremony_release','web_ceremony_finish','web_ceremony_fail',
      'web_ceremony_verification_begin','web_ceremony_verification_reset'])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', routine);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', routine);
  END LOOP;
END $$;
COMMIT;
