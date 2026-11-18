-- Feature 66 (BPB-LMS-CONTENT) FR-006 / US-66.3 / LB-07: content-policy signing intent.
--
-- POST /lms/content/policy signs the next version of a school's content policy and is
-- idempotent by a client intent_id (Idempotency-Key at the HTTP edge, intent_id in the
-- row). The table was created without the column; this adds it, NOT NULL, and binds it
-- to the tenant so a retried intent returns the original version instead of signing a
-- second one, and a lost race surfaces as a unique violation (never a double sign).
--
-- No signing path existed before this migration, so no signed row is expected. Any row
-- written directly by service_role gets a fresh random intent (a table rewrite, which
-- fires no row trigger, so the append-only guard is untouched); the default is then
-- dropped so every future row must carry the signer's intent.
-- RLS stays enabled and the deny-direct policy from 20261110171436 still applies.
BEGIN;

ALTER TABLE public.lms_content_policies
  ADD COLUMN IF NOT EXISTS intent_id uuid NOT NULL DEFAULT gen_random_uuid();

ALTER TABLE public.lms_content_policies
  ALTER COLUMN intent_id DROP DEFAULT;

ALTER TABLE public.lms_content_policies
  DROP CONSTRAINT IF EXISTS lms_content_policies_intent_key;

ALTER TABLE public.lms_content_policies
  ADD CONSTRAINT lms_content_policies_intent_key UNIQUE (tenant_id, intent_id);

ALTER TABLE public.lms_content_policies ENABLE ROW LEVEL SECURITY;

COMMIT;
