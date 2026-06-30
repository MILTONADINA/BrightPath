-- Atomic per-tenant usage-counter increment for AI edge functions.
--
-- The ai-generate-homework / ai-translate / ai-suggest-message edge functions
-- previously metered usage with a supabase-js upsert that wrote a literal
-- count_value: 1. supabase-js upsert REPLACES the conflicting row's columns, so
-- every call pinned count_value back to 1 — the running total never accumulated
-- and per-tenant AI quota/billing metering was silently defeated (a tenant could
-- generate unlimited AI homework while the meter read 1).
--
-- This RPC performs the increment in a single statement via ON CONFLICT DO
-- UPDATE, race-free, mirroring the canonical metering path in
-- backend/src/entitlements/entitlements-quota.service.ts (incrementUsage):
--   ON CONFLICT (tenant_id, counter_key, period_start)
--   DO UPDATE SET count_value = usage_counters.count_value + <increment>
--
-- SECURITY DEFINER so the edge functions (which already authenticate the caller
-- and derive tenant_id from the verified JWT via resolveCallerTenant) can write
-- the counter without depending on per-row RLS for service writes.

CREATE OR REPLACE FUNCTION public.increment_usage_counter(
  p_tenant_id uuid,
  p_counter_key text,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_increment integer DEFAULT 1
) RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.usage_counters (
    tenant_id, counter_key, count_value, period_start, period_end
  )
  VALUES (
    p_tenant_id, p_counter_key, p_increment, p_period_start, p_period_end
  )
  ON CONFLICT (tenant_id, counter_key, period_start)
  DO UPDATE SET count_value = public.usage_counters.count_value + p_increment;
$$;

-- Edge functions invoke this with the service-role key; callers are
-- authenticated and tenant-scoped inside the function before the RPC runs.
REVOKE ALL ON FUNCTION public.increment_usage_counter(uuid, text, timestamptz, timestamptz, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_usage_counter(uuid, text, timestamptz, timestamptz, integer) TO service_role;
