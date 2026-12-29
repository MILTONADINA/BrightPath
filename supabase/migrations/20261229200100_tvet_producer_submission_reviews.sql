-- J160/J162, feature 91 FR-001/005/008/015/016; standing answers A1-A4.
-- Requests are not effective rules or invalidations. Independent approval appends
-- the effective record and its review in the same backend transaction.
-- Forward recovery: two new tables and their triggers only, so stop the writers
-- (revoke the service_role insert) and correct with a later migration; the
-- append-only requests and reviews are not edited or deleted.
BEGIN;
CREATE TABLE public.tvet_producer_submissions (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('competency_rule_versions', 'competency_outcome_invalidations')),
  author_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  -- Ids, states and the concurrency base of a request are typed, never payload
  -- keys (feature 14 FR-008). Which of them a request carries is its family's.
  action text CHECK (action IN ('grant', 'withdraw')),
  attachment_id uuid,
  base_version integer CHECK (base_version >= 0),
  certification_rule_version_id uuid,
  expected_rule_version_id uuid,
  effective_from timestamptz,
  effective_until timestamptz,
  external boolean,
  outcome_id uuid,
  partner_id uuid,
  programme_id uuid,
  qualification_id uuid,
  rule_key text,
  rule_version_id uuid,
  staff_id uuid,
  unit_key text,
  withdrawn boolean,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'
    AND NOT (payload ?| ARRAY['intentId', 'authorId', 'action', 'attachmentId',
      'baseVersion', 'certificationRuleVersionId', 'expectedRuleVersionId',
      'external', 'outcomeId', 'partnerId', 'programmeId', 'qualificationId',
      'ruleKey', 'ruleVersionId', 'staffId', 'unitKey', 'withdrawn',
      'effectiveFrom', 'effectiveUntil'])),
  request_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT
);
CREATE TABLE public.tvet_producer_reviews (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  submission_id uuid NOT NULL,
  reviewer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  decision text NOT NULL CHECK (decision IN ('approve', 'reject')),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence_ref text NOT NULL CHECK (length(btrim(evidence_ref)) > 0),
  request_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, submission_id),
  FOREIGN KEY (tenant_id, organization_id, submission_id)
    REFERENCES public.tvet_producer_submissions(tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX tvet_producer_submissions_scope_page ON public.tvet_producer_submissions
  (tenant_id, organization_id, family, id);
ALTER TABLE public.tvet_producer_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tvet_producer_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tvet_producer_submissions, public.tvet_producer_reviews FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.tvet_producer_submissions, public.tvet_producer_reviews TO service_role;
CREATE FUNCTION public.tvet_producer_history_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'TVET_PRODUCER_HISTORY_APPEND_ONLY';
END;
$$;
CREATE TRIGGER tvet_producer_submissions_immutable BEFORE UPDATE OR DELETE ON public.tvet_producer_submissions
  FOR EACH ROW EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE TRIGGER tvet_producer_submissions_no_truncate BEFORE TRUNCATE ON public.tvet_producer_submissions
  FOR EACH STATEMENT EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE TRIGGER tvet_producer_reviews_immutable BEFORE UPDATE OR DELETE ON public.tvet_producer_reviews
  FOR EACH ROW EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE TRIGGER tvet_producer_reviews_no_truncate BEFORE TRUNCATE ON public.tvet_producer_reviews
  FOR EACH STATEMENT EXECUTE FUNCTION public.tvet_producer_history_guard();
CREATE FUNCTION public.tvet_producer_review_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.tvet_producer_submissions s
    WHERE s.tenant_id = NEW.tenant_id AND s.organization_id = NEW.organization_id
      AND s.id = NEW.submission_id AND s.author_id = NEW.reviewer_id) THEN
    RAISE EXCEPTION 'PRODUCER.SELF_APPROVAL.REFUSED';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER tvet_producer_reviews_separation BEFORE INSERT ON public.tvet_producer_reviews
  FOR EACH ROW EXECUTE FUNCTION public.tvet_producer_review_guard();
CREATE POLICY tvet_producer_submissions_no_client ON public.tvet_producer_submissions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY tvet_producer_reviews_no_client ON public.tvet_producer_reviews FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMIT;
