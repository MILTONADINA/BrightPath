-- PROPOSED, NOT APPLIED. Needs the CTO: supabase/migrations is outside the wiring lane.
-- Suggested file: supabase/migrations/20261222151100_research_governance_out_of_ledger_endings.sql
-- An end or revoke may name a resource recorded outside the ledger (no
-- supersedes_id). A new decision still names no base. No row is changed.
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
