-- Fixture: the later migration that takes the tenant scope away.
-- Restore path: forward recovery; rename the column back and re-add it.
ALTER TABLE public.fixture_renamed_away RENAME COLUMN tenant_id TO former_tenant_id;
ALTER TABLE public.fixture_dropped_scope DROP COLUMN tenant_id;
