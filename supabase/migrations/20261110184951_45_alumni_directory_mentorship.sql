-- Feature 45: alumni directory and mentorship
-- (features/feature-45-alumni-directory-mentorship.md, Data Model Requirements).
-- Expand-only: new tables, each with tenant_id + ADR-006 leaf organization_id,
-- composite same-scope foreign keys, RLS enabled and a static deny-direct
-- policy for anon/authenticated (backend Prisma is the only path). No legacy
-- row is published (directory default private). Reversible: the down path
-- drops only these tables.

BEGIN;

CREATE TABLE IF NOT EXISTS public.alumni_directory_disclosure_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  min_cohort integer NOT NULL CHECK (min_cohort >= 10),
  mode varchar(20) NOT NULL CHECK (mode IN ('DENY')),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT alumni_directory_disclosure_policies_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.alumni_directory_query_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  day date NOT NULL,
  filter_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_dir_budget_combo_key UNIQUE (tenant_id, organization_id, actor_id, day, filter_digest),
  CONSTRAINT alumni_directory_query_budgets_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentor_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  alumni_id uuid NOT NULL REFERENCES public.alumni(id) ON DELETE RESTRICT,
  mentor_user_id uuid NOT NULL,
  expertise varchar(200) NOT NULL,
  programme varchar(120),
  industry varchar(120),
  availability varchar(200) NOT NULL,
  purpose_grant_ref varchar(100) NOT NULL,
  state varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (state IN ('ACTIVE', 'WITHDRAWN')),
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mentor_offers_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT mentor_offers_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentorship_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  learner_id uuid NOT NULL,
  learner_user_id uuid NOT NULL,
  programme varchar(120),
  industry varchar(120),
  eligibility_basis varchar(50) NOT NULL,
  guardian_consent_id uuid,
  state varchar(20) NOT NULL DEFAULT 'OPEN' CHECK (state IN ('OPEN', 'MATCHED', 'CLOSED')),
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mentorship_requests_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT mentorship_requests_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentorship_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  request_id uuid NOT NULL,
  offer_id uuid NOT NULL,
  factors jsonb NOT NULL CHECK (jsonb_typeof(factors) = 'object' AND NOT (factors ? 'score') AND NOT (factors ? 'rank')),
  state varchar(20) NOT NULL DEFAULT 'PENDING_REVIEW' CHECK (state IN ('PENDING_REVIEW', 'APPROVED', 'REJECTED')),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mentorship_proposals_pair_key UNIQUE (tenant_id, organization_id, request_id, offer_id),
  CONSTRAINT mentorship_proposals_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentorship_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  proposal_id uuid NOT NULL,
  reviewer_id uuid NOT NULL,
  conflict_result varchar(20) NOT NULL CHECK (conflict_result IN ('CLEAR', 'FLAGGED')),
  suitability varchar(20) NOT NULL CHECK (suitability IN ('SUITABLE', 'UNSUITABLE')),
  disclosure varchar(20) NOT NULL CHECK (disclosure IN ('COMPLETE', 'INCOMPLETE')),
  consent varchar(20) NOT NULL CHECK (consent IN ('CONFIRMED', 'MISSING')),
  decision varchar(20) NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
  reason varchar(500) NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mentorship_reviews_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT mentorship_reviews_approved_all_pass CHECK (decision <> 'APPROVED' OR (conflict_result = 'CLEAR' AND suitability = 'SUITABLE' AND disclosure = 'COMPLETE' AND consent = 'CONFIRMED')),
  CONSTRAINT mentorship_reviews_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentorship_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  offer_id uuid NOT NULL,
  request_id uuid NOT NULL,
  review_id uuid NOT NULL UNIQUE,
  mentor_user_id uuid NOT NULL,
  mentee_user_id uuid NOT NULL,
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  state varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (state IN ('ACTIVE', 'SUSPENDED', 'ENDED')),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (window_end > window_start),
  CHECK (mentor_user_id <> mentee_user_id),
  CONSTRAINT mentorship_relationships_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentorship_check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  relationship_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  status varchar(20) NOT NULL CHECK (status IN ('OK', 'CONCERN')),
  occurred_at timestamptz NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mentorship_check_ins_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT mentorship_check_ins_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentorship_complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  relationship_id uuid NOT NULL,
  raised_by uuid NOT NULL,
  category varchar(40) NOT NULL,
  summary varchar(1000) NOT NULL,
  routed_to varchar(20) NOT NULL DEFAULT 'SAFEGUARDING' CHECK (routed_to = 'SAFEGUARDING'),
  state varchar(20) NOT NULL DEFAULT 'OPEN',
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mentorship_complaints_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT mentorship_complaints_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentorship_relationship_exits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  relationship_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  mode varchar(20) NOT NULL CHECK (mode IN ('EXIT', 'REASSIGN')),
  reason_code varchar(40) NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mentorship_exits_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT mentorship_relationship_exits_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentorship_event_inventories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  purpose varchar(300) NOT NULL,
  measure_kinds varchar(20)[] NOT NULL CHECK (measure_kinds <@ ARRAY['CONNECTION', 'MEETING', 'FEEDBACK', 'OUTCOME']::varchar(20)[]),
  denominator_rule varchar(300) NOT NULL,
  nonresponse_rule varchar(300) NOT NULL,
  retention_rule varchar(300) NOT NULL,
  kill_switch boolean NOT NULL DEFAULT false,
  approved_by uuid,
  approved_at timestamptz,
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mentorship_inventories_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CHECK ((approved_by IS NULL) = (approved_at IS NULL)),
  CONSTRAINT mentorship_event_inventories_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.mentorship_measures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  inventory_id uuid NOT NULL,
  relationship_id uuid NOT NULL,
  kind varchar(20) NOT NULL CHECK (kind IN ('CONNECTION', 'MEETING', 'FEEDBACK', 'OUTCOME')),
  observed boolean NOT NULL,
  recorded_by uuid NOT NULL,
  occurred_at timestamptz NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mentorship_measures_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT mentorship_measures_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.alumni_success_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  subject_alumni_id uuid NOT NULL REFERENCES public.alumni(id) ON DELETE RESTRICT,
  headline varchar(200) NOT NULL,
  body varchar(4000) NOT NULL,
  state varchar(20) NOT NULL DEFAULT 'DRAFT' CHECK (state IN ('DRAFT', 'PUBLISHED', 'WITHDRAWN')),
  version integer NOT NULL DEFAULT 1,
  created_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_success_stories_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT alumni_success_stories_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.alumni_story_claim_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  story_id uuid NOT NULL,
  verifier_id uuid NOT NULL,
  evidence_ref varchar(200) NOT NULL,
  story_version integer NOT NULL,
  intent_id uuid NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_story_claims_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT alumni_story_claim_verifications_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.alumni_story_subject_authorities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  story_id uuid NOT NULL,
  basis varchar(30) NOT NULL CHECK (basis IN ('SUBJECT_CONSENT', 'LAWFUL_BASIS')),
  receipt_ref varchar(200) NOT NULL,
  approved_fields varchar(40)[] NOT NULL,
  recorded_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CONSTRAINT alumni_story_subjects_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT alumni_story_subject_authorities_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.alumni_story_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  story_id uuid NOT NULL,
  audience varchar(30) NOT NULL,
  fields varchar(40)[] NOT NULL CHECK (cardinality(fields) > 0),
  media_object_refs varchar(100)[] NOT NULL DEFAULT '{}' CHECK (cardinality(media_object_refs) = 0),
  expires_at timestamptz NOT NULL,
  published_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  withdrawn_by uuid,
  withdrawal_kind varchar(20) CHECK (withdrawal_kind IS NULL OR withdrawal_kind IN ('WITHDRAWN', 'CORRECTED')),
  CONSTRAINT alumni_story_publications_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CHECK (expires_at > published_at),
  CONSTRAINT alumni_story_publications_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE CASCADE
);

