-- J201 and J196: a second person publishes a subscription policy or a provider
-- operation decision, so each needs a draft row. Additive only.
-- A school's own policy draft and the platform default draft are two tables, so
-- no tenant_id is nullable. The platform default has no school: it is
-- platform-wide, written by platform operators only.
-- Scope classes (scripts/check-migration-review.mjs):
--   subscription_policy_drafts  TENANT  owner: platform operator authority; backend subscription policy service only
--   platform_default_subscription_policy_drafts  CONTROL_PLANE  owner: platform operator authority; backend subscription policy service only
-- Reversal: drop these three tables and the two draft guard functions.
BEGIN;

CREATE TABLE IF NOT EXISTS public.subscription_policy_drafts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  intent_id           uuid NOT NULL,
  grace_period_hours      integer CHECK (grace_period_hours >= 0),
  notice_hours            integer CHECK (notice_hours >= 0),
  appeal_window_hours     integer CHECK (appeal_window_hours >= 0),
  skew_tolerance_seconds  integer NOT NULL CHECK (skew_tolerance_seconds BETWEEN 0 AND 3600),
  outage_rule             varchar(16) CHECK (outage_rule IN ('extend_grace', 'retain_access')),
  allows_immediate_cancel boolean NOT NULL DEFAULT false,
  minimum_rights          text[] NOT NULL DEFAULT '{}',
  effective_at            timestamptz NOT NULL,
  reason                  varchar(500) NOT NULL,
  drafted_by          uuid NOT NULL,
  published_policy_id uuid REFERENCES public.subscription_policies (id) ON DELETE RESTRICT,
  published_by        uuid,
  published_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscription_policy_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT subscription_policy_drafts_publication_whole CHECK (num_nulls(published_policy_id, published_by, published_at) IN (0, 3)),
  CONSTRAINT subscription_policy_drafts_second_person CHECK (published_by IS NULL OR published_by <> drafted_by)
);

CREATE TABLE IF NOT EXISTS public.platform_default_subscription_policy_drafts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id           uuid NOT NULL,
  grace_period_hours      integer CHECK (grace_period_hours >= 0),
  notice_hours            integer CHECK (notice_hours >= 0),
  appeal_window_hours     integer CHECK (appeal_window_hours >= 0),
  skew_tolerance_seconds  integer NOT NULL CHECK (skew_tolerance_seconds BETWEEN 0 AND 3600),
  outage_rule             varchar(16) CHECK (outage_rule IN ('extend_grace', 'retain_access')),
  allows_immediate_cancel boolean NOT NULL DEFAULT false,
  minimum_rights          text[] NOT NULL DEFAULT '{}',
  effective_at            timestamptz NOT NULL,
  reason                  varchar(500) NOT NULL,
  drafted_by          uuid NOT NULL,
  published_policy_id uuid REFERENCES public.subscription_policies (id) ON DELETE RESTRICT,
  published_by        uuid,
  published_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT platform_default_subscription_policy_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT platform_default_subscription_policy_drafts_publication_whole CHECK (num_nulls(published_policy_id, published_by, published_at) IN (0, 3)),
  CONSTRAINT platform_default_subscription_policy_drafts_second_person CHECK (published_by IS NULL OR published_by <> drafted_by)
);

