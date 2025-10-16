
-- Update plan_templates with logical standalone pricing
UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 15000, 'base_annual', 150000)
WHERE name = 'Silver' AND status = 'active';

UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 50000, 'base_annual', 500000)
WHERE name = 'Gold' AND status = 'active';

UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 150000, 'base_annual', 1500000)
WHERE name = 'Platinum' AND status = 'active';

UPDATE plan_templates
SET pricing = jsonb_build_object('base_monthly', 5000, 'base_annual', 51000)
WHERE name = 'Bronze' AND status = 'active';
