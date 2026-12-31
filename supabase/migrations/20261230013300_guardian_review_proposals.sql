-- Feature 21 P3-34 guardian hold. A hold moves the access rows into the
-- append-only copy below, so every reader of a guardian link stops at once; the
-- fence triggers stop every writer from creating the link again.
BEGIN;
CREATE TABLE public.guardian_link_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  learner_id uuid NOT NULL,
  party_type text NOT NULL CHECK (party_type IN ('guardian','principal')),
  party_id uuid NOT NULL,
  user_id uuid,
  state text NOT NULL CHECK (state IN ('proposed','held','ended','lifted','closed')),
  version integer NOT NULL CHECK (version > 0),
  held_by uuid,
  held_at timestamptz,
  proposed_by uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id, organization_id, id)
);
CREATE UNIQUE INDEX guardian_link_cases_current_idx
  ON public.guardian_link_cases (tenant_id, learner_id, party_type, party_id)
  WHERE state IN ('proposed','held','ended');
CREATE INDEX guardian_link_cases_fence_idx
  ON public.guardian_link_cases (tenant_id, learner_id) WHERE state IN ('held','ended');

CREATE TABLE public.guardian_link_case_events (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  case_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  action text NOT NULL CHECK (action IN ('hold','propose_end','withdraw','reject','confirm_end','lift')),
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  reason text CHECK (reason IN ('age_dispute','custody_dispute','account_restriction','withdrawal')),
  evidence varchar(240),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, organization_id, intent_id),
  UNIQUE (tenant_id, case_id, version),
  FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.guardian_link_cases (tenant_id, organization_id, id)
);

CREATE TABLE public.guardian_link_held_rows (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  case_id uuid NOT NULL,
  source text NOT NULL CHECK (source IN ('link','account_link','relationship')),
  row_id uuid NOT NULL,
  guardian_id uuid,
  relationship text,
  is_primary_contact boolean,
  is_emergency_contact boolean,
  can_pickup boolean,
  receives_reports boolean,
  receives_financial boolean,
  custody_rights text,
  notes text,
  prior_state text CHECK (prior_state IN ('active','narrowed')),
  row_created_at timestamptz,
  PRIMARY KEY (tenant_id, case_id, source, row_id),
  FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.guardian_link_cases (tenant_id, organization_id, id)
);

ALTER TABLE public.guardian_link_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_link_case_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_link_held_rows ENABLE ROW LEVEL SECURITY;
CREATE POLICY guardian_link_cases_deny_direct ON public.guardian_link_cases
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY guardian_link_case_events_deny_direct ON public.guardian_link_case_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY guardian_link_held_rows_deny_direct ON public.guardian_link_held_rows
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.guardian_link_cases, public.guardian_link_case_events,
  public.guardian_link_held_rows FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.guardian_link_cases TO service_role;
GRANT SELECT, INSERT ON public.guardian_link_case_events, public.guardian_link_held_rows TO service_role;
CREATE TRIGGER guardian_link_case_events_append_only
  BEFORE UPDATE OR DELETE OR TRUNCATE ON public.guardian_link_case_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_learner_relationship_append_only_guard();
CREATE TRIGGER guardian_link_held_rows_append_only
  BEFORE UPDATE OR DELETE OR TRUNCATE ON public.guardian_link_held_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_learner_relationship_append_only_guard();

CREATE FUNCTION public.bp_guardian_hold_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_row jsonb := to_jsonb(NEW);
  v_learner uuid;
  v_party uuid;
  v_user uuid;
BEGIN
  IF TG_TABLE_NAME = 'guardians' THEN
    IF NEW.user_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.student_guardians sg
      JOIN public.guardian_link_cases c ON c.tenant_id = sg.tenant_id AND c.learner_id = sg.student_id
      WHERE sg.guardian_id = NEW.id AND c.tenant_id = NEW.tenant_id
        AND c.user_id = NEW.user_id AND c.state IN ('held','ended')
    ) THEN
      RAISE EXCEPTION 'GUARDIAN_LINK_HELD' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'student_guardians' THEN
    v_learner := (v_row->>'student_id')::uuid;
    v_party := (v_row->>'guardian_id')::uuid;
    SELECT g.user_id INTO v_user FROM public.guardians g WHERE g.id = v_party;
  ELSIF TG_TABLE_NAME = 'parent_student_links' THEN
    v_learner := (v_row->>'student_id')::uuid;
    v_user := (v_row->>'parent_id')::uuid;
  ELSE
    v_learner := (v_row->>'learner_id')::uuid;
    v_party := (v_row->>'party_id')::uuid;
    IF v_row->>'party_type' = 'principal' THEN
      v_user := v_party;
    ELSE
      SELECT g.user_id INTO v_user FROM public.guardians g WHERE g.id = v_party;
    END IF;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.guardian_link_cases c
    WHERE c.tenant_id = NEW.tenant_id AND c.learner_id = v_learner
      AND c.state IN ('held','ended') AND (c.party_id = v_party OR c.user_id = v_user)
  ) THEN
    RAISE EXCEPTION 'GUARDIAN_LINK_HELD' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_guardian_hold_fence() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guardian_hold_fence BEFORE INSERT OR UPDATE OF student_id, guardian_id
  ON public.student_guardians FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
CREATE TRIGGER guardian_hold_fence BEFORE INSERT OR UPDATE OF student_id, parent_id
  ON public.parent_student_links FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
CREATE TRIGGER guardian_hold_fence BEFORE INSERT
  ON public.learner_relationships FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
CREATE TRIGGER guardian_hold_fence BEFORE UPDATE OF user_id
  ON public.guardians FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
COMMIT;
