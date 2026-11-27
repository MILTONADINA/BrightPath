BEGIN;

-- Collapse historical races before installing the natural key. If any copy is
-- terminal, the surviving exact-token row is terminal too; revocation wins.
CREATE TEMP TABLE user_session_survivors ON COMMIT DROP AS
SELECT
  user_id,
  session_token,
  (array_agg(
    id ORDER BY
      CASE WHEN is_active IS NOT TRUE OR ended_at IS NOT NULL THEN 0 ELSE 1 END,
      COALESCE(ended_at, updated_at, started_at) DESC NULLS LAST,
      id
  ))[1] AS survivor_id,
  bool_or(is_active IS NOT TRUE OR ended_at IS NOT NULL) AS has_terminal,
  min(ended_at) FILTER (WHERE ended_at IS NOT NULL) AS first_ended_at
FROM public.user_sessions
GROUP BY user_id, session_token
HAVING count(*) > 1;

UPDATE public.user_sessions AS sessions
SET
  is_active = CASE WHEN survivors.has_terminal THEN false ELSE true END,
  ended_at = CASE
    WHEN survivors.has_terminal
      THEN COALESCE(survivors.first_ended_at, sessions.updated_at, now())
    ELSE NULL
  END
FROM user_session_survivors AS survivors
WHERE sessions.id = survivors.survivor_id;

DELETE FROM public.user_sessions AS sessions
USING user_session_survivors AS survivors
WHERE sessions.user_id = survivors.user_id
  AND sessions.session_token = survivors.session_token
  AND sessions.id <> survivors.survivor_id;

ALTER TABLE public.user_sessions
  ADD CONSTRAINT user_sessions_user_token_uniq
  UNIQUE (user_id, session_token);

COMMIT;
