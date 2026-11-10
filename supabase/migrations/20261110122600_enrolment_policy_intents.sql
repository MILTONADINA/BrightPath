-- BP-ENROLMENT-CREATE-001 (FR-021; LB-07-ACADEMIC; feature-31-record-boundaries.md).
--
-- The school drafts and publishes its enrolment-prerequisite policy through an
-- idempotent operation. Each draft and each publish carries a client intent id,
-- so a lost response or a retry under a new request id resolves to the same
-- version and never a second one. The publish function gains the publish intent
-- and stamps it on the version in the same transaction as the supersession.
--
-- Existing migrations are not edited: this file replaces the publish function
-- with a new signature and drops the old one.
BEGIN;

ALTER TABLE public.enrolment_prerequisite_policy_versions
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS request_digest text CHECK (request_digest IS NULL OR char_length(request_digest) = 64),
  ADD COLUMN IF NOT EXISTS publish_intent_id uuid;

-- One draft per intent per tenant; one publication per publish intent per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS uq_enrolment_prereq_policy_draft_intent
  ON public.enrolment_prerequisite_policy_versions (tenant_id, intent_id)
  WHERE intent_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_enrolment_prereq_policy_publish_intent
  ON public.enrolment_prerequisite_policy_versions (tenant_id, publish_intent_id)
  WHERE publish_intent_id IS NOT NULL;

DROP FUNCTION IF EXISTS public.enrolment_prerequisite_policy_publish(uuid, uuid, uuid, uuid);

CREATE OR REPLACE FUNCTION public.enrolment_prerequisite_policy_publish(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_version_id uuid,
  p_actor_id uuid,
  p_intent_id uuid
)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_status text;
  v_config jsonb;
BEGIN
  SELECT status, configuration INTO v_status, v_config
    FROM public.enrolment_prerequisite_policy_versions
   WHERE id = p_version_id
     AND tenant_id = p_tenant_id
     AND organization_id = p_organization_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'enrolment.policy_not_found' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'enrolment.policy_not_draft' USING ERRCODE = 'check_violation';
  END IF;
  IF v_config IS NULL
     OR jsonb_typeof(v_config -> 'prerequisite_kinds') IS DISTINCT FROM 'array'
     OR jsonb_array_length(v_config -> 'prerequisite_kinds') < 1 THEN
    RAISE EXCEPTION 'enrolment.policy_not_configured' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_config -> 'prerequisite_kinds') AS k(value)
     WHERE jsonb_typeof(k.value) <> 'string'
        OR (k.value #>> '{}') !~ '^[A-Z][A-Z0-9_]{0,63}$'
  ) THEN
    RAISE EXCEPTION 'enrolment.policy_kind_invalid' USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.enrolment_prerequisite_policy_versions
     SET status = 'superseded'
   WHERE tenant_id = p_tenant_id
     AND organization_id = p_organization_id
     AND status = 'published';

  UPDATE public.enrolment_prerequisite_policy_versions
     SET status = 'published',
         published_by = p_actor_id,
         published_at = now(),
         publish_intent_id = p_intent_id
   WHERE id = p_version_id;
END;
$$;

COMMIT;
