-- Replay-drift closure (ADR-008, docs/architecture/ADR/ADR-008-MIGRATION-REPLAY-PARITY.md).
--
-- backend/prisma/schema.prisma is introspected from the hosted database. After a
-- from-empty `supabase db reset --local` replay, `prisma db pull` showed exactly
-- three indexes that the schema declares and no migration creates. They are
-- redundant leading-column indexes (unique indexes already cover them) but the
-- hosted DB has them, so the rebuilt schema must too.
--
-- Fully idempotent: IF NOT EXISTS makes this a no-op on the hosted database,
-- where the indexes already exist. Names are the ones Prisma introspected
-- (an unmapped @@index([tenant_id]) is "<table>_tenant_id_idx").
--
-- No tables are created here, so there is nothing to enable RLS on.
-- No ordering dependency: all three tables exist from earlier migrations.

CREATE INDEX IF NOT EXISTS idx_tenant_admin_settings_tenant_key
  ON public.tenant_admin_settings (tenant_id, key);

CREATE INDEX IF NOT EXISTS communication_settings_tenant_id_idx
  ON public.communication_settings (tenant_id);

CREATE INDEX IF NOT EXISTS payment_gateway_settings_tenant_id_idx
  ON public.payment_gateway_settings (tenant_id);
