
-- Update standalone pricing in plan_templates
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

-- Update group pricing in pricing_tiers
UPDATE pricing_tiers
SET price_monthly = 90000, price_annual = 900000
WHERE name = 'group_silver' AND is_active = true;

UPDATE pricing_tiers
SET price_monthly = 150000, price_annual = 1500000
WHERE name = 'group_gold' AND is_active = true;

UPDATE pricing_tiers
SET price_monthly = 350000, price_annual = 3500000
WHERE name = 'group_platinum' AND is_active = true;
