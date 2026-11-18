-- OP-DEDUP-FU-FILES-INTENT: feature 54 reserve deduplicates on the caller's
-- durable intent id. The same tenant and intent returns the same reservation;
-- a different request under that intent is refused (409).
ALTER TABLE public.file_upload_intents
  ADD COLUMN IF NOT EXISTS intent_id text,
  ADD COLUMN IF NOT EXISTS request_digest text;

CREATE UNIQUE INDEX IF NOT EXISTS file_upload_intents_tenant_intent_uniq
  ON public.file_upload_intents (tenant_id, intent_id)
  WHERE intent_id IS NOT NULL;
