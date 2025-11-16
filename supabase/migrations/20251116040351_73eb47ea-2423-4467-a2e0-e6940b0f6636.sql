-- MIGRATION 1: tenant_subscription & get_tenant_entitlements_v2
-- Plan catalog (predefined tiers)
CREATE TABLE IF NOT EXISTS plan_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier_name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT,
  monthly_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  annual_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  trial_days INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Plan features (what each plan includes)
CREATE TABLE IF NOT EXISTS plan_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES plan_catalog(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  limit_value INTEGER,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(plan_id, feature_key)
);

-- Tenant active plan
CREATE TABLE IF NOT EXISTS tenant_subscription (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES plan_catalog(id),
  status TEXT NOT NULL DEFAULT 'trial',
  trial_ends_at TIMESTAMPTZ,
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_period_end TIMESTAMPTZ NOT NULL,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
  cancelled_at TIMESTAMPTZ,
  grace_period_ends_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);

-- Add-ons for upselling features
CREATE TABLE IF NOT EXISTS tenant_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  addon_key TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  limit_value INTEGER,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Usage counters for quotas
CREATE TABLE IF NOT EXISTS usage_counters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  counter_key TEXT NOT NULL,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  current_value INTEGER NOT NULL DEFAULT 0,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, counter_key, period_start)
);

-- Entitlement deny log
CREATE TABLE IF NOT EXISTS entitlement_denials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  feature_key TEXT NOT NULL,
  denial_reason TEXT NOT NULL,
  requested_action TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS Policies
ALTER TABLE plan_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_subscription ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE entitlement_denials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view active plans" ON plan_catalog;
CREATE POLICY "Anyone can view active plans"
  ON plan_catalog FOR SELECT
  USING (is_active = true);

DROP POLICY IF EXISTS "Anyone can view plan features" ON plan_features;
CREATE POLICY "Anyone can view plan features"
  ON plan_features FOR SELECT
  USING (plan_id IN (SELECT id FROM plan_catalog WHERE is_active = true));

DROP POLICY IF EXISTS "Users view own tenant subscription" ON tenant_subscription;
CREATE POLICY "Users view own tenant subscription"
  ON tenant_subscription FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

DROP POLICY IF EXISTS "Admins manage tenant subscriptions" ON tenant_subscription;
CREATE POLICY "Admins manage tenant subscriptions"
  ON tenant_subscription FOR ALL
  USING (
    (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role))
    OR has_role(auth.uid(), 'vendor'::app_role)
  );

DROP POLICY IF EXISTS "Users view own tenant addons" ON tenant_addons;
CREATE POLICY "Users view own tenant addons"
  ON tenant_addons FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

DROP POLICY IF EXISTS "Admins manage tenant addons" ON tenant_addons;
CREATE POLICY "Admins manage tenant addons"
  ON tenant_addons FOR ALL
  USING (
    (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role))
    OR has_role(auth.uid(), 'vendor'::app_role)
  );

DROP POLICY IF EXISTS "Users view own usage counters" ON usage_counters;
CREATE POLICY "Users view own usage counters"
  ON usage_counters FOR SELECT
  USING (tenant_id = get_user_tenant(auth.uid()));

DROP POLICY IF EXISTS "System insert usage counters" ON usage_counters;
CREATE POLICY "System insert usage counters"
  ON usage_counters FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "System update usage counters" ON usage_counters;
CREATE POLICY "System update usage counters"
  ON usage_counters FOR UPDATE
  USING (true);

DROP POLICY IF EXISTS "Admins view entitlement denials" ON entitlement_denials;
CREATE POLICY "Admins view entitlement denials"
  ON entitlement_denials FOR SELECT
  USING (
    (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role))
    OR has_role(auth.uid(), 'vendor'::app_role)
  );

DROP POLICY IF EXISTS "System insert entitlement denials" ON entitlement_denials;
CREATE POLICY "System insert entitlement denials"
  ON entitlement_denials FOR INSERT
  WITH CHECK (true);

-- Helper function: get effective entitlements for tenant
CREATE OR REPLACE FUNCTION get_tenant_entitlements_v2(p_tenant_id UUID)
RETURNS TABLE(
  feature_key TEXT,
  is_enabled BOOLEAN,
  limit_value INTEGER
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan_id UUID;
  v_status TEXT;
BEGIN
  SELECT ts.plan_id, ts.status INTO v_plan_id, v_status
  FROM tenant_subscription ts
  WHERE ts.tenant_id = p_tenant_id
  AND ts.status IN ('trial', 'active', 'grace');

  IF v_plan_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    pf.feature_key,
    pf.is_enabled,
    COALESCE(pf.limit_value, 0) + COALESCE(SUM(ta.limit_value), 0) AS limit_value
  FROM plan_features pf
  LEFT JOIN tenant_addons ta
    ON ta.tenant_id = p_tenant_id
    AND ta.addon_key = pf.feature_key
    AND ta.is_active = true
    AND (ta.ends_at IS NULL OR ta.ends_at > now())
  WHERE pf.plan_id = v_plan_id
  GROUP BY pf.feature_key, pf.is_enabled, pf.limit_value;
END;
$$;

-- Function: check quota availability
CREATE OR REPLACE FUNCTION check_quota_available(
  p_tenant_id UUID,
  p_counter_key TEXT,
  p_increment INTEGER DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit INTEGER;
  v_current INTEGER;
  v_available INTEGER;
BEGIN
  SELECT limit_value INTO v_limit
  FROM get_tenant_entitlements_v2(p_tenant_id)
  WHERE feature_key = p_counter_key;

  IF v_limit IS NULL OR v_limit = 0 THEN
    RETURN jsonb_build_object(
      'allowed', true,
      'unlimited', true
    );
  END IF;

  SELECT COALESCE(current_value, 0) INTO v_current
  FROM usage_counters
  WHERE tenant_id = p_tenant_id
    AND counter_key = p_counter_key
    AND period_start <= now()
    AND period_end > now()
  ORDER BY period_start DESC
  LIMIT 1;

  v_current := COALESCE(v_current, 0);
  v_available := v_limit - v_current;

  IF v_current + p_increment <= v_limit THEN
    RETURN jsonb_build_object(
      'allowed', true,
      'unlimited', false,
      'limit', v_limit,
      'current', v_current,
      'available', v_available,
      'percent_used', ROUND((v_current::NUMERIC / v_limit::NUMERIC) * 100, 2)
    );
  ELSE
    RETURN jsonb_build_object(
      'allowed', false,
      'unlimited', false,
      'limit', v_limit,
      'current', v_current,
      'available', v_available,
      'percent_used', 100,
      'reason', 'Quota exceeded for ' || p_counter_key
    );
  END IF;
END;
$$;

-- Triggers
DROP TRIGGER IF EXISTS update_plan_catalog_updated_at ON plan_catalog;
CREATE TRIGGER update_plan_catalog_updated_at
  BEFORE UPDATE ON plan_catalog
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_plan_features_updated_at ON plan_features;
CREATE TRIGGER update_plan_features_updated_at
  BEFORE UPDATE ON plan_features
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_tenant_subscription_updated_at ON tenant_subscription;
CREATE TRIGGER update_tenant_subscription_updated_at
  BEFORE UPDATE ON tenant_subscription
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_tenant_addons_updated_at ON tenant_addons;
CREATE TRIGGER update_tenant_addons_updated_at
  BEFORE UPDATE ON tenant_addons
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_usage_counters_updated_at ON usage_counters;
CREATE TRIGGER update_usage_counters_updated_at
  BEFORE UPDATE ON usage_counters
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();