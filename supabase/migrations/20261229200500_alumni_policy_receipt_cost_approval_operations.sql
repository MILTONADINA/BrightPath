-- Additive: the cost-owner approval receipt operations. No row changes.
ALTER TABLE public.alumni_governed_policy_receipts
  DROP CONSTRAINT alumni_governed_policy_receipts_operation_check;
ALTER TABLE public.alumni_governed_policy_receipts
  ADD CONSTRAINT alumni_governed_policy_receipts_operation_check CHECK (operation IN (
    'QUIET_PROPOSE', 'QUIET_PUBLISH', 'FEEDBACK_GRANT', 'FEEDBACK_WITHDRAW',
    'DIRECTORY_PROPOSE', 'DIRECTORY_PUBLISH',
    'COST_REQUEST', 'COST_APPROVE', 'COST_REVOKE'
  ));
ALTER TABLE public.alumni_governed_policy_receipts
  ADD CONSTRAINT alumni_policy_independent_cost_approver
  CHECK (operation <> 'COST_APPROVE' OR actor_id <> subject_id);
-- A cost request or approval carries its money in the typed columns; no other
-- receipt carries money. A dated decision names the instant it takes effect.
ALTER TABLE public.alumni_governed_policy_receipts
  ADD CONSTRAINT alumni_policy_cost_money
  CHECK ((operation IN ('COST_REQUEST', 'COST_APPROVE')) = (amount_minor IS NOT NULL)
    AND (amount_minor IS NULL) = (currency IS NULL));
ALTER TABLE public.alumni_governed_policy_receipts
  ADD CONSTRAINT alumni_policy_effective_instant
  CHECK (operation NOT IN ('QUIET_PUBLISH', 'DIRECTORY_PUBLISH', 'COST_APPROVE', 'COST_REVOKE')
    OR effective_from IS NOT NULL);
-- A decision names what it decided; a feedback receipt names its participant.
ALTER TABLE public.alumni_governed_policy_receipts
  ADD CONSTRAINT alumni_policy_scope_links
  CHECK ((operation <> 'COST_APPROVE' OR request_id IS NOT NULL)
    AND (operation NOT IN ('QUIET_PUBLISH', 'DIRECTORY_PUBLISH') OR proposal_id IS NOT NULL)
    AND (operation NOT IN ('FEEDBACK_GRANT', 'FEEDBACK_WITHDRAW')
      OR (event_id IS NOT NULL AND participant_id IS NOT NULL)));
