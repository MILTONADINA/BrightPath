-- Fixture: a tenant-scope column created under another name and renamed to
-- tenant_id by a later statement (expected: no findings; replay applies
-- RENAME COLUMN to columns and to the leading index).
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_renamed_scope (
  id                  uuid PRIMARY KEY,
  eligible_tenant_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_renamed_scope_tenant ON public.fixture_renamed_scope (eligible_tenant_id);
ALTER TABLE public.fixture_renamed_scope ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_renamed_scope_deny_direct ON public.fixture_renamed_scope
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.fixture_renamed_scope RENAME COLUMN eligible_tenant_id TO tenant_id;
