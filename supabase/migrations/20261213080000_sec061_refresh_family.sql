-- INV-SEC-235. Closed catalogue class: server-managed identity-session.
-- Extend the existing durable BFF family row; no new table or client policy.
-- Receipts are domain-separated HMACs using retained BFF_HANDLE_KEY_* versions,
-- bound to the verified principal and BFF session. Never store a raw token.
-- Receipts inherit absolute_expires_at and cascade with the existing session;
-- no receipt survives deletion of its family. Keep receipts until family expiry.
BEGIN;
ALTER TABLE public.bff_sessions
  ADD COLUMN consumed_refresh_hashes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN consumed_refresh_count integer NOT NULL DEFAULT 0
    CHECK (consumed_refresh_count >= 0),
  ADD CONSTRAINT bff_refresh_receipts_cardinality
    CHECK (cardinality(consumed_refresh_hashes) = consumed_refresh_count);

CREATE FUNCTION public.bff_consume_refresh(
  p_session uuid, p_user uuid, p_attempt uuid, p_generation integer,
  p_hashes text[], p_provider_session uuid
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, public AS $$
DECLARE s public.bff_sessions;
BEGIN
  -- Same lock order as every existing session transition. No network/lease retry.
  PERFORM 1 FROM public.bff_session_principals WHERE user_id = p_user FOR UPDATE;
  SELECT * INTO s FROM public.bff_sessions
    WHERE id = p_session AND user_id = p_user AND state = 'REFRESHING'
      AND refresh_attempt = p_attempt AND generation = p_generation
      AND refresh_deadline > clock_timestamp()
      AND idle_expires_at > clock_timestamp() AND absolute_expires_at > clock_timestamp()
    FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF cardinality(p_hashes) IS NULL OR cardinality(p_hashes) NOT BETWEEN 1 AND 8
    OR EXISTS (SELECT 1 FROM unnest(p_hashes) h
      WHERE h IS NULL OR h !~ '^[A-Za-z0-9_-]{1,32}\.[0-9a-f]{64}$') THEN
    RAISE EXCEPTION 'BFF refresh receipt refused';
  END IF;
  IF s.consumed_refresh_hashes && p_hashes THEN
    -- Reuse the existing transactional security-event writer (REVOKED); no
    -- new audit-fact call site or audit-chain-lock writer is introduced.
    PERFORM public.bff_revoke_session(s.handle_hash);
    -- GoTrue's own logout deletes this exact row and cascades refresh tokens.
    -- This also works for an expired JWT, unlike its JWT-bound logout API.
    DELETE FROM auth.sessions WHERE id = p_provider_session AND user_id = p_user;
    RETURN false;
  END IF;
  UPDATE public.bff_sessions
    SET consumed_refresh_hashes = array_append(consumed_refresh_hashes, p_hashes[1]),
        consumed_refresh_count = consumed_refresh_count + 1
    WHERE id = p_session AND user_id = p_user;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.bff_consume_refresh(uuid,uuid,uuid,integer,text[],uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bff_consume_refresh(uuid,uuid,uuid,integer,text[],uuid)
  TO service_role;
COMMIT;
