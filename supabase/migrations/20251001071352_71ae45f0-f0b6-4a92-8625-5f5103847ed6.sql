-- Step 1: Add missing roles to app_role enum (must be separate transaction)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'vendor' AND enumtypid = 'app_role'::regtype) THEN
    ALTER TYPE app_role ADD VALUE 'vendor';
  END IF;
END $$;

DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'hod' AND enumtypid = 'app_role'::regtype) THEN
    ALTER TYPE app_role ADD VALUE 'hod';
  END IF;
END $$;

-- Add principal transfer request status enum
CREATE TYPE transfer_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');