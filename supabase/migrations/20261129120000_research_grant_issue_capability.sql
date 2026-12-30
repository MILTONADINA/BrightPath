-- Feature 77 FR-024 / FR-022 / FR-010: research_capability_grants admits the
-- research.grant.issue capability.
--
-- POST /university/research/:id/grants requires a current research.grant.issue
-- grant in the project's tenant and school (FR-024). The CHECK last written in
-- 20261110124256_research_examiner_appointments admits only the four earlier
-- ids, so no row could hold research.grant.issue and every issuance was refused.
-- This migration widens the closed vocabulary by exactly that id; every other
-- value is still refused. It mirrors RESEARCH_CAPABILITY_IDS in
-- backend/src/common/capabilities/research-supervision.capabilities.ts.
--
-- Static DDL only (no DO, no EXECUTE). No row is written or changed: the
-- migration grants no capability (OWNER-GRANT-001 decides who holds one).
--
-- Restore path: forward recovery. Put back the four-id
-- research_capability_grants_capability_check (last written in
-- 20261110124256_research_examiner_appointments). Before that, export and
-- remove every research_capability_grants row with capability
-- research.grant.issue, because those rows make the narrower check fail.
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
