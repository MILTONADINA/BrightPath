-- integration_settings: enforce one row per (tenant, integration type, provider).
--
-- The backend has always treated those three columns as the natural key —
-- integrations-credentials.service.ts upserts and reads on
-- `tenant_id_integration_type_provider` — but the live database carried NO
-- unique constraint at all (only the primary key), and schema.prisma declared
-- a two-column unique that did not exist either. Three different answers to
-- "what identifies an integration setting".
--
-- Consequences while this stood: the Prisma upsert emits ON CONFLICT against a
-- constraint Postgres does not have (42P10), so saving any non-email,
-- non-M-Pesa integration credential fails outright; and nothing stopped two
-- rows for the same tenant+type+provider, which would make getCredentials
-- return an arbitrary one of them.
--
-- Safe to apply: the table is empty (0 rows), so there are no duplicates to
-- reconcile first. The constraint name is Prisma's default for
-- @@unique([tenant_id, integration_type, provider]) so introspection stays
-- stable.

BEGIN;

ALTER TABLE public.integration_settings
  ADD CONSTRAINT integration_settings_tenant_id_integration_type_provider_key
  UNIQUE (tenant_id, integration_type, provider);

COMMIT;
