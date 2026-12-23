-- Feature 33 FR-020 (feature 79 FR-008): a redirect allowlist entry is an exact
-- origin AND an exact path prefix. path_prefixes[i] belongs to origins[i]; a
-- draft stored with no path admits nothing. Also tightens the database to the
-- canonical origins the service accepts (no default or zero-padded port, no
-- shorthand numeric host, one origin per element). Additive: one column, two
-- functions, two constraints added NOT VALID so no existing row is checked,
-- changed or backfilled.
--
-- Restore path: forward recovery. Reversal is a new migration that drops the
-- two constraints, the two functions and then the column, after the build that
-- reads it has been reverted.
BEGIN;

ALTER TABLE public.redirect_allowlist_version_drafts
  ADD COLUMN IF NOT EXISTS path_prefixes TEXT[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.bpa_redirect_origins_canonical(origins TEXT[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM unnest(origins) AS o
    WHERE o ~ '\s'
      OR o ~ '^(https://[^/]*:443|http://[^/]*:80)$'
      OR o ~ ':0[0-9]+$'
      OR (
        o ~ '(//|\.)([0-9]+|0x[0-9a-f]*)\.?(:[0-9]+)?$'
        AND o !~ '^https?://((25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])(:[0-9]+)?$'
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.bpa_redirect_paths_exact(paths TEXT[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM unnest(paths) AS p
    WHERE p IS NULL
      OR length(p) > 500
      OR p !~ '^/[^[:space:]*\\?#]*$'
      OR p ~ '//'
      OR p ~ '(^|/)\.{1,2}(/|$)'
  )
$$;

REVOKE ALL ON FUNCTION public.bpa_redirect_origins_canonical(TEXT[])
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bpa_redirect_paths_exact(TEXT[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bpa_redirect_origins_canonical(TEXT[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.bpa_redirect_paths_exact(TEXT[]) TO service_role;

ALTER TABLE public.redirect_allowlist_version_drafts
  DROP CONSTRAINT IF EXISTS redirect_allowlist_version_drafts_paths_check;
ALTER TABLE public.redirect_allowlist_version_drafts
  ADD CONSTRAINT redirect_allowlist_version_drafts_paths_check CHECK (
    cardinality(path_prefixes) = cardinality(origins)
    AND public.bpa_redirect_paths_exact(path_prefixes)
  ) NOT VALID;
ALTER TABLE public.redirect_allowlist_version_drafts
  DROP CONSTRAINT IF EXISTS redirect_allowlist_version_drafts_strict_origins_check;
ALTER TABLE public.redirect_allowlist_version_drafts
  ADD CONSTRAINT redirect_allowlist_version_drafts_strict_origins_check CHECK (
    public.bpa_redirect_origins_canonical(origins)
  ) NOT VALID;

COMMIT;
