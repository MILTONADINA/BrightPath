-- J201 and J196: a second person publishes a subscription policy or a provider
-- operation decision, so each needs a draft row. Additive only.
-- subscription_policy_drafts.tenant_id NULL follows subscription_policies: the
-- declared platform default, written by platform operators only.
-- Reversal: drop these two tables.
BEGIN;

CREATE TABLE IF NOT EXISTS public.subscription_policy_drafts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid REFERENCES public.tenants (id) ON DELETE RESTRICT,
  intent_id           uuid NOT NULL,
  payload             jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  drafted_by          uuid NOT NULL,
  published_policy_id uuid REFERENCES public.subscription_policies (id) ON DELETE RESTRICT,
  published_by        uuid,
  published_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscription_policy_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT subscription_policy_drafts_second_person CHECK (published_by IS NULL OR published_by <> drafted_by)
);

CREATE TABLE IF NOT EXISTS public.provider_operation_decision_drafts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  intent_id       uuid NOT NULL,
  payload         jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  drafted_by      uuid NOT NULL,
  decision_id     uuid,
  published_by    uuid,
  published_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT provider_operation_decision_drafts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT provider_operation_decision_drafts_second_person CHECK (published_by IS NULL OR published_by <> drafted_by),
  CONSTRAINT provider_operation_decision_drafts_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT provider_operation_decision_drafts_decision_fkey
    FOREIGN KEY (tenant_id, organization_id, decision_id)
    REFERENCES public.provider_operation_decisions (tenant_id, organization_id, id) ON DELETE NO ACTION
);
CREATE INDEX IF NOT EXISTS idx_provider_operation_decision_drafts_scope
  ON public.provider_operation_decision_drafts (tenant_id, organization_id, id);

ALTER TABLE public.subscription_policy_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_operation_decision_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS subscription_policy_drafts_deny_direct ON public.subscription_policy_drafts;
CREATE POLICY subscription_policy_drafts_deny_direct ON public.subscription_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS provider_operation_decision_drafts_deny_direct ON public.provider_operation_decision_drafts;
CREATE POLICY provider_operation_decision_drafts_deny_direct ON public.provider_operation_decision_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.subscription_policy_drafts FROM anon, authenticated;
REVOKE ALL ON TABLE public.provider_operation_decision_drafts FROM anon, authenticated;

COMMIT;
