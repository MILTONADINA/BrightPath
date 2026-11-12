-- BPB-RESEARCH-SUPERVISION FR-010 / US-77.5 - closed draft quarantine vocabulary.

--
-- Expand-only. research_draft_objects.quarantine_state was free text. This
-- migration adds a CHECK limited to the closed vocabulary the purpose partition
-- decides on (pending_scan, usable, quarantined, rejected). Only a usable draft
-- yields a capability; an unknown stored value must never reach that decision.
--
-- Existing rows are checked by ADD CONSTRAINT: a row outside the vocabulary
-- fails the migration rather than being read as usable.

BEGIN;

ALTER TABLE public.research_draft_objects
  ADD CONSTRAINT research_draft_objects_quarantine_check
  CHECK (quarantine_state IN ('pending_scan', 'usable', 'quarantined', 'rejected'));

COMMIT;
