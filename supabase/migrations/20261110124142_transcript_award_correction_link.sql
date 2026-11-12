-- FR-022 / US-90.13 (BP-BLUEPRINT-0589-001): a correction to a recorded award decision is a
-- NEW append-only row that links to the decision it corrects. The original row is never
-- altered, so the original award stays retained and the correction is traceable. The
-- recognition read takes the latest row per award, so a withdrawn or corrected decision
-- stops new recognition at once. Backend-only; the table keeps its existing RLS posture.
BEGIN;

ALTER TABLE public.transcript_award_decisions
  ADD COLUMN IF NOT EXISTS corrects_decision_id uuid NULL
    REFERENCES public.transcript_award_decisions(id) ON DELETE NO ACTION;

ALTER TABLE public.transcript_award_decisions
  DROP CONSTRAINT IF EXISTS transcript_award_decisions_corrects_not_self;
ALTER TABLE public.transcript_award_decisions
  ADD CONSTRAINT transcript_award_decisions_corrects_not_self
    CHECK (corrects_decision_id IS NULL OR corrects_decision_id <> id);

CREATE INDEX IF NOT EXISTS transcript_award_decisions_corrects_fk_idx
  ON public.transcript_award_decisions (corrects_decision_id);

COMMIT;
