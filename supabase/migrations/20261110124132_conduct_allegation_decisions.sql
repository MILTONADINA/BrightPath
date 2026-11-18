-- FR-011 / US-60.4 (feature 60, conduct and due process).
-- A hearing decides each allegation separately, with reasons, under the school's
-- approved proof standard. The proof standard is a configured policy element with
-- no default (NULL refuses). Decisions are append-only: one per allegation per
-- hearing. A dissent is recorded beside the decision, not inferred.
BEGIN;

ALTER TABLE public.conduct_policy_versions
  ADD COLUMN IF NOT EXISTS proof_standard text
  CHECK (proof_standard IS NULL OR char_length(btrim(proof_standard)) BETWEEN 1 AND 200);

CREATE TABLE IF NOT EXISTS public.conduct_hearing_allegation_decisions (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  hearing_id           uuid NOT NULL,
  allegation_id        uuid NOT NULL,
  intent_id            uuid NOT NULL,
  request_digest       text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  policy_version_id    uuid NOT NULL REFERENCES public.conduct_policy_versions(id),
  decision             text NOT NULL CHECK (decision IN ('substantiated', 'not_substantiated', 'dismissed')),
  reasons              text NOT NULL CHECK (btrim(reasons) <> ''),
  proof_standard_met   boolean NOT NULL,
  dissent              text CHECK (dissent IS NULL OR btrim(dissent) <> ''),
  decided_by           uuid NOT NULL,
  decided_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_hearing_allegation_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_hearing_allegation_decisions_one_per_allegation
    UNIQUE (tenant_id, hearing_id, allegation_id),
  CONSTRAINT conduct_hearing_allegation_decisions_hearing_tenant_fk
    FOREIGN KEY (hearing_id, tenant_id)
    REFERENCES public.disciplinary_hearings (id, tenant_id),
  CONSTRAINT conduct_hearing_allegation_decisions_proof_check CHECK (
    decision <> 'substantiated' OR proof_standard_met)
);

DROP TRIGGER IF EXISTS conduct_hearing_allegation_decisions_append_only
  ON public.conduct_hearing_allegation_decisions;
CREATE TRIGGER conduct_hearing_allegation_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_hearing_allegation_decisions
  FOR EACH ROW EXECUTE FUNCTION public.conduct_appeal_records_append_only();

ALTER TABLE public.conduct_hearing_allegation_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_hearing_allegation_decisions_deny_direct
  ON public.conduct_hearing_allegation_decisions;
CREATE POLICY conduct_hearing_allegation_decisions_deny_direct
  ON public.conduct_hearing_allegation_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
