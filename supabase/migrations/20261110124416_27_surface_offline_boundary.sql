-- Feature 27 (BPA-OFFLINE-BOUNDARIES): control-plane projection of the offline
-- boundary each release profile admits per surface (Data Model Requirements).
--
-- Closed control-plane class (INV-AUTHZ-028, scripts/migration-rls-control-
-- plane-allowlist.json PLATFORM_CONTROL_PLANE): no tenant_id and no school
-- data. The backend reads it only for the server-derived compiled profile, and
-- the compiled profile always bounds it, so a row here can never admit an
-- offline journey on its own. FIRST_SCHOOL_PORTAL_V1 inserts nothing (profile
-- section 6, LB-18). RLS on, deny-all for anon and authenticated; statements
-- are static (no DO blocks, no EXECUTE, no loops).
--
-- Reversal: DROP TABLE public.surface_offline_boundary;

BEGIN;

CREATE TABLE IF NOT EXISTS public.surface_offline_boundary (
  id                     uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id             text           NOT NULL,
  surface                text           NOT NULL,
  journey_id             text           NOT NULL,
  catalogue_operation_id text           NOT NULL,
  custody_class          text           NOT NULL,
  retention_rule         text           NOT NULL,
  purge_rule             text           NOT NULL,
  effective_from         timestamptz(6) NOT NULL,
  effective_to           timestamptz(6),
  created_at             timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT surface_offline_boundary_surface_check
    CHECK (surface IN ('marketing', 'portal', 'pwa', 'native')),
  CONSTRAINT surface_offline_boundary_text_check CHECK (
    length(btrim(profile_id)) BETWEEN 1 AND 128
    AND length(btrim(journey_id)) BETWEEN 1 AND 128
    AND length(btrim(catalogue_operation_id)) BETWEEN 1 AND 160
    AND length(btrim(custody_class)) BETWEEN 1 AND 64
    AND length(btrim(retention_rule)) BETWEEN 1 AND 256
    AND length(btrim(purge_rule)) BETWEEN 1 AND 256
  ),
  CONSTRAINT surface_offline_boundary_window_check
    CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT surface_offline_boundaries_version_key
    UNIQUE (profile_id, surface, journey_id, catalogue_operation_id, effective_from)
);

CREATE INDEX IF NOT EXISTS surface_offline_boundaries_lookup_idx
  ON public.surface_offline_boundary (profile_id, surface, effective_from);

ALTER TABLE public.surface_offline_boundary ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS surface_offline_boundary_deny_direct ON public.surface_offline_boundary;
CREATE POLICY surface_offline_boundary_deny_direct ON public.surface_offline_boundary
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.surface_offline_boundary FROM anon, authenticated;

COMMIT;
