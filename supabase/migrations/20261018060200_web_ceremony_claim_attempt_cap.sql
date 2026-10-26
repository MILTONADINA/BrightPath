-- ADR-005 / AUTH-WEB-AC-006 / INV-SEC-030.
-- The attempt cap must bound EVERY way a ceremony challenge accrues attempts.
-- 20261018060100 counted an abandoned CLAIMED row's reclaim in `attempts` but
-- only web_ceremony_release compared `attempts` with the maximum, so a link
-- whose claimants kept crashing could be reclaimed past the cap (bounded only
-- by expires_at). web_ceremony_claim now takes the same maximum: reclaiming an
-- abandoned claim that would reach it fails the challenge terminally instead,
-- exactly as web_ceremony_release does. Same catalogue class, scope and
-- privileges as 20261018060100 (service_role only); this file only replaces
-- one routine and is therefore additive to the already-defined table.
BEGIN;

DROP FUNCTION public.web_ceremony_claim(text, text, text, uuid);

CREATE FUNCTION public.web_ceremony_claim(p_hash text, p_purpose text, p_origin text, p_claim uuid, p_max_attempts integer)
RETURNS SETOF public.web_ceremony_challenges LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE claimed public.web_ceremony_challenges; existing public.web_ceremony_challenges; exhausted public.web_ceremony_challenges;
BEGIN
  IF p_claim IS NULL OR p_hash IS NULL OR p_purpose IS NULL OR p_origin IS NULL THEN RETURN; END IF;
  IF p_max_attempts IS NULL OR p_max_attempts < 1 OR p_max_attempts > 100 THEN
    RAISE EXCEPTION 'Web ceremony claim refused';
  END IF;
  -- An abandoned claim whose reclaim would reach the attempt cap is not
  -- reclaimed: the challenge fails terminally (the stale claimant is voided).
  UPDATE public.web_ceremony_challenges SET state = 'FAILED', claim_id = NULL, claimed_at = NULL,
      attempts = attempts + 1, terminal_at = clock_timestamp()
    WHERE token_hash = p_hash AND purpose = p_purpose AND origin = p_origin
      AND state = 'CLAIMED' AND claimed_at <= clock_timestamp() - interval '360 seconds'
      AND attempts + 1 >= p_max_attempts
    RETURNING * INTO exhausted;
  IF exhausted.id IS NOT NULL THEN
    INSERT INTO public.web_ceremony_events(challenge_id, user_id, purpose, kind)
      VALUES (exhausted.id, exhausted.user_id, exhausted.purpose, 'FAILED');
    INSERT INTO public.web_ceremony_events(challenge_id, user_id, purpose, kind)
      VALUES (exhausted.id, exhausted.user_id, exhausted.purpose, 'DENIED');
    RETURN;
  END IF;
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

REVOKE ALL ON FUNCTION public.web_ceremony_claim(text, text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.web_ceremony_claim(text, text, text, uuid, integer) TO service_role;
COMMIT;
