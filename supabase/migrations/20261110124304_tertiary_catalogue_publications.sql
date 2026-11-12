-- BP-TERTIARY-CATALOGUE-PUBLICATION-001 (FR-021 / US-88.9).
-- An immutable catalogue closure publication: one row per published manifest of
-- same-leaf catalogue items. A later publication is a new row with the next
-- version and never an update. Publication does not edit any draft version and
-- creates no offering, registration or achievement.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_catalogue_publications (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  publication_version integer NOT NULL CHECK (publication_version >= 1),
  item_count         integer NOT NULL CHECK (item_count >= 1),
  manifest           jsonb NOT NULL CHECK (jsonb_typeof(manifest) = 'array'),
  intent_id          varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  actor_id           uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_catalogue_publications_version_key UNIQUE (tenant_id, organization_id, publication_version),
  CONSTRAINT tertiary_catalogue_publications_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_catalogue_publications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_catalogue_publications_deny_direct ON public.tertiary_catalogue_publications;
CREATE POLICY tertiary_catalogue_publications_deny_direct ON public.tertiary_catalogue_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
