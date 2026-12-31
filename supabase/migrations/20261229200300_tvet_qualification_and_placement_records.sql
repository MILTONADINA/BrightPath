-- J161 (feature 91 FR-022, FR-023) and J085 (feature 92 FR-018, FR-019).
-- Expand only: two new append-only tables, one added unique index, and the
-- closed request-family list of 20261229200100 extended by two values. No
-- existing row is changed, mapped or imported.
BEGIN;
ALTER TABLE public.tvet_producer_submissions DROP CONSTRAINT tvet_producer_submissions_family_check;
ALTER TABLE public.tvet_producer_submissions ADD CONSTRAINT tvet_producer_submissions_family_check
  CHECK (family IN ('competency_rule_versions', 'competency_outcome_invalidations',
    'competency_assessor_qualifications', 'placement_records'));
CREATE UNIQUE INDEX competency_assessor_qualifications_scope_id
  ON public.competency_assessor_qualifications (tenant_id, organization_id, id);
CREATE TABLE public.competency_assessor_qualification_withdrawals (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  qualification_id uuid NOT NULL,
  effective_from timestamptz NOT NULL,
  withdrawn_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence_ref text NOT NULL CHECK (length(btrim(evidence_ref)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, qualification_id),
  FOREIGN KEY (tenant_id, organization_id, qualification_id)
    REFERENCES public.competency_assessor_qualifications(tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE TABLE public.tvet_placement_record_versions (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  attachment_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  partner_id uuid NOT NULL REFERENCES public.industry_partners(id) ON DELETE RESTRICT,
  version_no integer NOT NULL CHECK (version_no >= 1),
  withdrawn boolean NOT NULL,
  effective_from timestamptz NOT NULL,
  effective_until timestamptz,
  published_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence_ref text NOT NULL CHECK (length(btrim(evidence_ref)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, attachment_id, version_no),
  CHECK (effective_until IS NULL OR effective_until > effective_from),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX tvet_placement_record_versions_partner
  ON public.tvet_placement_record_versions (tenant_id, partner_id);
ALTER TABLE public.competency_assessor_qualification_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tvet_placement_record_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.competency_assessor_qualification_withdrawals, public.tvet_placement_record_versions
  FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.competency_assessor_qualification_withdrawals, public.tvet_placement_record_versions
  TO service_role;
CREATE TRIGGER competency_assessor_qualification_withdrawals_immutable BEFORE UPDATE OR DELETE
  ON public.competency_assessor_qualification_withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE TRIGGER competency_assessor_qualification_withdrawals_no_truncate BEFORE TRUNCATE
  ON public.competency_assessor_qualification_withdrawals
  FOR EACH STATEMENT EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE TRIGGER tvet_placement_record_versions_immutable BEFORE UPDATE OR DELETE
  ON public.tvet_placement_record_versions
  FOR EACH ROW EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE TRIGGER tvet_placement_record_versions_no_truncate BEFORE TRUNCATE
  ON public.tvet_placement_record_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE POLICY competency_assessor_qualification_withdrawals_no_client ON public.competency_assessor_qualification_withdrawals FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY tvet_placement_record_versions_no_client ON public.tvet_placement_record_versions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMIT;
-- Forward recovery: reversal is a new migration that drops the two new tables
-- and the added index and restores the two-value family list, after no request
-- row of the two new families exists. Until then, disabling the two producer
-- routes leaves both readers as they were for schools with no published row.
