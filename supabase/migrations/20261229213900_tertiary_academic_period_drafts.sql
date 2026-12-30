-- BP-BLUEPRINT-0504-001 (FR-002), J094. An academic period version is drafted
-- by one person and published by another. The draft is kept as sent and is
-- never changed.
-- Review declarations (gate 73)
-- Restore path: additive. One new table; reversal is a new migration that drops
--   tertiary_academic_period_drafts. Drafts written since apply are lost by it.
-- End of review declarations.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_academic_period_drafts (
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  intent_id       varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  period_key      varchar(64) NOT NULL CHECK (btrim(period_key) <> ''),
  payload         jsonb NOT NULL,
  author_id       uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS tertiary_academic_period_drafts_school_idx
  ON public.tertiary_academic_period_drafts (tenant_id, organization_id, created_at DESC);

ALTER TABLE public.tertiary_academic_period_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_academic_period_drafts_deny_direct ON public.tertiary_academic_period_drafts;
CREATE POLICY tertiary_academic_period_drafts_deny_direct ON public.tertiary_academic_period_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
