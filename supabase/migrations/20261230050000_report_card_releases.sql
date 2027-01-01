-- Feature 31 US-31.8 (J169): a two-person release of a report card run and one
-- stored outcome per learner. Nothing is sent: sending is off. Backend only.
-- Reversal is a new migration that drops the two tables.

CREATE TABLE IF NOT EXISTS public.report_card_releases (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id),
  term_id          uuid NOT NULL,
  class_section_id uuid NOT NULL,
  version          char(64) NOT NULL,
  state            text NOT NULL DEFAULT 'DRAFT' CHECK (state IN ('DRAFT', 'RELEASED')),
  drafted_by       uuid NOT NULL,
  drafted_at       timestamptz NOT NULL DEFAULT now(),
  released_by      uuid,
  released_at      timestamptz,
  draft_intent_id  uuid NOT NULL,
  draft_digest     char(64) NOT NULL,
  release_intent_id uuid,
  release_digest   char(64),
  UNIQUE (tenant_id, organization_id, draft_intent_id),
  UNIQUE (tenant_id, organization_id, release_intent_id),
  UNIQUE (tenant_id, organization_id, id),
  CHECK (released_by IS DISTINCT FROM drafted_by),
  CHECK ((state = 'RELEASED') = (released_by IS NOT NULL AND released_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_report_card_releases_run
  ON public.report_card_releases (tenant_id, organization_id, term_id, class_section_id, drafted_at);

CREATE TABLE IF NOT EXISTS public.report_card_release_outcomes (
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  release_id      uuid NOT NULL,
  student_id      uuid NOT NULL,
  issue_id        uuid NOT NULL,
  outcome         text NOT NULL CHECK (outcome IN ('HELD_SENDING_OFF', 'NOT_SENT')),
  reason          text,
  guardian_ids    uuid[] NOT NULL DEFAULT '{}',
  PRIMARY KEY (release_id, student_id),
  FOREIGN KEY (tenant_id, organization_id, release_id)
    REFERENCES public.report_card_releases (tenant_id, organization_id, id) ON DELETE CASCADE
);

ALTER TABLE public.report_card_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_card_release_outcomes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS report_card_releases_deny_direct ON public.report_card_releases;
CREATE POLICY report_card_releases_deny_direct ON public.report_card_releases
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS report_card_release_outcomes_deny_direct ON public.report_card_release_outcomes;
CREATE POLICY report_card_release_outcomes_deny_direct ON public.report_card_release_outcomes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.report_card_releases, public.report_card_release_outcomes FROM anon, authenticated;

-- A released run and its outcomes are history: never rewritten.
CREATE OR REPLACE FUNCTION public.refuse_released_report_card_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'a released report card run is not changed';
END;
$$;
DROP TRIGGER IF EXISTS report_card_releases_released_immutable ON public.report_card_releases;
CREATE TRIGGER report_card_releases_released_immutable
  BEFORE UPDATE ON public.report_card_releases
  FOR EACH ROW WHEN (OLD.state = 'RELEASED')
  EXECUTE FUNCTION public.refuse_released_report_card_change();
DROP TRIGGER IF EXISTS report_card_release_outcomes_immutable ON public.report_card_release_outcomes;
CREATE TRIGGER report_card_release_outcomes_immutable
  BEFORE UPDATE ON public.report_card_release_outcomes
  FOR EACH ROW EXECUTE FUNCTION public.refuse_released_report_card_change();
