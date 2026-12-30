-- Fixture: DO blocks that create nothing the clause forbids to be dynamic
-- (expected: no DYNAMIC_DDL). Their guarded ADD CONSTRAINT / ADD COLUMN are
-- replayed as if unconditional, so fixture_guarded_key gets its tenant index
-- and fixture_guarded_column its tenant_id. fixture_data_guarded adds its key
-- behind a data condition, not an absence guard, so replay does not count it
-- (erring strict: expected INDEX_MISSING).
-- Restore path: additive; the down path drops the tables.
CREATE TABLE public.fixture_guarded_key (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
ALTER TABLE public.fixture_guarded_key ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_guarded_key_deny ON public.fixture_guarded_key
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fixture_guarded_key_tenant_key'
  ) THEN
    ALTER TABLE public.fixture_guarded_key
      ADD CONSTRAINT fixture_guarded_key_tenant_key UNIQUE (tenant_id, id);
  END IF;
END
$$;

CREATE TABLE public.fixture_guarded_column (id uuid PRIMARY KEY);
CREATE INDEX idx_fixture_guarded_column_tenant ON public.fixture_guarded_column (id);
ALTER TABLE public.fixture_guarded_column ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_guarded_column_deny ON public.fixture_guarded_column
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_name = 'fixture_guarded_column' AND column_name = 'tenant_id') THEN
    ALTER TABLE public.fixture_guarded_column ADD COLUMN tenant_id uuid;
  END IF;
END
$guard$;
CREATE INDEX idx_fixture_guarded_column_scope ON public.fixture_guarded_column (tenant_id);

CREATE TABLE public.fixture_data_guarded (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
ALTER TABLE public.fixture_data_guarded ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_data_guarded_deny ON public.fixture_data_guarded
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.fixture_data_guarded) = 0 THEN
    ALTER TABLE public.fixture_data_guarded ADD CONSTRAINT fixture_data_guarded_key UNIQUE (tenant_id, id);
  END IF;
END
$$;

-- Assertions, RAISE (whose message names forbidden words), PERFORM, SELECT ... INTO,
-- a comment and an unexecuted dollar string are not dynamic DDL.
DO $$
DECLARE
  n bigint;
  note text := $note$ DROP TABLE public.fixture_guarded_key; GRANT ALL ON public.x TO anon $note$;
BEGIN
  -- CREATE TABLE public.decoy (id uuid); GRANT SELECT ON public.decoy TO anon;
  SELECT count(*) INTO n FROM public.fixture_guarded_key WHERE tenant_id IS NULL;
  PERFORM 1;
  IF n > 0 THEN
    RAISE EXCEPTION 'refusing: CREATE TABLE or GRANT SELECT ON public.fixture_guarded_key TO anon is not allowed (% rows)', n
      USING ERRCODE = 'check_violation';
  END IF;
END
$$;
