-- Feature 60 FR-025 (PROVISIONAL, renumbered at landing): a conduct policy is
-- drafted by one grant holder and published by another. A draft is never edited;
-- publication writes the conduct_policy_versions row under the draft's id.
CREATE TABLE public.conduct_policy_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  jurisdiction text NOT NULL CHECK (length(jurisdiction) BETWEEN 1 AND 60),
  effective_from timestamptz NOT NULL,
  effective_until timestamptz,
  appeal_window_days integer CHECK (appeal_window_days BETWEEN 1 AND 365),
  proof_standard text CHECK (length(proof_standard) BETWEEN 1 AND 200),
  aggregate_min_cell_size integer
    CHECK (aggregate_min_cell_size BETWEEN 1 AND 1000),
  allowed_outcome_types text[] NOT NULL DEFAULT '{}',
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  version integer NOT NULL DEFAULT 1,
  published_by uuid,
  published_at timestamptz,
  publish_intent_id uuid,
  publish_digest varchar(64),
  CONSTRAINT conduct_policy_drafts_two_people
    CHECK (published_by IS NULL OR published_by <> drafted_by),
  CONSTRAINT conduct_policy_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_policy_drafts_publish_key
    UNIQUE (tenant_id, publish_intent_id)
);
CREATE INDEX idx_conduct_policy_drafts_school
  ON public.conduct_policy_drafts (tenant_id, organization_id, drafted_at, id);

ALTER TABLE public.conduct_policy_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY conduct_policy_drafts_deny_direct
  ON public.conduct_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.conduct_policy_drafts FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.conduct_policy_drafts TO service_role;
