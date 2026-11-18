-- BPA-RECRUITMENT (features/feature-32-recruitment.md FR-001, FR-002, FR-003).
--
-- An offer now references the application aggregate (application_id) instead of
-- an opaque staff reference. The opaque candidate_ref stays only on rows written
-- before this migration (the column becomes nullable); every new offer carries
-- application_id, enforced by a CHECK.
--
-- Terms stay versioned and immutable (FR-003). A new offer after a withdrawal is a
-- NEW offer version for the same application that supersedes the withdrawn one:
-- version_no counts up, supersedes_offer_id points at the withdrawn version and
-- the withdrawn version is retained, never edited. At most one offer per
-- application is live (issued or accepted) at a time (partial unique index).
--
-- The employment relationship a conversion creates links to the application and
-- creates no person, payee, role or account (payee creation belongs to payroll).

ALTER TABLE public.recruitment_offers
  ADD COLUMN IF NOT EXISTS application_id uuid,
  ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS supersedes_offer_id uuid;

ALTER TABLE public.recruitment_offers
  ALTER COLUMN candidate_ref DROP NOT NULL;

ALTER TABLE public.recruitment_offers
  DROP CONSTRAINT IF EXISTS recruitment_offers_version_positive;
ALTER TABLE public.recruitment_offers
  ADD CONSTRAINT recruitment_offers_version_positive CHECK (version_no > 0);

ALTER TABLE public.recruitment_offers
  DROP CONSTRAINT IF EXISTS recruitment_offers_subject_present;
ALTER TABLE public.recruitment_offers
  ADD CONSTRAINT recruitment_offers_subject_present
  CHECK (application_id IS NOT NULL OR candidate_ref IS NOT NULL);

ALTER TABLE public.recruitment_offers
  DROP CONSTRAINT IF EXISTS recruitment_offers_supersession_linked;
ALTER TABLE public.recruitment_offers
  ADD CONSTRAINT recruitment_offers_supersession_linked
  CHECK ((version_no = 1) = (supersedes_offer_id IS NULL));

ALTER TABLE public.recruitment_offers
  DROP CONSTRAINT IF EXISTS recruitment_offers_application_scope;
ALTER TABLE public.recruitment_offers
  ADD CONSTRAINT recruitment_offers_application_scope FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.recruitment_applications (tenant_id, organization_id, id) ON DELETE RESTRICT;

ALTER TABLE public.recruitment_offers
  DROP CONSTRAINT IF EXISTS recruitment_offers_supersedes_scope;
ALTER TABLE public.recruitment_offers
  ADD CONSTRAINT recruitment_offers_supersedes_scope FOREIGN KEY (tenant_id, organization_id, supersedes_offer_id)
    REFERENCES public.recruitment_offers (tenant_id, organization_id, id) ON DELETE RESTRICT;

ALTER TABLE public.recruitment_offers
  DROP CONSTRAINT IF EXISTS recruitment_offers_one_per_version;
ALTER TABLE public.recruitment_offers
  ADD CONSTRAINT recruitment_offers_one_per_version
  UNIQUE (tenant_id, organization_id, application_id, version_no);

CREATE UNIQUE INDEX IF NOT EXISTS recruitment_offers_one_live_per_application
  ON public.recruitment_offers (tenant_id, organization_id, application_id)
  WHERE application_id IS NOT NULL AND state IN ('issued', 'accepted');

ALTER TABLE public.recruitment_employment_relationships
  ADD COLUMN IF NOT EXISTS application_id uuid;

ALTER TABLE public.recruitment_employment_relationships
  ALTER COLUMN candidate_ref DROP NOT NULL;

ALTER TABLE public.recruitment_employment_relationships
  DROP CONSTRAINT IF EXISTS recruitment_employment_subject_present;
ALTER TABLE public.recruitment_employment_relationships
  ADD CONSTRAINT recruitment_employment_subject_present
  CHECK (application_id IS NOT NULL OR candidate_ref IS NOT NULL);

ALTER TABLE public.recruitment_employment_relationships
  DROP CONSTRAINT IF EXISTS recruitment_employment_application_scope;
ALTER TABLE public.recruitment_employment_relationships
  ADD CONSTRAINT recruitment_employment_application_scope FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.recruitment_applications (tenant_id, organization_id, id) ON DELETE RESTRICT;
