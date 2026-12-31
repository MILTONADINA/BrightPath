-- Feature 03 FR-016 (J095): content of a sports team membership version. A
-- revocation (a later version) is how a learner leaves. Additive only; the
-- legacy sports_team_members rows are neither rewritten nor imported.
--
-- Forward recovery: a new table nothing else depends on. To withdraw the change,
-- stop admitting the routes and ship a later forward migration; membership
-- history is not deleted or edited.

CREATE TABLE IF NOT EXISTS public.learner_team_membership_details (
  version_id uuid PRIMARY KEY REFERENCES public.learner_record_versions(id),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  -- No foreign key: history outlives the team, and the guard proves its tenant.
  team_id uuid NOT NULL,
  position varchar(100),
  jersey_number integer CHECK (jersey_number >= 0),
  joined_date date
);

CREATE OR REPLACE FUNCTION public.learner_team_membership_team_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.sports_teams t
    WHERE t.id = NEW.team_id AND t.tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'LEARNER_RECORD.SCOPE.MISMATCH';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER learner_team_membership_details_scope
  BEFORE INSERT ON public.learner_team_membership_details
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_detail_guard();
CREATE TRIGGER learner_team_membership_details_team
  BEFORE INSERT ON public.learner_team_membership_details
  FOR EACH ROW EXECUTE FUNCTION public.learner_team_membership_team_guard();
CREATE TRIGGER learner_team_membership_details_append_only
  BEFORE UPDATE OR DELETE ON public.learner_team_membership_details
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_append_only_guard();
CREATE TRIGGER learner_team_membership_details_no_truncate
  BEFORE TRUNCATE ON public.learner_team_membership_details
  FOR EACH STATEMENT EXECUTE FUNCTION public.learner_record_append_only_guard();

ALTER TABLE public.learner_team_membership_details ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learner_team_membership_details
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.learner_team_membership_details TO service_role;

-- Only the backend role; every client role stays without a policy or a grant.
CREATE POLICY learner_team_membership_details_service_only
  ON public.learner_team_membership_details TO service_role
  USING (true) WITH CHECK (true);
