-- Add parent-notification tracking to behavior_incidents.
-- The portal "Mark parent notified" action (markParentNotified) PATCHes
-- parent_notified/notification_date, but these columns did not exist, so the
-- request 400'd (forbidNonWhitelisted) and never persisted. Add them here; the
-- UpdateIncidentDto + updateIncident service pass them through once present.

ALTER TABLE "public"."behavior_incidents"
  ADD COLUMN IF NOT EXISTS "parent_notified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "notification_date" TIMESTAMPTZ;

COMMENT ON COLUMN "public"."behavior_incidents"."parent_notified"
  IS 'Whether the student''s parent/guardian has been notified of this incident.';
COMMENT ON COLUMN "public"."behavior_incidents"."notification_date"
  IS 'When the parent/guardian was notified (set alongside parent_notified).';
