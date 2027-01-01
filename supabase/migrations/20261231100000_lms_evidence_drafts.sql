-- Feature 67 FR-003/FR-008/FR-014 and feature 69 FR-004: the stored draft of a discussion policy,
-- completion record or media representation. One person drafts, a different person publishes; the
-- row is the history of both. Every value a query filters on is a typed column; there is no JSON.
-- Restore path: additive; a later migration drops the table and its function. Rows are lost by it.
BEGIN;

CREATE TABLE public.lms_evidence_drafts (
  id                            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq                           bigint GENERATED ALWAYS AS IDENTITY,
  tenant_id                     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id               uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  family                        varchar(16) NOT NULL CHECK (family IN ('discussion','completion','media')),
  action                        varchar(8) NOT NULL CHECK (action IN ('set','withdraw')),
  subject_key                   varchar(200) NOT NULL,
  base_version                  integer NOT NULL CHECK (base_version >= 0),
  appeal_window_days            integer CHECK (appeal_window_days IS NULL OR appeal_window_days >= 1),
  quarantine_hides_descendants  boolean,
  course_id                     uuid,
  module_id                     uuid,
  learner_id                    uuid,
  material_id                   uuid,
  profile_id                    varchar(64),
  measurement_id                uuid,
  codec                         varchar(16),
  container                     varchar(16),
  alternative_material_id       uuid,
  reason                        varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  evidence_ref                  varchar(128) NOT NULL CHECK (btrim(evidence_ref) <> ''),
  drafted_by                    uuid NOT NULL,
  intent_id                     uuid NOT NULL,
  request_digest                varchar(64) NOT NULL,
  created_at                    timestamptz(6) NOT NULL DEFAULT now(),
  published_by                  uuid,
  published_at                  timestamptz(6),
  result_version                integer,
  CONSTRAINT lms_evidence_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_evidence_drafts_published CHECK (
    (published_at IS NULL) = (published_by IS NULL) AND (published_at IS NULL) = (result_version IS NULL)),
  CONSTRAINT lms_evidence_drafts_two_people CHECK (published_by IS NULL OR published_by <> drafted_by)
);
CREATE INDEX lms_evidence_drafts_school_idx
  ON public.lms_evidence_drafts (tenant_id, organization_id, family, seq);
CREATE INDEX lms_evidence_drafts_chain_idx
  ON public.lms_evidence_drafts (tenant_id, organization_id, family, subject_key, seq);
ALTER TABLE public.lms_evidence_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_evidence_drafts_deny_direct ON public.lms_evidence_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_evidence_drafts FROM PUBLIC, anon, authenticated;
REVOKE DELETE, TRUNCATE ON public.lms_evidence_drafts FROM service_role;

-- A draft is immutable; publication fills its three columns once and nothing else.
CREATE FUNCTION public.bp_lms_evidence_draft_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.published_at IS NULL AND NEW.published_at IS NOT NULL
     AND (to_jsonb(NEW) - 'published_by' - 'published_at' - 'result_version')
       = (to_jsonb(OLD) - 'published_by' - 'published_at' - 'result_version') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'lms.evidence_draft_immutable' USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bp_lms_evidence_draft_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER lms_evidence_drafts_immutable
  BEFORE UPDATE ON public.lms_evidence_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_evidence_draft_guard();

COMMIT;
