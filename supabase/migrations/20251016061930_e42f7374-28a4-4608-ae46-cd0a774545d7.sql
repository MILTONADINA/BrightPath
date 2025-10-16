
-- Update standalone pricing in plan_templates (Bronze, Silver, Gold, Platinum)
UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 30000, 'base_annual', 300000)
WHERE name = 'Bronze' AND status = 'active';

UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 50000, 'base_annual', 500000)
WHERE name = 'Silver' AND status = 'active';

UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 90000, 'base_annual', 900000)
WHERE name = 'Gold' AND status = 'active';

UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 150000, 'base_annual', 1500000)
WHERE name = 'Platinum' AND status = 'active';

-- Update or insert group_bronze
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pricing_tiers WHERE name = 'group_bronze') THEN
    UPDATE pricing_tiers
    SET price_monthly = 90000, price_annual = 900000
    WHERE name = 'group_bronze';
  ELSE
    INSERT INTO pricing_tiers (name, display_name, price_monthly, price_annual, features, max_students, currency, is_active, display_order)
    VALUES (
      'group_bronze',
      'Group Bronze',
      90000,
      900000,
      '["Up to 500 students per school", "2-3 schools", "Basic features", "Email support"]'::jsonb,
      500,
      'KES',
      true,
      8
    );
  END IF;
END $$;

-- Update existing group pricing
UPDATE pricing_tiers
SET price_monthly = 150000, price_annual = 1500000
WHERE name = 'group_silver' AND is_active = true;

UPDATE pricing_tiers
SET price_monthly = 250000, price_annual = 2500000
WHERE name = 'group_gold' AND is_active = true;

UPDATE pricing_tiers
SET price_monthly = 350000, price_annual = 3500000
WHERE name = 'group_platinum' AND is_active = true;
