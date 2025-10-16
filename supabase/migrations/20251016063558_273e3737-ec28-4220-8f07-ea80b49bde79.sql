-- Update standalone plan pricing to match constants
-- Bronze: 30k, Silver: 50k, Gold: 90k, Platinum: 150k
UPDATE plan_templates
SET pricing = jsonb_set(pricing, '{base_monthly}', '30000'::jsonb)
WHERE name = 'Bronze' AND status = 'active';

UPDATE plan_templates
SET pricing = jsonb_set(pricing, '{base_monthly}', '50000'::jsonb)
WHERE name = 'Silver' AND status = 'active';

UPDATE plan_templates
SET pricing = jsonb_set(pricing, '{base_monthly}', '90000'::jsonb)
WHERE name = 'Gold' AND status = 'active';

UPDATE plan_templates
SET pricing = jsonb_set(pricing, '{base_monthly}', '150000'::jsonb)
WHERE name = 'Platinum' AND status = 'active';

-- Update group plan pricing to match constants
-- Bronze: 90k, Silver: 150k, Gold: 250k, Platinum: 350k
UPDATE pricing_tiers
SET price_monthly = 90000
WHERE name = 'group_bronze' AND is_active = true;

UPDATE pricing_tiers
SET price_monthly = 150000
WHERE name = 'group_silver' AND is_active = true;

UPDATE pricing_tiers
SET price_monthly = 250000
WHERE name = 'group_gold' AND is_active = true;

UPDATE pricing_tiers
SET price_monthly = 350000
WHERE name = 'group_platinum' AND is_active = true;