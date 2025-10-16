
-- Update Standalone pricing
UPDATE pricing_tiers
SET price_monthly = 15000, price_annual = 150000
WHERE name = 'silver';

UPDATE pricing_tiers
SET price_monthly = 35000, price_annual = 350000
WHERE name = 'gold';

UPDATE pricing_tiers
SET price_monthly = 50000, price_annual = 500000
WHERE name = 'platinum';

-- Update Group pricing (considerably higher)
UPDATE pricing_tiers
SET price_monthly = 50000, price_annual = 500000
WHERE name = 'group_silver';

UPDATE pricing_tiers
SET price_monthly = 90000, price_annual = 900000
WHERE name = 'group_gold';

UPDATE pricing_tiers
SET price_monthly = 150000, price_annual = 1500000
WHERE name = 'group_platinum';

-- Update plan_templates pricing
UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 15000, 'base_annual', 150000)
WHERE name = 'Silver';

UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 50000, 'base_annual', 500000)
WHERE name = 'Gold';

UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 150000, 'base_annual', 1500000)
WHERE name = 'Platinum';
