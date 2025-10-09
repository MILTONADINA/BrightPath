-- Add status column to signup_intents and update existing records
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'signup_intents' 
    AND column_name = 'status'
  ) THEN
    -- Add status column
    ALTER TABLE public.signup_intents 
    ADD COLUMN status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'expired'));
    
    -- Update existing records based on used column
    UPDATE public.signup_intents 
    SET status = CASE 
      WHEN used = true THEN 'confirmed'
      WHEN expires_at < now() THEN 'expired'
      ELSE 'pending'
    END;
    
    -- Drop the used column as it's now redundant
    ALTER TABLE public.signup_intents DROP COLUMN IF EXISTS used;
  END IF;
END $$;