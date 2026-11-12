-- FR-010 (BP-BLUEPRINT-0754-001, feature 59): a store movement's identity is a
-- stable client operation id (intent_id) bound to a digest of the request, not
-- the free-text `reference` inside a 10-minute window.
--
-- Legacy rows carry no intent (NULL). NULLs never collide in a unique index, so
-- this is safe on existing data; the digest/intent CHECK keeps the two columns
-- set together. Forward-only: reverse, if ever needed, is
--   DROP INDEX public.store_transactions_intent_key;
--   ALTER TABLE public.store_transactions DROP CONSTRAINT store_transactions_intent_digest_check;
--   ALTER TABLE public.store_transactions DROP COLUMN intent_digest, DROP COLUMN intent_id;

ALTER TABLE public.store_transactions
  ADD COLUMN IF NOT EXISTS intent_id UUID,
  ADD COLUMN IF NOT EXISTS intent_digest TEXT;

-- One movement per (tenant, intent): a replay of the same intent returns the
-- committed movement and can never apply the stock change twice.
CREATE UNIQUE INDEX IF NOT EXISTS store_transactions_intent_key
  ON public.store_transactions (tenant_id, intent_id);

ALTER TABLE public.store_transactions
  ADD CONSTRAINT store_transactions_intent_digest_check
    CHECK ((intent_id IS NULL) = (intent_digest IS NULL));
