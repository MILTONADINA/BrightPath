-- Add missing columns to tenant_subscription table
-- These columns are required by the application's subscription checking logic

DO $$ 
BEGIN
  -- Add trial_ends_at
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'tenant_subscription' 
    AND column_name = 'trial_ends_at'
  ) THEN
    ALTER TABLE public.tenant_subscription ADD COLUMN trial_ends_at timestamptz DEFAULT NULL;
  END IF;

  -- Add cancelled_at
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'tenant_subscription' 
    AND column_name = 'cancelled_at'
  ) THEN
    ALTER TABLE public.tenant_subscription ADD COLUMN cancelled_at timestamptz DEFAULT NULL;
  END IF;

  -- Add current_period_start
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'tenant_subscription' 
    AND column_name = 'current_period_start'
  ) THEN
    ALTER TABLE public.tenant_subscription ADD COLUMN current_period_start timestamptz DEFAULT NULL;
  END IF;

  -- Add current_period_end
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'tenant_subscription' 
    AND column_name = 'current_period_end'
  ) THEN
    ALTER TABLE public.tenant_subscription ADD COLUMN current_period_end timestamptz DEFAULT NULL;
  END IF;

  -- Add cancel_at_period_end
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'tenant_subscription' 
    AND column_name = 'cancel_at_period_end'
  ) THEN
    ALTER TABLE public.tenant_subscription ADD COLUMN cancel_at_period_end boolean DEFAULT FALSE;
  END IF;

  RAISE NOTICE 'Added missing subscription columns';
END $$;
