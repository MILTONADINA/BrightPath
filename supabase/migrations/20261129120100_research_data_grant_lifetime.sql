-- Feature 77 FR-024 / FR-010: a research data purpose grant can expire and be
-- revoked.
--
-- research_data_grants (20261110124039_research_draft_lineage_and_grants) had
-- only an `active` flag and no path that ended a grant. FR-024 records the
-- deny-by-default lifetime: an optional issuer-set valid_to, and an audited
-- revocation by a research.grant.issue holder that replays by its own intent.
--
--   valid_to          NULL = lasts until revoked; otherwise later than granted_at
--   revoked_at        the revocation instant; set together with revoked_by and
--   revoked_by        revoke_intent_id, and only on an inactive grant
--   revoke_intent_id  unique per tenant, so a replayed revocation is one effect
--
-- Expand-only: every column is new and nullable, so existing rows (none carry
-- an end) are unchanged and satisfy both checks. Static DDL only (no DO, no
-- EXECUTE).
--
-- Restore path: forward recovery. A reversal drops the index
-- research_data_grants_revoke_intent_key, the constraints
-- research_data_grants_window_check and research_data_grants_revocation_check,
-- then the columns revoke_intent_id, revoked_by, revoked_at and valid_to.
-- Dropping the columns destroys every expiry and revocation written since
-- apply, so export them first; a revoked grant then stays inactive, but an
-- expired one that is still active would become current again, so set those
-- rows inactive before the reversal.
BEGIN;

ALTER TABLE public.research_data_grants
  ADD COLUMN valid_to TIMESTAMPTZ NULL,
  ADD COLUMN revoked_at TIMESTAMPTZ NULL,
  ADD COLUMN revoked_by UUID NULL,
  ADD COLUMN revoke_intent_id UUID NULL;

ALTER TABLE public.research_data_grants
  ADD CONSTRAINT research_data_grants_window_check
    CHECK (valid_to IS NULL OR valid_to > granted_at);

ALTER TABLE public.research_data_grants
  ADD CONSTRAINT research_data_grants_revocation_check
    CHECK (
      (revoked_at IS NULL AND revoked_by IS NULL AND revoke_intent_id IS NULL)
      OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL
          AND revoke_intent_id IS NOT NULL AND NOT active)
    );

CREATE UNIQUE INDEX research_data_grants_revoke_intent_key
  ON public.research_data_grants (tenant_id, revoke_intent_id)
  WHERE revoke_intent_id IS NOT NULL;

COMMIT;
