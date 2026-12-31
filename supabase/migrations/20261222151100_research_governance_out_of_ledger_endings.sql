-- An end or revoke may name a resource recorded outside the ledger (no
-- supersedes_id). A new decision still names no base. No row is changed: the
-- old CHECK refused every row the new index covers, and the new CHECK accepts
-- every row the old one accepted.
-- Forward recovery: additive. To withdraw it, ship a later migration that stops
-- the application from writing direct endings; recorded rows are append-only
-- history and stay, so the old CHECK is never restored over them.
BEGIN;
ALTER TABLE public.research_governance_decisions
  DROP CONSTRAINT research_governance_decisions_check2;
ALTER TABLE public.research_governance_decisions
  ADD CONSTRAINT research_governance_decisions_base_check
  CHECK (action IN ('end', 'revoke') OR supersedes_id IS NULL);
CREATE UNIQUE INDEX research_governance_decisions_one_direct_ending_idx
  ON public.research_governance_decisions(tenant_id, organization_id, resource_id)
  WHERE action IN ('end', 'revoke') AND supersedes_id IS NULL;
COMMIT;
