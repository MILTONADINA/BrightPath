-- Feature 24 JP-3 (audit J127, PROVISIONAL). A jurisdiction profile draft says
-- who supplied the legal matrix it refers to. The text of a law is never stored.
-- Nothing existing is altered: drafts made before this column keep NULL, and the
-- route requires the value for every new draft.
-- Forward recovery: the column is new. To withdraw it, ship a later migration
-- that drops jurisdiction_profile_drafts.supplied_by.
BEGIN;

ALTER TABLE public.jurisdiction_profile_drafts
  ADD COLUMN IF NOT EXISTS supplied_by varchar(200)
    CONSTRAINT jurisdiction_profile_drafts_supplied_by_check
    CHECK (supplied_by IS NULL OR btrim(supplied_by) <> '');

COMMIT;
