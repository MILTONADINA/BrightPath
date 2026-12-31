-- Nobody approves their own item: one named approver drafts a qualification
-- policy and another publishes it. Additive; the policy table is new in this
-- batch and holds no row yet.
--   university_qualification_policy_drafts SCHOOL
-- Forward recovery: withdraw the qualification policy routes. Drafts and the
-- draft_id column are decision history and stay.
BEGIN;
CREATE TABLE public.university_qualification_policy_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('lecturer_qualification','delivery_provider','achievement','prerequisite_waiver')),
  programme_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  supersedes_id uuid,
  codes text[] NOT NULL CHECK (cardinality(codes) BETWEEN 1 AND 100),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL CHECK (effective_to > effective_from),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence_references text[] NOT NULL CHECK (cardinality(evidence_references) BETWEEN 1 AND 100),
  actor_id uuid NOT NULL,
  intent_id varchar(128) NOT NULL CHECK (length(intent_id) > 0),
  request text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_qualification_draft_intent UNIQUE (tenant_id,organization_id,intent_id),
  CONSTRAINT uq_qualification_draft_scope UNIQUE (tenant_id,organization_id,family,programme_id,id),
  FOREIGN KEY (tenant_id,organization_id) REFERENCES public.organizations(tenant_id,id),
  FOREIGN KEY (tenant_id,programme_id) REFERENCES public.academic_programs(tenant_id,id)
);
CREATE TRIGGER qualification_draft_no_mutation BEFORE UPDATE OR DELETE OR TRUNCATE ON public.university_qualification_policy_drafts
FOR EACH STATEMENT EXECUTE FUNCTION public.qualification_history_immutable();
ALTER TABLE public.university_qualification_policies
  ADD COLUMN draft_id uuid NOT NULL,
  ADD CONSTRAINT uq_qualification_policy_draft UNIQUE (tenant_id,organization_id,draft_id),
  ADD CONSTRAINT qualification_policy_draft_fk FOREIGN KEY (tenant_id,organization_id,family,programme_id,draft_id)
    REFERENCES public.university_qualification_policy_drafts(tenant_id,organization_id,family,programme_id,id);
CREATE FUNCTION public.qualification_policy_two_people() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.university_qualification_policy_drafts
    WHERE id = NEW.draft_id AND actor_id = NEW.actor_id) THEN
    RAISE EXCEPTION 'QUALIFICATION_SELF_APPROVAL_REFUSED' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER qualification_policy_two_people BEFORE INSERT ON public.university_qualification_policies
FOR EACH ROW EXECUTE FUNCTION public.qualification_policy_two_people();
ALTER TABLE public.university_qualification_policy_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY university_qualification_policy_drafts_deny_direct
  ON public.university_qualification_policy_drafts FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.university_qualification_policy_drafts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.university_qualification_policy_drafts TO service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.university_qualification_policy_drafts FROM service_role;
REVOKE ALL ON FUNCTION public.qualification_policy_two_people() FROM PUBLIC, anon, authenticated;
COMMIT;
