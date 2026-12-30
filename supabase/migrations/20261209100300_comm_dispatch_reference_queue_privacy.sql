-- Feature 09 FR-023 / BP-BLUEPRINT-0301-R02-AC-001, BP-BLUEPRINT-0478-R04-AC-001.
-- Reference dispatch content belongs only in the scoped accepted comm_messages
-- snapshot. Legacy raw-SMS batches retain their existing body contract.
-- Deploy the content-resolving worker with this migration before resuming drains.
-- Recovery: pause reference acceptance/drains and roll forward; do not restore
-- duplicated private content to the queue. No accepted message is removed.
BEGIN;
ALTER TABLE public.comm_outbox ALTER COLUMN body DROP NOT NULL;
UPDATE public.comm_outbox SET body = NULL WHERE recipient_operation_id IS NOT NULL;
ALTER TABLE public.comm_outbox
  ADD CONSTRAINT comm_outbox_reference_body_check CHECK (
    (recipient_operation_id IS NOT NULL AND body IS NULL)
    OR (recipient_operation_id IS NULL AND body IS NOT NULL)
  );
COMMIT;
