-- Add hours_worked to attachment_logbooks.
--
-- The portal's TVET Attachment Logbook page (apps/portal/src/pages/tvet/
-- AttachmentLogbooks.tsx) collects an "Hours Worked" value per entry (0-24,
-- default 8) and renders per-entry hours plus a "Total Hours" summary. The
-- create DTO and the attachment_logbooks table previously had no column for it,
-- so the persisted/returned hours were always absent and the totals meaningless.
-- This column lets the create path persist hours and the read path return them.
--
-- Nullable + default 0 so existing rows remain valid and back-fill cleanly.

ALTER TABLE public.attachment_logbooks
  ADD COLUMN IF NOT EXISTS hours_worked integer DEFAULT 0;

-- Guard the same 0-24 range the DTO (@Min(0) @Max(24)) and the UI enforce.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'attachment_logbooks_hours_worked_range'
  ) THEN
    ALTER TABLE public.attachment_logbooks
      ADD CONSTRAINT attachment_logbooks_hours_worked_range
      CHECK (hours_worked IS NULL OR (hours_worked >= 0 AND hours_worked <= 24));
  END IF;
END $$;
