-- BP-TERTIARY-PROGRAMME-VERSION-001 (FR-019 / US-88.9).
-- Immutable programme draft versions. Each version is one row; a superseding
-- draft is a new row with version + 1 and never an update, so a registration or
-- offering that cites an older programme version keeps it. Component references
-- name course keys that must belong to the same leaf school; rule provenance is
-- required per rule reference; the effective interval is ordered.
-- A programme draft is a catalogue definition only: it creates no offering,
-- registration or achievement and publishes nothing (FR-021).
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_programme_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  programme_key      varchar(64) NOT NULL CHECK (btrim(programme_key) <> ''),
  version            integer NOT NULL CHECK (version >= 1),
  components         text[] NOT NULL DEFAULT '{}',
  rule_provenance    text[] NOT NULL DEFAULT '{}',
  effective_from     date NOT NULL,
  effective_to       date,
  intent_id          varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  actor_id           uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_programme_versions_version_key UNIQUE (tenant_id, organization_id, programme_key, version),
  CONSTRAINT tertiary_programme_versions_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_programme_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_programme_versions_deny_direct ON public.tertiary_programme_versions;
CREATE POLICY tertiary_programme_versions_deny_direct ON public.tertiary_programme_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
