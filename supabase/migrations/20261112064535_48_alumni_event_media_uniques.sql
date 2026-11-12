-- Feature 48 FR-012 / US-48.7: database arbiters for event media publication.
-- The tables already exist with RLS enabled and deny-direct policies
-- (20261110184940_48_alumni_onboarding_events_contribution.sql); no new table,
-- so no RLS change. These uniques back the helper's Serializable version
-- allocation and its DRAFT -> PUBLISHED compare-and-set: one publish intent
-- commits one version, and one object version exists per leaf event.

CREATE UNIQUE INDEX IF NOT EXISTS alumni_event_media_versions_publish_intent_key
  ON public.alumni_event_media_versions (tenant_id, publish_intent_id)
  WHERE publish_intent_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS alumni_event_media_versions_object_version_key
  ON public.alumni_event_media_versions (tenant_id, organization_id, event_id, object_ref, version);
