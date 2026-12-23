-- Feature 03 FR-011..FR-017 and feature 14 (INV-TENANCY-030): every school-owned
-- learner record table has an access path that leads with its tenant, then its
-- school. Indexes only; no row is read, changed or moved.
--
-- Forward recovery: nothing depends on these indexes. To withdraw them, ship a
-- later forward migration that drops them; no data is affected.

CREATE INDEX IF NOT EXISTS idx_learner_record_publications_tenant_school
  ON public.learner_record_publications (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_learner_achievement_details_tenant_school
  ON public.learner_achievement_details (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_learner_certificate_details_tenant_school
  ON public.learner_certificate_details (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_learner_team_membership_details_tenant_school
  ON public.learner_team_membership_details (tenant_id, organization_id);
