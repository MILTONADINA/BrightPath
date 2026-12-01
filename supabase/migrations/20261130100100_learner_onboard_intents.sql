-- PROFILE-R2 Q26 (row 50, BP-LEARNER-ONBOARD-001): learner-only onboarding creates no
-- membership, so its durable replay record cannot be the membership. This table is the
-- learner-keyed receipt: one row per committed onboarding, unique by tenant and intent.
--
-- The record stores the learner it created and a digest of the effect-defining content,
-- so the same intent with the same content returns the same learner with no second
-- effect, and the same intent with other content is refused. No retention period is
-- chosen here (counsel's periods stay in LB-08); the row is append-only.
--
-- Direct client access is denied; NestJS (service_role) is the only writer, as for
-- enrolment_prerequisite_records. RLS is enabled and tenant_id is present.
--
-- Forward recovery: additive only (one new table, its index and policies). If this migration
-- must be undone, a later forward migration drops the table after the onboarding service is
-- redeployed without the receipt write; no existing row or column is altered here.
BEGIN;

CREATE TABLE IF NOT EXISTS public.learner_onboard_intents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  learner_id       uuid NOT NULL REFERENCES public.students(id),
  intent_id        uuid NOT NULL,
  request_digest   text NOT NULL CHECK (char_length(request_digest) = 64),
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learner_onboard_intents_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT learner_onboard_intents_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

-- Scope index: every read is by tenant and school (service_role bypasses RLS, INV-TENANCY-030).
CREATE INDEX IF NOT EXISTS learner_onboard_intents_tenant_org_idx
  ON public.learner_onboard_intents (tenant_id, organization_id, created_at);

ALTER TABLE public.learner_onboard_intents ENABLE ROW LEVEL SECURITY;

-- Append-only: a committed onboarding receipt is never updated, deleted or truncated.
DROP TRIGGER IF EXISTS learner_onboard_intents_append_only ON public.learner_onboard_intents;
CREATE TRIGGER learner_onboard_intents_append_only
  BEFORE UPDATE OR DELETE ON public.learner_onboard_intents
  FOR EACH ROW EXECUTE FUNCTION public.bp_enrolment_append_only_guard();

DROP TRIGGER IF EXISTS learner_onboard_intents_no_truncate ON public.learner_onboard_intents;
CREATE TRIGGER learner_onboard_intents_no_truncate
  BEFORE TRUNCATE ON public.learner_onboard_intents
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_enrolment_append_only_guard();

-- ---------------------------------------------------------------------------
-- Direct client access is denied; NestJS (service_role) is the only writer.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS learner_onboard_intents_deny_direct ON public.learner_onboard_intents;
CREATE POLICY learner_onboard_intents_deny_direct ON public.learner_onboard_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
