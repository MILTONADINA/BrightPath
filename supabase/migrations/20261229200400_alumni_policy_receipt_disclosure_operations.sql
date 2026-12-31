-- Additive: two more receipt operations for the disclosure-policy lifecycle. No row changes.
ALTER TABLE public.alumni_governed_policy_receipts
  DROP CONSTRAINT alumni_governed_policy_receipts_operation_check;
ALTER TABLE public.alumni_governed_policy_receipts
  ADD CONSTRAINT alumni_governed_policy_receipts_operation_check CHECK (operation IN (
    'QUIET_PROPOSE', 'QUIET_PUBLISH', 'FEEDBACK_GRANT', 'FEEDBACK_WITHDRAW',
    'DIRECTORY_PROPOSE', 'DIRECTORY_PUBLISH'
  ));
ALTER TABLE public.alumni_governed_policy_receipts
  ADD CONSTRAINT alumni_policy_independent_disclosure_publisher
  CHECK (operation <> 'DIRECTORY_PUBLISH' OR actor_id <> subject_id);
