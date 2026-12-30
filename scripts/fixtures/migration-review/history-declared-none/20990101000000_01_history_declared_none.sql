-- Fixture (FR-015): a `-- history:` header cannot declare a table not history.
-- `=none` is read as one more history class, so the table still needs a guard.
-- history: fixture_notes=none
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_notes (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_notes_scope ON public.fixture_notes (tenant_id, organization_id);
ALTER TABLE public.fixture_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_notes_deny_direct ON public.fixture_notes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
