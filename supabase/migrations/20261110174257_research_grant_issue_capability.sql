-- BPB-RESEARCH-SUPERVISION FR-010 / FR-022 - PR #564 P1: issuing a research data
-- purpose grant needs its own capability, never a role label (OWNER-GRANT-001).
--
-- Expand-only. research_capability_grants capability vocabulary widened to
-- research.grant.issue (constraint replaced; no grant row is created here, so
-- until the owner configures the authority every grant issuance fails closed).

BEGIN;

ALTER TABLE public.research_capability_grants
  DROP CONSTRAINT research_capability_grants_capability_check;
ALTER TABLE public.research_capability_grants
  ADD CONSTRAINT research_capability_grants_capability_check
    CHECK (capability IN (
      'research.ethics.approve',
      'research.supervisor.assign',
      'research.result.issue',
      'research.examiner.appoint',
      'research.grant.issue'
    ));

COMMIT;
