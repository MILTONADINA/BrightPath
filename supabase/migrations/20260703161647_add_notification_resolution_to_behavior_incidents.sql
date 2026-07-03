-- Add parent-notification + resolution tracking to behavior_incidents.
-- The portal markParentNotified and resolveIncident actions PATCH
-- parent_notified/notification_date and resolution_date/resolution_notes, but
-- these columns did not exist, so the requests 400'd (forbidNonWhitelisted) and
-- never persisted. Add them here; the UpdateIncidentDto + updateIncident service
-- pass them through once present.

ALTER TABLE "public"."behavior_incidents"
  ADD COLUMN IF NOT EXISTS "parent_notified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "notification_date" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "resolution_date" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "resolution_notes" TEXT;

COMMENT ON COLUMN "public"."behavior_incidents"."parent_notified"
  IS 'Whether the student''s parent/guardian has been notified of this incident.';
COMMENT ON COLUMN "public"."behavior_incidents"."notification_date"
  IS 'When the parent/guardian was notified (set alongside parent_notified).';
COMMENT ON COLUMN "public"."behavior_incidents"."resolution_date"
  IS 'When the incident was resolved (set alongside status=resolved).';
COMMENT ON COLUMN "public"."behavior_incidents"."resolution_notes"
  IS 'Audit note describing how the incident was resolved.';
