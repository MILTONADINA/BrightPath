-- INV-AUTHZ-564 / J136 (PROVISIONAL): the draft and publication tables hold
-- tenant cancellation policies only. Every row names a tenant and every term is
-- a typed column. Neither table has a writer on any released runtime, so both
-- must be empty: the migration refuses to move or drop a stored row.
-- Forward recovery: a wrong version is superseded by publishing a new one.
-- Scope classes:
--   commercial_policy_drafts        TENANT  owner: platform commercial policy
--   commercial_policy_publications  TENANT  owner: platform commercial policy
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.commercial_policy_drafts)
    OR EXISTS (SELECT 1 FROM public.commercial_policy_publications) THEN
    RAISE EXCEPTION 'commercial policy history exists; move it by a reviewed data migration first';
  END IF;
END $$;

ALTER TABLE public.commercial_policy_drafts
  DROP CONSTRAINT commercial_policy_drafts_scope,
  DROP CONSTRAINT commercial_policy_drafts_window,
  DROP CONSTRAINT commercial_policy_drafts_intent;
DROP INDEX public.commercial_policy_drafts_page;

ALTER TABLE public.commercial_policy_drafts
  DROP COLUMN family,
  DROP COLUMN terms,
  ALTER COLUMN tenant_id SET NOT NULL,
  ADD COLUMN notice_period_days integer NOT NULL CHECK (notice_period_days >= 0),
  ADD COLUMN appeal_period_days integer NOT NULL CHECK (appeal_period_days >= 0),
  ADD COLUMN reactivation_window_days integer NOT NULL CHECK (reactivation_window_days >= 0),
  ADD COLUMN retained_paths text[] NOT NULL,
  ADD COLUMN source_ref varchar(200) NOT NULL CHECK (length(source_ref) >= 1),
  ADD CONSTRAINT commercial_policy_drafts_intent UNIQUE (tenant_id, intent_id);

CREATE INDEX commercial_policy_drafts_page
  ON public.commercial_policy_drafts (tenant_id, created_at DESC, id DESC);

ALTER TABLE public.commercial_policy_publications
  ALTER COLUMN tenant_id SET NOT NULL;
COMMIT;