ALTER TABLE public.alumni_success_stories ADD CONSTRAINT alumni_success_stories_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.mentor_offers ADD CONSTRAINT mentor_offers_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.mentorship_event_inventories ADD CONSTRAINT mentorship_event_inventories_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.mentorship_proposals ADD CONSTRAINT mentorship_proposals_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.mentorship_relationships ADD CONSTRAINT mentorship_relationships_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.mentorship_requests ADD CONSTRAINT mentorship_requests_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.mentorship_reviews ADD CONSTRAINT mentorship_reviews_scope_key UNIQUE (id, tenant_id, organization_id);


ALTER TABLE public.mentorship_proposals ADD CONSTRAINT mentorship_proposals_request_id_scope_fk
  FOREIGN KEY (request_id, tenant_id, organization_id)
  REFERENCES public.mentorship_requests(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_proposals ADD CONSTRAINT mentorship_proposals_offer_id_scope_fk
  FOREIGN KEY (offer_id, tenant_id, organization_id)
  REFERENCES public.mentor_offers(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_reviews ADD CONSTRAINT mentorship_reviews_proposal_id_scope_fk
  FOREIGN KEY (proposal_id, tenant_id, organization_id)
  REFERENCES public.mentorship_proposals(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_relationships ADD CONSTRAINT mentorship_relationships_offer_id_scope_fk
  FOREIGN KEY (offer_id, tenant_id, organization_id)
  REFERENCES public.mentor_offers(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_relationships ADD CONSTRAINT mentorship_relationships_request_id_scope_fk
  FOREIGN KEY (request_id, tenant_id, organization_id)
  REFERENCES public.mentorship_requests(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_relationships ADD CONSTRAINT mentorship_relationships_review_id_scope_fk
  FOREIGN KEY (review_id, tenant_id, organization_id)
  REFERENCES public.mentorship_reviews(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_check_ins ADD CONSTRAINT mentorship_check_ins_relationship_id_scope_fk
  FOREIGN KEY (relationship_id, tenant_id, organization_id)
  REFERENCES public.mentorship_relationships(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_complaints ADD CONSTRAINT mentorship_complaints_relationship_id_scope_fk
  FOREIGN KEY (relationship_id, tenant_id, organization_id)
  REFERENCES public.mentorship_relationships(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_relationship_exits ADD CONSTRAINT mentorship_relationship_exits_relationship_id_scope_fk
  FOREIGN KEY (relationship_id, tenant_id, organization_id)
  REFERENCES public.mentorship_relationships(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_measures ADD CONSTRAINT mentorship_measures_inventory_id_scope_fk
  FOREIGN KEY (inventory_id, tenant_id, organization_id)
  REFERENCES public.mentorship_event_inventories(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.mentorship_measures ADD CONSTRAINT mentorship_measures_relationship_id_scope_fk
  FOREIGN KEY (relationship_id, tenant_id, organization_id)
  REFERENCES public.mentorship_relationships(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.alumni_story_claim_verifications ADD CONSTRAINT alumni_story_claim_verifications_story_id_scope_fk
  FOREIGN KEY (story_id, tenant_id, organization_id)
  REFERENCES public.alumni_success_stories(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.alumni_story_subject_authorities ADD CONSTRAINT alumni_story_subject_authorities_story_id_scope_fk
  FOREIGN KEY (story_id, tenant_id, organization_id)
  REFERENCES public.alumni_success_stories(id, tenant_id, organization_id) ON DELETE RESTRICT;

ALTER TABLE public.alumni_story_publications ADD CONSTRAINT alumni_story_publications_story_id_scope_fk
  FOREIGN KEY (story_id, tenant_id, organization_id)
  REFERENCES public.alumni_success_stories(id, tenant_id, organization_id) ON DELETE RESTRICT;

-- Exactly one open disclosure policy per scope; one active offer per alumnus.
CREATE UNIQUE INDEX IF NOT EXISTS alumni_dir_policies_one_open
  ON public.alumni_directory_disclosure_policies (tenant_id, organization_id)
  WHERE effective_to IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS mentor_offers_one_active
  ON public.mentor_offers (tenant_id, organization_id, alumni_id)
  WHERE state = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_alumni_dir_policies_scope
  ON public.alumni_directory_disclosure_policies (tenant_id, organization_id, effective_from DESC);
CREATE INDEX IF NOT EXISTS idx_mentor_offers_scope_state ON public.mentor_offers (tenant_id, organization_id, state);
CREATE INDEX IF NOT EXISTS idx_mentorship_requests_scope_state ON public.mentorship_requests (tenant_id, organization_id, state);
CREATE INDEX IF NOT EXISTS idx_mentorship_proposals_queue ON public.mentorship_proposals (tenant_id, organization_id, state, created_at);
CREATE INDEX IF NOT EXISTS idx_mentorship_reviews_proposal ON public.mentorship_reviews (tenant_id, organization_id, proposal_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_relationships_scope_state ON public.mentorship_relationships (tenant_id, organization_id, state);
CREATE INDEX IF NOT EXISTS idx_mentorship_check_ins_rel ON public.mentorship_check_ins (tenant_id, organization_id, relationship_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_complaints_rel ON public.mentorship_complaints (tenant_id, organization_id, relationship_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_inventories_scope ON public.mentorship_event_inventories (tenant_id, organization_id, effective_from DESC);
CREATE INDEX IF NOT EXISTS idx_mentorship_measures_inventory ON public.mentorship_measures (tenant_id, organization_id, inventory_id, kind);
CREATE INDEX IF NOT EXISTS idx_alumni_success_stories_scope ON public.alumni_success_stories (tenant_id, organization_id, state);
CREATE INDEX IF NOT EXISTS idx_alumni_story_claims_story ON public.alumni_story_claim_verifications (tenant_id, organization_id, story_id);
CREATE INDEX IF NOT EXISTS idx_alumni_story_subjects_story ON public.alumni_story_subject_authorities (tenant_id, organization_id, story_id);
CREATE INDEX IF NOT EXISTS idx_alumni_story_publications_story ON public.alumni_story_publications (tenant_id, organization_id, story_id);

-- A relationship row exists only from an APPROVED human review of its own
-- proposal pair (FR-005, SC-003): an algorithmic path cannot insert one.
CREATE OR REPLACE FUNCTION public.mentorship_relationship_requires_approved_review()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM public.mentorship_reviews r
      JOIN public.mentorship_proposals p
        ON p.id = r.proposal_id
       AND p.tenant_id = r.tenant_id
       AND p.organization_id = r.organization_id
     WHERE r.id = NEW.review_id
       AND r.tenant_id = NEW.tenant_id
       AND r.organization_id = NEW.organization_id
       AND r.decision = 'APPROVED'
       AND p.offer_id = NEW.offer_id
       AND p.request_id = NEW.request_id
       AND r.reviewer_id <> NEW.mentor_user_id
       AND r.reviewer_id <> NEW.mentee_user_id
  ) THEN
    RAISE EXCEPTION 'mentorship relationship requires an approved human review'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.mentorship_relationship_requires_approved_review() FROM PUBLIC;

DROP TRIGGER IF EXISTS mentorship_relationship_requires_approved_review ON public.mentorship_relationships;
CREATE TRIGGER mentorship_relationship_requires_approved_review
  BEFORE INSERT OR UPDATE OF review_id, offer_id, request_id ON public.mentorship_relationships
  FOR EACH ROW EXECUTE FUNCTION public.mentorship_relationship_requires_approved_review();

-- A measure row exists only under an approved, un-killed inventory that covers its kind (FR-007, SC-004).
CREATE OR REPLACE FUNCTION public.mentorship_measure_requires_active_inventory()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM public.mentorship_event_inventories i
     WHERE i.id = NEW.inventory_id
       AND i.tenant_id = NEW.tenant_id
       AND i.organization_id = NEW.organization_id
       AND i.approved_at IS NOT NULL
       AND NOT i.kill_switch
       AND i.effective_from <= NEW.occurred_at
       AND (i.effective_to IS NULL OR i.effective_to > NEW.occurred_at)
       AND NEW.kind = ANY (i.measure_kinds)
  ) THEN
    RAISE EXCEPTION 'mentorship measure requires an active approved inventory'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.mentorship_measure_requires_active_inventory() FROM PUBLIC;

DROP TRIGGER IF EXISTS mentorship_measure_requires_active_inventory ON public.mentorship_measures;
CREATE TRIGGER mentorship_measure_requires_active_inventory
  BEFORE INSERT ON public.mentorship_measures
  FOR EACH ROW EXECUTE FUNCTION public.mentorship_measure_requires_active_inventory();

-- Append-only evidence (safeguarding retention): no UPDATE or DELETE.
CREATE OR REPLACE FUNCTION public.alumni_dm_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'append-only evidence table' USING ERRCODE = '42501';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.alumni_dm_append_only() FROM PUBLIC;

DROP TRIGGER IF EXISTS mentorship_reviews_append_only ON public.mentorship_reviews;
CREATE TRIGGER mentorship_reviews_append_only
  BEFORE UPDATE OR DELETE ON public.mentorship_reviews
  FOR EACH ROW EXECUTE FUNCTION public.alumni_dm_append_only();

DROP TRIGGER IF EXISTS mentorship_check_ins_append_only ON public.mentorship_check_ins;
CREATE TRIGGER mentorship_check_ins_append_only
  BEFORE UPDATE OR DELETE ON public.mentorship_check_ins
  FOR EACH ROW EXECUTE FUNCTION public.alumni_dm_append_only();

DROP TRIGGER IF EXISTS mentorship_complaints_append_only ON public.mentorship_complaints;
CREATE TRIGGER mentorship_complaints_append_only
  BEFORE UPDATE OR DELETE ON public.mentorship_complaints
  FOR EACH ROW EXECUTE FUNCTION public.alumni_dm_append_only();

DROP TRIGGER IF EXISTS mentorship_relationship_exits_append_only ON public.mentorship_relationship_exits;
CREATE TRIGGER mentorship_relationship_exits_append_only
  BEFORE UPDATE OR DELETE ON public.mentorship_relationship_exits
  FOR EACH ROW EXECUTE FUNCTION public.alumni_dm_append_only();

DROP TRIGGER IF EXISTS mentorship_measures_append_only ON public.mentorship_measures;
CREATE TRIGGER mentorship_measures_append_only
  BEFORE UPDATE OR DELETE ON public.mentorship_measures
  FOR EACH ROW EXECUTE FUNCTION public.alumni_dm_append_only();

DROP TRIGGER IF EXISTS alumni_story_claim_verifications_append_only ON public.alumni_story_claim_verifications;
CREATE TRIGGER alumni_story_claim_verifications_append_only
  BEFORE UPDATE OR DELETE ON public.alumni_story_claim_verifications
  FOR EACH ROW EXECUTE FUNCTION public.alumni_dm_append_only();

-- Row level security: static per-table statements (no dynamic SQL).

ALTER TABLE public.alumni_directory_disclosure_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_directory_query_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_relationship_exits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_event_inventories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_measures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_success_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_story_claim_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_story_subject_authorities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_story_publications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS alumni_directory_disclosure_policies_deny_direct ON public.alumni_directory_disclosure_policies;
CREATE POLICY alumni_directory_disclosure_policies_deny_direct ON public.alumni_directory_disclosure_policies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_directory_query_budgets_deny_direct ON public.alumni_directory_query_budgets;
CREATE POLICY alumni_directory_query_budgets_deny_direct ON public.alumni_directory_query_budgets
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentor_offers_deny_direct ON public.mentor_offers;
CREATE POLICY mentor_offers_deny_direct ON public.mentor_offers
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentorship_requests_deny_direct ON public.mentorship_requests;
CREATE POLICY mentorship_requests_deny_direct ON public.mentorship_requests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentorship_proposals_deny_direct ON public.mentorship_proposals;
CREATE POLICY mentorship_proposals_deny_direct ON public.mentorship_proposals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentorship_reviews_deny_direct ON public.mentorship_reviews;
CREATE POLICY mentorship_reviews_deny_direct ON public.mentorship_reviews
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentorship_relationships_deny_direct ON public.mentorship_relationships;
CREATE POLICY mentorship_relationships_deny_direct ON public.mentorship_relationships
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentorship_check_ins_deny_direct ON public.mentorship_check_ins;
CREATE POLICY mentorship_check_ins_deny_direct ON public.mentorship_check_ins
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentorship_complaints_deny_direct ON public.mentorship_complaints;
CREATE POLICY mentorship_complaints_deny_direct ON public.mentorship_complaints
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentorship_relationship_exits_deny_direct ON public.mentorship_relationship_exits;
CREATE POLICY mentorship_relationship_exits_deny_direct ON public.mentorship_relationship_exits
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentorship_event_inventories_deny_direct ON public.mentorship_event_inventories;
CREATE POLICY mentorship_event_inventories_deny_direct ON public.mentorship_event_inventories
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS mentorship_measures_deny_direct ON public.mentorship_measures;
CREATE POLICY mentorship_measures_deny_direct ON public.mentorship_measures
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_success_stories_deny_direct ON public.alumni_success_stories;
CREATE POLICY alumni_success_stories_deny_direct ON public.alumni_success_stories
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_story_claim_verifications_deny_direct ON public.alumni_story_claim_verifications;
CREATE POLICY alumni_story_claim_verifications_deny_direct ON public.alumni_story_claim_verifications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_story_subject_authorities_deny_direct ON public.alumni_story_subject_authorities;
CREATE POLICY alumni_story_subject_authorities_deny_direct ON public.alumni_story_subject_authorities
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_story_publications_deny_direct ON public.alumni_story_publications;
CREATE POLICY alumni_story_publications_deny_direct ON public.alumni_story_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
