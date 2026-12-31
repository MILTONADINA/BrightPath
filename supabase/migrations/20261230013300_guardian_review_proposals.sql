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
  -- Records held in one act, lifted together.
  group_id uuid,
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
  action text NOT NULL CHECK (action IN ('hold','propose_end','withdraw','reject','confirm_end','lift','release_pickup')),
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
  source text NOT NULL CHECK (source IN ('link','account_link','relationship','handover','boarding',
    'handover_withdrawn','handover_released','boarding_withdrawn','boarding_released')),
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

-- A held pickup authorisation is neither active nor a dispute.
ALTER TABLE public.boarding_recipient_authorizations
  DROP CONSTRAINT boarding_recipient_authorizations_status_check;
ALTER TABLE public.boarding_recipient_authorizations
  ADD CONSTRAINT boarding_recipient_authorizations_status_check
  CHECK (status IN ('active','disputed','held'));

-- The person is resolved when the check runs, through the party of the case and
-- its account then: an account linked or changed later is still held.
CREATE FUNCTION public.bp_guardian_hold_fence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_row jsonb;
  v_learner uuid;
  v_party uuid;
  v_user uuid;
  v_account uuid;
  v_email text;
  v_phone text;
BEGIN
  IF TG_TABLE_NAME = 'guardians' AND TG_OP = 'DELETE' THEN
    -- A tenant removal cascades here after the tenant row is gone.
    IF NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) THEN
      RETURN OLD;
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.guardian_link_cases c
      WHERE c.tenant_id = OLD.tenant_id AND c.state IN ('proposed','held','ended')
        AND (c.party_id = OLD.id OR c.user_id = OLD.user_id)
    ) OR EXISTS (
      SELECT 1 FROM public.guardian_link_held_rows h
      WHERE h.tenant_id = OLD.tenant_id AND h.guardian_id = OLD.id
    ) THEN
      RAISE EXCEPTION 'GUARDIAN_LINK_HELD' USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  END IF;
  IF TG_TABLE_NAME = 'guardians' THEN
    IF NEW.user_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.guardian_link_cases c
      LEFT JOIN public.guardians g ON c.party_type = 'guardian' AND g.tenant_id = c.tenant_id AND g.id = c.party_id
      WHERE c.tenant_id = NEW.tenant_id AND c.state IN ('held','ended')
        AND (
          -- another record of a held person that links the learner
          (c.party_id <> NEW.id AND (c.user_id = NEW.user_id OR g.user_id = NEW.user_id) AND (
            EXISTS (SELECT 1 FROM public.student_guardians sg
              WHERE sg.tenant_id = c.tenant_id AND sg.guardian_id = NEW.id AND sg.student_id = c.learner_id)
            OR EXISTS (SELECT 1 FROM public.learner_relationships r
              WHERE r.tenant_id = c.tenant_id AND r.learner_id = c.learner_id AND r.party_type = 'guardian'
                AND r.party_id = NEW.id AND r.state IN ('active','narrowed'))
            OR EXISTS (SELECT 1 FROM public.transport_handover_authorities a
              WHERE a.tenant_id = c.tenant_id AND a.student_id = c.learner_id AND a.revoked_at IS NULL
                AND lower(a.recipient_ref) = NEW.id::text)
            OR EXISTS (SELECT 1 FROM public.boarding_recipient_authorizations b
              WHERE b.tenant_id = c.tenant_id AND b.student_id = c.learner_id AND b.status = 'active'
                AND b.recipient_user_id = NEW.user_id)))
          -- or the held record taking an account that reaches the learner itself
          OR (c.party_id = NEW.id AND (
            EXISTS (SELECT 1 FROM public.parent_student_links l
              WHERE l.tenant_id = c.tenant_id AND l.parent_id = NEW.user_id AND l.student_id = c.learner_id)
            OR EXISTS (SELECT 1 FROM public.learner_relationships r
              WHERE r.tenant_id = c.tenant_id AND r.learner_id = c.learner_id AND r.party_type = 'principal'
                AND r.party_id = NEW.user_id AND r.state IN ('active','narrowed'))))
        )
    ) THEN
      RAISE EXCEPTION 'GUARDIAN_LINK_HELD' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  v_row := to_jsonb(NEW);
  IF TG_TABLE_NAME = 'student_guardians' THEN
    v_learner := (v_row->>'student_id')::uuid;
    v_party := (v_row->>'guardian_id')::uuid;
  ELSIF TG_TABLE_NAME = 'parent_student_links' THEN
    v_learner := (v_row->>'student_id')::uuid;
    v_user := (v_row->>'parent_id')::uuid;
  ELSIF TG_TABLE_NAME = 'transport_handover_authorities' THEN
    v_learner := (v_row->>'student_id')::uuid;
    IF v_row->>'recipient_ref' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      v_party := (v_row->>'recipient_ref')::uuid;
      v_user := v_party;
    END IF;
  ELSIF TG_TABLE_NAME = 'boarding_recipient_authorizations' THEN
    IF v_row->>'status' <> 'active' THEN
      RETURN NEW;
    END IF;
    v_learner := (v_row->>'student_id')::uuid;
    v_user := (v_row->>'recipient_user_id')::uuid;
  ELSE
    IF TG_OP = 'UPDATE' AND v_row->>'state' NOT IN ('active','narrowed') THEN
      RETURN NEW;
    END IF;
    v_learner := (v_row->>'learner_id')::uuid;
    v_party := (v_row->>'party_id')::uuid;
    IF v_row->>'party_type' = 'principal' THEN
      v_user := v_party;
    END IF;
  END IF;
  -- The same lock, in the same order, as a decision: learner first.
  PERFORM 1 FROM public.students s
    WHERE s.tenant_id = NEW.tenant_id AND s.id = v_learner FOR NO KEY UPDATE;
  IF v_party IS NOT NULL THEN
    -- No record clears these three, never the account already in hand.
    SELECT g.user_id, lower(g.email), g.phone_primary
      INTO v_account, v_email, v_phone
      FROM public.guardians g WHERE g.tenant_id = NEW.tenant_id AND g.id = v_party;
    v_user := coalesce(v_account, v_user);
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.guardian_link_cases c
    LEFT JOIN public.guardians g ON c.party_type = 'guardian' AND g.tenant_id = c.tenant_id AND g.id = c.party_id
    WHERE c.tenant_id = NEW.tenant_id AND c.learner_id = v_learner AND c.state IN ('held','ended')
      AND (
        c.party_id = v_party
        OR c.user_id = v_user OR g.user_id = v_user
        OR (c.party_type = 'principal' AND c.party_id = v_user)
        -- a new record carrying a contact the held account has proved is theirs
        OR EXISTS (SELECT 1 FROM public.users u
          WHERE u.id IN (c.user_id, g.user_id)
            AND ((u.email_verified_at IS NOT NULL AND lower(u.email) = v_email)
              OR (u.phone_verified_at IS NOT NULL AND u.phone = v_phone)))
      )
  ) THEN
    RAISE EXCEPTION 'GUARDIAN_LINK_HELD' USING ERRCODE = '23514';
  END IF;
  -- A pickup naming no account cannot be matched to anyone, so while a hold is
  -- in force it starts suspended until a guardian reviewer releases it.
  IF ((TG_TABLE_NAME = 'boarding_recipient_authorizations' AND v_row->>'recipient_user_id' IS NULL)
      OR (TG_TABLE_NAME = 'transport_handover_authorities' AND v_party IS NULL))
    AND coalesce(current_setting('bp.guardian_pickup_release', true), '') <> 'on'
  THEN
    INSERT INTO public.guardian_link_held_rows (tenant_id, organization_id, case_id, source, row_id)
    SELECT c.tenant_id, c.organization_id, c.id,
      CASE WHEN TG_TABLE_NAME = 'transport_handover_authorities' THEN 'handover' ELSE 'boarding' END,
      (v_row->>'id')::uuid
    FROM public.guardian_link_cases c
    WHERE c.tenant_id = NEW.tenant_id AND c.learner_id = v_learner AND c.state IN ('held','ended')
    ON CONFLICT DO NOTHING;
    IF FOUND THEN
      IF TG_TABLE_NAME = 'transport_handover_authorities' THEN
        NEW.revoked_at := now();
      ELSE
        NEW.status := 'held';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_guardian_hold_fence() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guardian_hold_fence BEFORE INSERT OR UPDATE OF student_id, guardian_id
  ON public.student_guardians FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
CREATE TRIGGER guardian_hold_fence BEFORE INSERT OR UPDATE OF student_id, parent_id
  ON public.parent_student_links FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
CREATE TRIGGER guardian_hold_fence BEFORE INSERT OR UPDATE OF state
  ON public.learner_relationships FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
CREATE TRIGGER guardian_hold_fence BEFORE INSERT OR UPDATE OF student_id, recipient_ref
  ON public.transport_handover_authorities FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
CREATE TRIGGER guardian_hold_fence BEFORE INSERT OR UPDATE OF student_id, recipient_user_id, status
  ON public.boarding_recipient_authorizations FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
CREATE TRIGGER guardian_hold_fence BEFORE DELETE OR UPDATE OF user_id
  ON public.guardians FOR EACH ROW EXECUTE FUNCTION public.bp_guardian_hold_fence();
COMMIT;
