-- Add missing columns to subscription_plans to match code expectations

ALTER TABLE public.subscription_plans 
ADD COLUMN IF NOT EXISTS name TEXT,
ADD COLUMN IF NOT EXISTS tier TEXT,
ADD COLUMN IF NOT EXISTS monthly_price NUMERIC,
ADD COLUMN IF NOT EXISTS annual_price NUMERIC,
ADD COLUMN IF NOT EXISTS max_classes INTEGER,
ADD COLUMN IF NOT EXISTS max_students INTEGER,
ADD COLUMN IF NOT EXISTS max_teachers INTEGER;

-- Update existing data to populate new columns from existing ones
UPDATE public.subscription_plans
SET 
  name = plan_name,
  tier = plan_tier,
  monthly_price = CASE WHEN billing_cycle = 'monthly' THEN price ELSE NULL END,
  annual_price = CASE WHEN billing_cycle = 'annual' THEN price ELSE NULL END
WHERE name IS NULL;