CREATE TABLE IF NOT EXISTS public.provider_operation_decision_drafts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  intent_id       uuid NOT NULL,
  operation       varchar(60) NOT NULL CHECK (operation IN ('COLLECTION', 'REFUND', 'PAYOUT', 'MANDATE', 'TOKENIZE', 'PROMPT')),
  provider        varchar(60) NOT NULL,
  product_version varchar(60) NOT NULL,
  account_ref     varchar(120) NOT NULL,
  environment     varchar(16) NOT NULL CHECK (environment IN ('SANDBOX', 'LIVE')),
  country         char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  currency        char(3) CHECK (currency ~ '^[A-Z]{3}$'),
  evidence_digest varchar(128) NOT NULL,
  valid_from      timestamptz NOT NULL,
  valid_to        timestamptz NOT NULL,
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
ALTER TABLE public.platform_default_subscription_policy_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_operation_decision_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS subscription_policy_drafts_deny_direct ON public.subscription_policy_drafts;
CREATE POLICY subscription_policy_drafts_deny_direct ON public.subscription_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS platform_default_subscription_policy_drafts_deny_direct ON public.platform_default_subscription_policy_drafts;
CREATE POLICY platform_default_subscription_policy_drafts_deny_direct ON public.platform_default_subscription_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS provider_operation_decision_drafts_deny_direct ON public.provider_operation_decision_drafts;
CREATE POLICY provider_operation_decision_drafts_deny_direct ON public.provider_operation_decision_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.subscription_policy_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.subscription_policy_drafts TO service_role;
GRANT UPDATE (published_policy_id, published_by, published_at) ON TABLE public.subscription_policy_drafts TO service_role;
REVOKE ALL ON TABLE public.platform_default_subscription_policy_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.platform_default_subscription_policy_drafts TO service_role;
GRANT UPDATE (published_policy_id, published_by, published_at) ON TABLE public.platform_default_subscription_policy_drafts TO service_role;
REVOKE ALL ON TABLE public.provider_operation_decision_drafts FROM anon, authenticated;

-- Drafted columns are immutable, the publication is set once, and a draft is
-- never removed. A school draft publishes only that school's policy row; the
-- platform default only a row with no school.
CREATE OR REPLACE FUNCTION public.subscription_policy_drafts_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  publication constant text[] := ARRAY['published_policy_id', 'published_by', 'published_at'];
  owner_id uuid;
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION '% rows are never removed', TG_TABLE_NAME
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.published_at IS NOT NULL
     OR NEW.published_at IS NULL
     OR (to_jsonb(NEW) - publication) IS DISTINCT FROM (to_jsonb(OLD) - publication) THEN
    RAISE EXCEPTION '% takes one publication and no other change', TG_TABLE_NAME
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- to_jsonb: the platform table has no tenant_id column.
  owner_id := (to_jsonb(NEW) ->> 'tenant_id')::uuid;
  IF NOT EXISTS (
    SELECT 1 FROM public.subscription_policies p
    WHERE p.id = NEW.published_policy_id AND p.tenant_id IS NOT DISTINCT FROM owner_id
  ) THEN
    RAISE EXCEPTION '% publishes only a policy of its own scope', TG_TABLE_NAME
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.subscription_policy_drafts_guard()
  FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS subscription_policy_drafts_guard ON public.subscription_policy_drafts;
CREATE TRIGGER subscription_policy_drafts_guard
  BEFORE UPDATE OR DELETE ON public.subscription_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.subscription_policy_drafts_guard();
DROP TRIGGER IF EXISTS subscription_policy_drafts_truncate_guard ON public.subscription_policy_drafts;
CREATE TRIGGER subscription_policy_drafts_truncate_guard
  BEFORE TRUNCATE ON public.subscription_policy_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.subscription_policy_drafts_guard();
DROP TRIGGER IF EXISTS platform_default_subscription_policy_drafts_guard ON public.platform_default_subscription_policy_drafts;
CREATE TRIGGER platform_default_subscription_policy_drafts_guard
  BEFORE UPDATE OR DELETE ON public.platform_default_subscription_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.subscription_policy_drafts_guard();
DROP TRIGGER IF EXISTS platform_default_subscription_policy_drafts_truncate_guard ON public.platform_default_subscription_policy_drafts;
CREATE TRIGGER platform_default_subscription_policy_drafts_truncate_guard
  BEFORE TRUNCATE ON public.platform_default_subscription_policy_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.subscription_policy_drafts_guard();

COMMIT;
