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
