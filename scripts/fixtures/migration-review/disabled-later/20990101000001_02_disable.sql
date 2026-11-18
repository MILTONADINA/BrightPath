-- Fixture: removes the protection again.
-- Restore path: re-enable in a forward migration.
ALTER TABLE public.fixture_disabled DISABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fixture_disabled_deny_direct ON public.fixture_disabled;
