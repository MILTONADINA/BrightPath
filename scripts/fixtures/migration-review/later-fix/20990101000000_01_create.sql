-- Fixture: the table is created bare; a later migration completes it
-- (expected: no findings once the chain is replayed).
-- Forward recovery: the follow-up migration 20990101000001 completes the table.
CREATE TABLE public.fixture_later (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
