-- Enforce one live self-RSVP row per (tenant, event, user) to close the TOCTOU
-- race in MiscEventsRsvpService.rsvp() where two concurrent RSVPs both see no
-- existing row and both INSERT, duplicating event_attendees. The service already
-- catches the P2002 this index raises and collapses the loser onto the winner.
--
-- user_id is nullable (org/role-typed attendees carry no user); those rows must
-- not collide with one another, so scope the index to live self-RSVP rows only
-- (user_id IS NOT NULL) rather than using NULLS NOT DISTINCT.

-- 1. Dedup any existing live duplicates first: keep the earliest-created row per
--    (tenant_id, event_id, user_id), soft-delete the rest so the unique index
--    can be created.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY tenant_id, event_id, user_id
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM public.event_attendees
  WHERE deleted_at IS NULL
    AND user_id IS NOT NULL
)
UPDATE public.event_attendees ea
SET deleted_at = now(),
    updated_at = now()
FROM ranked
WHERE ea.id = ranked.id
  AND ranked.rn > 1;

-- 2. Partial unique index: one live self-RSVP per user per event per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS event_attendees_live_self_rsvp_key
  ON public.event_attendees (tenant_id, event_id, user_id)
  WHERE deleted_at IS NULL AND user_id IS NOT NULL;
