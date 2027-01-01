-- J175 (feature 44 FR-005): a finance link stores its own intent with the
-- person who linked, so the same request repeats and another one is refused.
-- Restore path: additive. Reversal drops the index and the two nullable columns.
-- RLS and the deny-direct policy of the table are unchanged.
ALTER TABLE public.alumni_contribution_families
  ADD COLUMN IF NOT EXISTS linked_by uuid,
  ADD COLUMN IF NOT EXISTS link_intent_id text;

CREATE UNIQUE INDEX IF NOT EXISTS uq_alumni_contribution_families_link_intent
  ON public.alumni_contribution_families (tenant_id, linked_by, link_intent_id);
