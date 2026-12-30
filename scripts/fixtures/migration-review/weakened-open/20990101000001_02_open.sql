-- Fixture: drops the tenant predicate and leaves the table open.
-- Restore path: re-create the policy in a forward migration.
DROP POLICY IF EXISTS fixture_open_tenant_scope ON public.fixture_open;
