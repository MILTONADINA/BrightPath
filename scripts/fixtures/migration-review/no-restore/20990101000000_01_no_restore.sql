-- Fixture: complete table, but the file declares no restore or forward-recovery
-- note (expected: RESTORE_PATH_MISSING).
CREATE TABLE public.fixture_no_restore (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_no_restore_scope ON public.fixture_no_restore (tenant_id, organization_id);
ALTER TABLE public.fixture_no_restore ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_no_restore_deny_direct ON public.fixture_no_restore
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
