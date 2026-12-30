-- Fixture (FR-015): the registry gained an entry but the pin was not updated,
-- so the registry classifies nothing: both tables stay HISTORY_NOT_APPEND_ONLY.
-- Restore path: additive; the down path drops both tables.
CREATE TABLE public.fixture_webhook_subscriptions (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_webhook_subscriptions_scope ON public.fixture_webhook_subscriptions (tenant_id, organization_id);
ALTER TABLE public.fixture_webhook_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_webhook_subscriptions_deny_direct ON public.fixture_webhook_subscriptions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_payment_holds (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_payment_holds_scope ON public.fixture_payment_holds (tenant_id, organization_id);
ALTER TABLE public.fixture_payment_holds ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_payment_holds_deny_direct ON public.fixture_payment_holds
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
