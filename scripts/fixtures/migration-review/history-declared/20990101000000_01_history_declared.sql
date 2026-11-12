-- Fixture (FR-015): a table whose name matches no history pattern but is
-- declared history in the header, plus the feature-14 table name
-- enrolment_exits without its trigger (expected: HISTORY_NOT_APPEND_ONLY twice).
-- history: fixture_student_moves=transition
-- Restore path: additive; the down path drops both tables.
CREATE TABLE public.fixture_student_moves (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_student_moves_scope ON public.fixture_student_moves (tenant_id, organization_id);
ALTER TABLE public.fixture_student_moves ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_student_moves_deny_direct ON public.fixture_student_moves
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.enrolment_exits (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_enrolment_exits_scope ON public.enrolment_exits (tenant_id, organization_id);
ALTER TABLE public.enrolment_exits ENABLE ROW LEVEL SECURITY;
CREATE POLICY enrolment_exits_deny_direct ON public.enrolment_exits
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
