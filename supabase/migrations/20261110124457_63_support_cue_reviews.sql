-- BP-BLUEPRINT-0670-001 (feature 63, FR-005 / US-63.2): a human review of a
-- support cue is one append-only record carrying the body intent_id, the
-- outcome and the reviewer's note. NEEDS_INFO keeps the cue UNDER_REVIEW and
-- this row is the record of the request; CONFIRM and DISMISS record the human
-- decision that closed the cue.
--   * (tenant_id, intent_id) is unique, so a replay of the same intent finds the
--     first review instead of writing a second one; a replay with a different
--     body is refused by the backend (request_digest differs);
--   * the composite (cue_id, tenant_id) foreign key keeps a review in its cue's
--     tenant; organization_id is the ADR-006 school leaf of the cue;
--   * RLS is on and direct client access is denied. The NestJS backend
--     (service_role) is the only reader and writer and predicates tenant and
--     school on every query.
BEGIN;

CREATE TABLE IF NOT EXISTS public.support_cue_reviews (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cue_id          uuid NOT NULL,
  intent_id       uuid NOT NULL,
  reviewer_id     uuid NOT NULL,
  outcome         text NOT NULL CHECK (outcome IN ('CONFIRM', 'DISMISS', 'NEEDS_INFO')),
  note            text CHECK (note IS NULL OR char_length(note) <= 2000),
  request_digest  text NOT NULL CHECK (btrim(request_digest) <> ''),
  from_state      text NOT NULL,
  to_state        text NOT NULL CHECK (to_state IN ('UNDER_REVIEW', 'CONFIRMED_BY_HUMAN', 'DISMISSED')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT support_cue_reviews_cue_fk
    FOREIGN KEY (cue_id, tenant_id) REFERENCES public.support_cues (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT support_cue_reviews_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_support_cue_reviews_cue
  ON public.support_cue_reviews (tenant_id, organization_id, cue_id, created_at);

ALTER TABLE public.support_cue_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS support_cue_reviews_deny_direct ON public.support_cue_reviews;
CREATE POLICY support_cue_reviews_deny_direct ON public.support_cue_reviews
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
