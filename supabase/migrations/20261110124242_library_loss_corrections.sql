-- BP-LIBRARY-LOSS-CORRECTION-001 (US-23.7 / FR-018): a loss or damage finding is
-- corrected by appending a new version linked to the version it supersedes, with a
-- reason. Prior versions and custody evidence stay.
--
-- Expand-only. library_loss_facts gains supersedes_version and reason (both
-- nullable, so existing rows are unchanged). The event check admits 'corrected'.
-- The shape check admits a correction only as version N+1 superseding version N,
-- with a reason and no decision. The (loss_id, version) unique key already makes
-- two corrections of the same version a conflict. The table keeps its append-only
-- trigger and RLS, which are not touched here.
BEGIN;

ALTER TABLE public.library_loss_facts
  ADD COLUMN IF NOT EXISTS supersedes_version INTEGER NULL,
  ADD COLUMN IF NOT EXISTS reason VARCHAR(500) NULL;

ALTER TABLE public.library_loss_facts
  DROP CONSTRAINT IF EXISTS library_loss_facts_event_check;

ALTER TABLE public.library_loss_facts
  ADD CONSTRAINT library_loss_facts_event_check
  CHECK (event IN ('recorded', 'reviewed', 'corrected'));

ALTER TABLE public.library_loss_facts
  DROP CONSTRAINT IF EXISTS library_loss_facts_shape_check;

ALTER TABLE public.library_loss_facts
  ADD CONSTRAINT library_loss_facts_shape_check CHECK (
    (event = 'recorded' AND version = 1 AND decision IS NULL)
    OR (event = 'reviewed' AND version = 2 AND decision IS NOT NULL)
    OR (
      event = 'corrected'
      AND version >= 3
      AND decision IS NULL
      AND supersedes_version = version - 1
      AND reason IS NOT NULL
    )
  );

COMMIT;
