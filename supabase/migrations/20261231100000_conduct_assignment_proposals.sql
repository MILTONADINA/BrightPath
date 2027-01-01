-- Feature 60 FR-028 / FR-029 (PROVISIONAL, renumbered at landing): a purpose
-- grant and a learner's safety-measure responsibility are drafted by one named
-- person and take effect only when another approves the version they read.
CREATE TABLE public.conduct_assignment_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('PURPOSE', 'MEASURE')),
  subject_user_id uuid NOT NULL,
  partition text,
  measure_id uuid,
  expires_at timestamptz,
  reason_code text NOT NULL CHECK (reason_code ~ '^[a-z0-9_]{1,100}$'),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  version integer NOT NULL DEFAULT 1,
  approved_by uuid,
  approved_at timestamptz,
  approve_intent_id uuid,
  approve_digest varchar(64),
  grant_id uuid,
  ended_by uuid,
  ended_at timestamptz,
  end_intent_id uuid,
  end_digest varchar(64),
  CONSTRAINT conduct_assignment_proposals_shape CHECK (
    (kind = 'PURPOSE' AND partition IS NOT NULL AND expires_at IS NOT NULL AND measure_id IS NULL)
    OR (kind = 'MEASURE' AND measure_id IS NOT NULL AND partition IS NULL)
  ),
  CONSTRAINT conduct_assignment_proposals_two_people CHECK (
    drafted_by <> subject_user_id
    AND (approved_by IS NULL OR (approved_by <> drafted_by AND approved_by <> subject_user_id))
  ),
  CONSTRAINT conduct_assignment_proposals_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_assignment_proposals_approve_key UNIQUE (tenant_id, approve_intent_id),
  CONSTRAINT conduct_assignment_proposals_end_key UNIQUE (tenant_id, end_intent_id)
);
CREATE INDEX idx_conduct_assignment_proposals_school
  ON public.conduct_assignment_proposals (tenant_id, organization_id, kind, id);
CREATE INDEX idx_conduct_assignment_proposals_subject
  ON public.conduct_assignment_proposals (tenant_id, subject_user_id, kind, id);
CREATE UNIQUE INDEX conduct_assignment_proposals_one_live_measure
  ON public.conduct_assignment_proposals (tenant_id, measure_id)
  WHERE kind = 'MEASURE' AND approved_at IS NOT NULL AND ended_at IS NULL;

ALTER TABLE public.conduct_assignment_proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY conduct_assignment_proposals_deny_direct
  ON public.conduct_assignment_proposals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.conduct_assignment_proposals FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.conduct_assignment_proposals TO service_role;
