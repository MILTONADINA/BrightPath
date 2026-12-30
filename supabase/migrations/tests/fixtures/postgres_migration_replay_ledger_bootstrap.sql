-- INV-CONTRACT-013 / INV-DATA-001/012: harness bookkeeping only, not an
-- application migration. Loaded after the empty-database and PG17 checks,
-- exclusively in the replay runner's owned, disposable loopback container.
-- Keep this outside public so it cannot change the application schema proof.
CREATE SCHEMA bp_replay;
CREATE TABLE bp_replay.ledger (
  ordinal integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  name text NOT NULL UNIQUE,
  checksum text NOT NULL
);
SET client_min_messages=warning;
