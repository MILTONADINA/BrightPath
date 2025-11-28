-- BrightPath / SchoolHub Africa - Increment Usage Counter Function
-- Created: 2025-01-20

CREATE OR REPLACE FUNCTION increment_usage_counter(
  p_tenant_id UUID,
  p_counter_key TEXT,
  p_increment INTEGER DEFAULT 1
)
RETURNS JSON AS $$
DECLARE
  v_current_count INTEGER;
  v_limit_value INTEGER;
  v_plan_code TEXT;
BEGIN
  SELECT plan_code INTO v_plan_code
  FROM tenant_subscription
  WHERE tenant_id = p_tenant_id AND status = 'active'
  LIMIT 1;

  INSERT INTO usage_counters (tenant_id, counter_key, count_value, reset_period, last_reset_at)
  VALUES (p_tenant_id, p_counter_key, p_increment, 'monthly', NOW())
  ON CONFLICT (tenant_id, counter_key)
  DO UPDATE SET
    count_value = usage_counters.count_value + p_increment,
    updated_at = NOW()
  RETURNING count_value INTO v_current_count;

  RETURN json_build_object(
    'success', true,
    'current_count', v_current_count,
    'limit', NULL,
    'within_limit', true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

