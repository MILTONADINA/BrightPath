-- Fixture (FR-015): a pattern-matching mutable table with a pinned STATE
-- registry entry (history-classification.json): no finding.
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_webhook_subscriptions (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_webhook_subscriptions_scope ON public.fixture_webhook_subscriptions (tenant_id, organization_id);
ALTER TABLE public.fixture_webhook_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_webhook_subscriptions_deny_direct ON public.fixture_webhook_subscriptions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
