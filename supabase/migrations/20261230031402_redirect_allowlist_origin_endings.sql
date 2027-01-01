-- Feature 33 FR-032 (brief b0101, J199): the ending of one origin of a surface.
-- Append-only: an ending only narrows what the reader admits; a later
-- publication naming the origin admits it again. Additive; nothing is seeded.
-- The version number is provisional and renumbered at landing.
--
-- No tenant data and no tenant_id; written only by the backend operator path.
--
-- Scope class (feature 14 FR-014): CONTROL_PLANE, owner platform operations
-- (feature 79). No accepted review on file; ledger BM-402.
--
-- Restore path: forward recovery (a new migration drops the triggers, then the
-- table; the reader of the reverted build ignores endings).
BEGIN;

CREATE TABLE IF NOT EXISTS public.redirect_allowlist_origin_endings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  surface VARCHAR(20) NOT NULL CHECK (surface IN ('portal', 'marketing', 'api', 'native')),
  origin VARCHAR(255) NOT NULL CHECK (
    origin ~ '^(https://[a-z0-9.-]+|http://(localhost|127\.0\.0\.1))(:[0-9]{1,5})?$'
  ),
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  ended_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT redirect_allowlist_origin_endings_intent_key UNIQUE (intent_id)
);
CREATE INDEX IF NOT EXISTS idx_redirect_allowlist_origin_endings_surface
  ON public.redirect_allowlist_origin_endings (surface, ended_at DESC);

DROP TRIGGER IF EXISTS redirect_allowlist_origin_endings_immutable
  ON public.redirect_allowlist_origin_endings;
CREATE TRIGGER redirect_allowlist_origin_endings_immutable
  BEFORE UPDATE OR DELETE ON public.redirect_allowlist_origin_endings
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS redirect_allowlist_origin_endings_no_truncate
  ON public.redirect_allowlist_origin_endings;
CREATE TRIGGER redirect_allowlist_origin_endings_no_truncate
  BEFORE TRUNCATE ON public.redirect_allowlist_origin_endings
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();

ALTER TABLE public.redirect_allowlist_origin_endings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.redirect_allowlist_origin_endings FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS redirect_allowlist_origin_endings_deny_direct ON public.redirect_allowlist_origin_endings;
CREATE POLICY redirect_allowlist_origin_endings_deny_direct ON public.redirect_allowlist_origin_endings
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
