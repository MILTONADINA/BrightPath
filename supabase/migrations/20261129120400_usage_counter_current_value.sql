-- increment_usage_counter wrote count_value only, so current_value stayed 0 for
-- every edge-function-metered counter (send-whatsapp, ai-*). Quota-breach
-- readers (backend/src/platform/platform-quota-breaches.helper.ts) compare
-- current_value with the plan limit, so those tenants never showed a breach.
--
-- Decision: the two columns MUST stay equal for counters written through the
-- increment paths. backend/src/entitlements/entitlements-quota-usage.helper.ts
-- (R78) already adds the same increment to both on conflict and on first
-- insert; this function now does the same. Existing rows are not rewritten.
--
-- Signature, SECURITY DEFINER, search_path and grants are unchanged.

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
    tenant_id, counter_key, count_value, current_value, period_start, period_end
  )
  VALUES (
    p_tenant_id, p_counter_key, p_increment, p_increment, p_period_start, p_period_end
  )
  ON CONFLICT (tenant_id, counter_key, period_start)
  DO UPDATE SET
    count_value = public.usage_counters.count_value + p_increment,
    current_value = public.usage_counters.current_value + p_increment;
$$;

REVOKE ALL ON FUNCTION public.increment_usage_counter(uuid, text, timestamptz, timestamptz, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_usage_counter(uuid, text, timestamptz, timestamptz, integer) TO service_role;
