-- Fixture: a school table with only a tenant-leading index; the school access
-- path (tenant_id, organization_id) has none (expected: INDEX_MISSING).
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_no_index (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  created_at       timestamptz NOT NULL
);
CREATE INDEX idx_fixture_no_index_tenant_created ON public.fixture_no_index (tenant_id, created_at);
ALTER TABLE public.fixture_no_index ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_no_index_deny_direct ON public.fixture_no_index
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
